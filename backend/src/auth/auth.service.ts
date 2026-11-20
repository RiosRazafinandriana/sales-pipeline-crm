import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import {
  BCRYPT_ROUNDS,
  NO_ACTIVE_PROJECT_ASSIGNMENT_MESSAGE,
} from './auth.constants';
import { AuthRepository, UserRecord } from './auth.repository';
import { LoginDto } from './dto/login.dto';
import { RegisterClientDto } from './dto/register-client.dto';
import { RegisterCommercialDto } from './dto/register-commercial.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { NoActiveProjectException } from './no-active-project.exception';

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
}

// Compte créé par un admin : pas de tokens, l'utilisateur se connecte via /login.
export interface CreatedAccount {
  id: string;
  email: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    private readonly jwtService: JwtService,
  ) {}

  // --- Lecture de la config JWT (depuis .env, comme supabase.providers) -------

  private env(key: string): string {
    const value = process.env[key];
    if (!value) {
      throw new InternalServerErrorException(
        `Variable d'environnement manquante : ${key}`,
      );
    }
    return value;
  }

  // --- Flux publics -----------------------------------------------------------

  async login(dto: LoginDto): Promise<AuthTokens> {
    const user = await this.validateUser(dto.email, dto.password);
    await this.requireSessionEligibility(user);
    return this.issueAndPersistTokens(user.id, user.email);
  }

  // Réservé à l'admin. Ne renvoie pas de tokens : l'utilisateur créé se
  // connectera ensuite via /login.
  async registerClient(dto: RegisterClientDto): Promise<CreatedAccount> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Un compte existe déjà avec cet email');
    }

    const roleId = await this.authRepository.getRoleIdByName('client');
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.authRepository.createUser(
      dto.email,
      passwordHash,
      roleId,
    );

    // Pas de transaction cross-tables via supabase-js : si la création du profil
    // échoue, on annule le user (compensation). Pour une atomicité stricte,
    // basculer plus tard sur une fonction RPC Postgres.
    try {
      await this.authRepository.createClientAccount(
        user.id,
        dto.account_name,
        dto.contact_name,
        dto.email,
      );
    } catch (err) {
      await this.authRepository.deleteUser(user.id);
      throw err;
    }

    return { id: user.id, email: user.email, role: 'client' };
  }

  // Réservé à l'admin. Ne renvoie pas de tokens (voir register).
  async registerCommercial(
    dto: RegisterCommercialDto,
  ): Promise<CreatedAccount> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Un compte existe déjà avec cet email');
    }

    const roleId = await this.authRepository.getRoleIdByName('commercial');
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.authRepository.createUser(
      dto.email,
      passwordHash,
      roleId,
    );

    // Même compensation que pour le client : pas de transaction cross-tables.
    try {
      await this.authRepository.createCommercialAccount(
        user.id,
        dto.first_name,
        dto.last_name,
        dto.account_id,
      );
    } catch (err) {
      await this.authRepository.deleteUser(user.id);
      throw err;
    }

    return { id: user.id, email: user.email, role: 'commercial' };
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.env('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token invalide ou expiré');
    }

    const user = await this.authRepository.findById(payload.sub);
    if (!user || !user.hashed_refresh_token) {
      throw new UnauthorizedException('Accès refusé');
    }
    if (!user.is_active) {
      throw new UnauthorizedException('Compte inactif');
    }

    const matches = await bcrypt.compare(
      refreshToken,
      user.hashed_refresh_token,
    );
    if (!matches) {
      throw new UnauthorizedException('Accès refusé');
    }

    await this.requireSessionEligibility(user, true);

    // Rotation : un nouveau refresh token remplace l'ancien.
    return this.issueAndPersistTokens(user.id, user.email);
  }

  async logout(userId: string): Promise<{ success: true }> {
    await this.authRepository.clearRefreshTokenHash(userId);
    return { success: true };
  }

  async me(userId: string) {
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }
    await this.requireSessionEligibility(user);
    return {
      id: user.id,
      email: user.email,
      role: this.extractRoleName(user),
      is_active: user.is_active,
    };
  }

  // --- Internes ---------------------------------------------------------------

  private async validateUser(
    email: string,
    password: string,
  ): Promise<UserRecord> {
    const user = await this.authRepository.findByEmail(email);
    // Message générique volontaire : ne pas révéler si l'email existe.
    if (!user) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    if (!user.is_active) {
      throw new UnauthorizedException('Compte inactif');
    }
    const passwordOk = await bcrypt.compare(password, user.password_hash);
    if (!passwordOk) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    return user;
  }

  private async issueAndPersistTokens(
    userId: string,
    email: string,
  ): Promise<AuthTokens> {
    const payload: JwtPayload = { sub: userId, email };

    const [access_token, refresh_token] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.env('JWT_ACCESS_SECRET'),
        // env renvoie une string ; le type ms/StringValue ne l'accepte pas tel quel
        expiresIn: this.env('JWT_ACCESS_EXPIRES_IN') as any,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.env('JWT_REFRESH_SECRET'),
        expiresIn: this.env('JWT_REFRESH_EXPIRES_IN') as any,
      }),
    ]);

    const hashedRefresh = await bcrypt.hash(refresh_token, BCRYPT_ROUNDS);
    await this.authRepository.setRefreshTokenHash(userId, hashedRefresh);

    return { access_token, refresh_token };
  }

  private async requireSessionEligibility(
    user: UserRecord,
    revokeRefreshToken = false,
  ): Promise<void> {
    const role = this.extractRoleName(user);
    const hasActiveProject =
      role === 'client'
        ? await this.authRepository.hasActiveOwnedProject(user.id)
        : role === 'commercial'
          ? await this.authRepository.hasActiveAssignedProject(user.id)
          : true;

    if (hasActiveProject) {
      return;
    }

    if (revokeRefreshToken) {
      await this.authRepository.clearRefreshTokenHash(user.id);
    }

    throw new NoActiveProjectException(
      role === 'commercial' ? NO_ACTIVE_PROJECT_ASSIGNMENT_MESSAGE : undefined,
    );
  }

  private extractRoleName(user: UserRecord): string | null {
    if (!user.roles) {
      return null;
    }
    return Array.isArray(user.roles)
      ? (user.roles[0]?.role_name ?? null)
      : user.roles.role_name;
  }
}

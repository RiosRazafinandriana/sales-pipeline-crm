import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthRepository, type UserRecord } from './auth.repository';
import { AuthService } from './auth.service';
import { NoActiveProjectException } from './no-active-project.exception';

describe('AuthService', () => {
  const findByEmail = jest.fn();
  const findById = jest.fn();
  const hasActiveOwnedProject = jest.fn();
  const hasActiveAssignedProject = jest.fn();
  const setRefreshTokenHash = jest.fn();
  const clearRefreshTokenHash = jest.fn();
  const repository = {
    findByEmail,
    findById,
    hasActiveOwnedProject,
    hasActiveAssignedProject,
    setRefreshTokenHash,
    clearRefreshTokenHash,
  } as unknown as jest.Mocked<AuthRepository>;
  const signAsync = jest.fn();
  const verifyAsync = jest.fn();
  const jwtService = {
    signAsync,
    verifyAsync,
  } as unknown as jest.Mocked<JwtService>;
  const service = new AuthService(repository, jwtService);

  const client: UserRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'responsable@example.com',
    password_hash: '',
    is_active: true,
    hashed_refresh_token: null,
    roles: { role_name: 'client' },
  };
  const commercial: UserRecord = {
    ...client,
    id: '22222222-2222-4222-8222-222222222222',
    email: 'commercial@example.com',
    roles: { role_name: 'commercial' },
  };

  beforeAll(async () => {
    client.password_hash = await bcrypt.hash('secret-password', 4);
    commercial.password_hash = client.password_hash;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_ACCESS_SECRET = 'access-secret';
    process.env.JWT_REFRESH_SECRET = 'refresh-secret';
    process.env.JWT_ACCESS_EXPIRES_IN = '15m';
    process.env.JWT_REFRESH_EXPIRES_IN = '7d';
  });

  it("n'émet aucun jeton pour un responsable sans projet actif", async () => {
    findByEmail.mockResolvedValue(client);
    hasActiveOwnedProject.mockResolvedValue(false);

    await expect(
      service.login({
        email: client.email,
        password: 'secret-password',
      }),
    ).rejects.toBeInstanceOf(NoActiveProjectException);

    expect(signAsync).not.toHaveBeenCalled();
    expect(setRefreshTokenHash).not.toHaveBeenCalled();
  });

  it('émet les jetons quand le responsable possède un projet actif', async () => {
    findByEmail.mockResolvedValue(client);
    hasActiveOwnedProject.mockResolvedValue(true);
    signAsync
      .mockResolvedValueOnce('access-token')
      .mockResolvedValueOnce('refresh-token');

    await expect(
      service.login({
        email: client.email,
        password: 'secret-password',
      }),
    ).resolves.toEqual({
      access_token: 'access-token',
      refresh_token: 'refresh-token',
    });

    expect(setRefreshTokenHash).toHaveBeenCalledWith(
      client.id,
      expect.any(String),
    );
  });

  it("n'émet aucun jeton pour un commercial sans projet affecté actif", async () => {
    findByEmail.mockResolvedValue(commercial);
    hasActiveAssignedProject.mockResolvedValue(false);

    await expect(
      service.login({
        email: commercial.email,
        password: 'secret-password',
      }),
    ).rejects.toBeInstanceOf(NoActiveProjectException);

    expect(signAsync).not.toHaveBeenCalled();
    expect(setRefreshTokenHash).not.toHaveBeenCalled();
    expect(hasActiveOwnedProject).not.toHaveBeenCalled();
  });

  it('émet les jetons quand le commercial possède un projet affecté actif', async () => {
    findByEmail.mockResolvedValue(commercial);
    hasActiveAssignedProject.mockResolvedValue(true);
    signAsync
      .mockResolvedValueOnce('access-token')
      .mockResolvedValueOnce('refresh-token');

    await expect(
      service.login({
        email: commercial.email,
        password: 'secret-password',
      }),
    ).resolves.toEqual({
      access_token: 'access-token',
      refresh_token: 'refresh-token',
    });

    expect(hasActiveOwnedProject).not.toHaveBeenCalled();
  });

  it('révoque le refresh token du responsable sans projet actif', async () => {
    const refreshableClient = {
      ...client,
      hashed_refresh_token: await bcrypt.hash('refresh-token', 4),
    };
    verifyAsync.mockResolvedValue({
      sub: client.id,
      email: client.email,
    });
    findById.mockResolvedValue(refreshableClient);
    hasActiveOwnedProject.mockResolvedValue(false);

    await expect(service.refresh('refresh-token')).rejects.toBeInstanceOf(
      NoActiveProjectException,
    );

    expect(clearRefreshTokenHash).toHaveBeenCalledWith(client.id);
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('refuse de restaurer la session du responsable sans projet actif', async () => {
    findById.mockResolvedValue(client);
    hasActiveOwnedProject.mockResolvedValue(false);

    await expect(service.me(client.id)).rejects.toBeInstanceOf(
      NoActiveProjectException,
    );
  });

  it('révoque le refresh token du commercial sans projet affecté actif', async () => {
    const refreshableCommercial = {
      ...commercial,
      hashed_refresh_token: await bcrypt.hash('commercial-refresh-token', 4),
    };
    verifyAsync.mockResolvedValue({
      sub: commercial.id,
      email: commercial.email,
    });
    findById.mockResolvedValue(refreshableCommercial);
    hasActiveAssignedProject.mockResolvedValue(false);

    await expect(
      service.refresh('commercial-refresh-token'),
    ).rejects.toBeInstanceOf(NoActiveProjectException);

    expect(clearRefreshTokenHash).toHaveBeenCalledWith(commercial.id);
    expect(signAsync).not.toHaveBeenCalled();
  });

  it('refuse de restaurer la session du commercial sans projet affecté actif', async () => {
    findById.mockResolvedValue(commercial);
    hasActiveAssignedProject.mockResolvedValue(false);

    await expect(service.me(commercial.id)).rejects.toBeInstanceOf(
      NoActiveProjectException,
    );
  });
});

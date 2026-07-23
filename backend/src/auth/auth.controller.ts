import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterClientDto } from './dto/register-client.dto';
import { RegisterCommercialDto } from './dto/register-commercial.dto';
import type { AuthenticatedUser } from './interfaces/jwt-payload.interface';
import { Public } from './public.decorator';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Création de comptes réservée à l'admin (pas d'auto-inscription publique).
  @UseGuards(RolesGuard)
  @Roles('admin')
  @Post('register/client')
  async register(@Body() dto: RegisterClientDto) {
    return this.authService.registerClient(dto);
  }

  @UseGuards(RolesGuard)
  @Roles('admin')
  @Post('register/commercial')
  async registerCommercial(@Body() dto: RegisterCommercialDto) {
    return this.authService.registerCommercial(dto);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refresh_token);
  }

  // Protégées par l'AuthGuard global (access token valide requis).

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.logout(user.id);
  }

  @Get('me')
  async me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.me(user.id);
  }
}

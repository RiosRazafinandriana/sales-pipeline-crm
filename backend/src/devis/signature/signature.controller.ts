import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import { Public } from 'src/auth/public.decorator';
import { Roles } from 'src/auth/roles.decorator';
import { RolesGuard } from 'src/auth/roles.guard';
import {
  CurrentRequestContext,
  type RequestContext,
} from 'src/common/http/request-context.decorator';
import { ConfirmSignatureDto } from './dto/confirm-signature.dto';
import { StartSignatureDto } from './dto/start-signature.dto';
import { SignatureService } from './signature.service';

/**
 * Tunnel de signature, ouvert sans authentification : le signataire est un
 * prospect qui n'a pas de compte. Le jeton du lien tient lieu de première
 * barrière, le code de validation de seconde.
 *
 * Les quotas sont serrés : un code à six chiffres se force en un million de
 * requêtes si rien ne les borne.
 *
 * `ThrottlerGuard` est posé sur ce seul controller plutôt qu'en garde globale :
 * limiter d'un coup toutes les routes de l'API changerait le comportement de
 * modules hors du périmètre de cette fonctionnalité.
 */
@Public()
@UseGuards(ThrottlerGuard)
@Controller('api/public/quotes/:token/signature')
export class SignatureController {
  constructor(private readonly service: SignatureService) {}

  @Get()
  async getState(
    @Param('token') token: string,
    @CurrentRequestContext() context: RequestContext,
  ) {
    const data = await this.service.getState(token, context);
    return { success: true, data };
  }

  @Post('start')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async start(
    @Param('token') token: string,
    @Body() dto: StartSignatureDto,
    @CurrentRequestContext() context: RequestContext,
  ) {
    const data = await this.service.start(token, dto, context);
    return { success: true, data };
  }

  @Post('otp')
  @Throttle({ default: { limit: 5, ttl: 300_000 } })
  async sendOtp(
    @Param('token') token: string,
    @CurrentRequestContext() context: RequestContext,
  ) {
    const data = await this.service.sendOtp(token, context);
    return { success: true, data };
  }

  @Post('confirm')
  @Throttle({ default: { limit: 10, ttl: 300_000 } })
  async confirm(
    @Param('token') token: string,
    @Body() dto: ConfirmSignatureDto,
    @CurrentRequestContext() context: RequestContext,
  ) {
    const data = await this.service.confirm(token, dto, context);
    return { success: true, data };
  }

  @Get('documents/:kind')
  async download(
    @Param('token') token: string,
    @Param('kind') kind: string,
    @CurrentRequestContext() context: RequestContext,
    @Res() response: Response,
  ) {
    const file = await this.service.downloadSignedDocument(
      token,
      kind === 'evidence' ? 'evidence' : 'signed',
      context,
    );

    response.setHeader('Content-Type', 'application/pdf');
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${file.filename}"`,
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.end(file.content);
  }
}

/**
 * Vérification publique d'intégrité, cible du QR code du document signé.
 *
 * Volontairement hors du chemin `:token` : le lien de vérification est destiné
 * à circuler (avocat, expert-comptable, juge) et ne doit pas donner accès au
 * devis lui-même. Il ne renvoie qu'un verdict et les empreintes.
 */
@Public()
@UseGuards(ThrottlerGuard)
@Controller('api/public/signatures')
export class SignatureVerificationController {
  constructor(private readonly service: SignatureService) {}

  // Quota resserré depuis que la vérification relit les documents archivés pour
  // recalculer leur empreinte : chaque appel télécharge deux PDF depuis le
  // stockage, ce qui en ferait sinon un levier d'amplification sur une route
  // publique. Douze contrôles par minute restent largement au-delà de l'usage
  // réel, qui est de consulter la page une fois.
  @Get(':signatureId/verify')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  async verify(@Param('signatureId', ParseUUIDPipe) signatureId: string) {
    const data = await this.service.verify(signatureId);
    return { success: true, data };
  }
}

/**
 * Reprise d'un scellement interrompu.
 *
 * Réservée à l'admin : elle produit des pièces probatoires en dehors du geste
 * du signataire, ce qui n'a rien d'une opération courante et doit rester
 * attribuable. Le journal d'audit en garde trace, marquée comme régénération.
 */
@Roles('admin')
@UseGuards(RolesGuard)
@Controller('api/admin/signatures')
export class SignatureAdminController {
  constructor(private readonly service: SignatureService) {}

  @Post(':signatureId/reseal')
  async reseal(
    @Param('signatureId', ParseUUIDPipe) signatureId: string,
    @CurrentUser() user: AuthenticatedUser,
    @CurrentRequestContext() context: RequestContext,
  ) {
    const data = await this.service.reseal(signatureId, user.id, context);
    return { success: true, data };
  }
}

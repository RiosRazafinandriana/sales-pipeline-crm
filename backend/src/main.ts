import { setDefaultResultOrder } from 'node:dns';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

// The local network cannot reach Google OAuth over IPv6; prefer IPv4 for outbound calls.
setDefaultResultOrder('ipv4first');

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger:
      process.env.NODE_ENV === 'production'
        ? ['error', 'warn', 'log']
        : ['error', 'warn', 'log', 'debug', 'verbose'],
  });

  // Les mises en page de devis peuvent embarquer des images redimensionnées en
  // data URL. La limite reste bornée et les DTO limitent chaque image et le
  // nombre d'éléments/pages.
  app.useBodyParser('json', { limit: '15mb' });

  // Les journaux de signature de devis consignent l'IP du signataire, qui est un
  // élément du faisceau de preuve. Derrière un reverse proxy, `req.ip` renvoie
  // l'adresse du proxy tant que ce réglage n'est pas posé : toutes les
  // signatures partageraient alors la même IP.
  //
  // Le nombre de sauts est explicite et non `true` : faire confiance à toute la
  // chaîne X-Forwarded-For laisserait un client falsifier son adresse.
  const trustedProxyHops = Number(process.env.TRUSTED_PROXY_HOPS ?? 0);
  if (Number.isInteger(trustedProxyHops) && trustedProxyHops > 0) {
    app.set('trust proxy', trustedProxyHops);
  }

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '').split(',');

  if (process.env.FRONTEND_URL_LOCAL) {
    allowedOrigins.push(process.env.FRONTEND_URL_LOCAL);
  }

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS', 'PUT', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  app.useGlobalPipes(new ValidationPipe({ transform: true }));

  await app.listen(process.env.PORT ?? 3000);
}

bootstrap();

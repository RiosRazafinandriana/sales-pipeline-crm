import { AllExceptionsFilter } from 'src/common/filters/all-exceptions.filter';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AuthGuard } from 'src/auth/auth.guard';
import { SUPABASE_CLIENT } from 'src/config/supabase.providers';
import type { CommercialView } from './client-commercials.service';
import { ClientCommercialsController } from './client-commercials.controller';
import { ClientCommercialsService } from './client-commercials.service';
import { RolesGuard } from 'src/auth/roles.guard';

const JWT_SECRET = 'client-commercials-controller-test-secret';
const CLIENT_ID = '11111111-1111-4111-8111-111111111111';

const commercials: CommercialView[] = [
  {
    id: '22222222-2222-4222-8222-222222222222',
    firstName: 'Jean',
    lastName: 'Dupont',
    email: 'jean.dupont@example.com',
    isActive: true,
    createdAt: '2026-08-05T08:00:00.000Z',
    projects: [],
  },
];

function createSupabaseRoleClient(
  activeProjectExists: () => boolean,
): SupabaseClient {
  const single = jest.fn().mockResolvedValue({
    data: {
      is_active: true,
      roles: { role_name: 'client' },
    },
    error: null,
  });
  const userEq = jest.fn().mockReturnValue({ single });
  const userSelect = jest.fn().mockReturnValue({ eq: userEq });
  const projectQuery = {
    eq: jest.fn(),
    limit: jest.fn(),
    maybeSingle: jest.fn(),
  };
  projectQuery.eq.mockReturnValue(projectQuery);
  projectQuery.limit.mockReturnValue(projectQuery);
  projectQuery.maybeSingle.mockImplementation(() =>
    Promise.resolve({
      data: activeProjectExists() ? { id: 'active-project' } : null,
      error: null,
    }),
  );
  const projectSelect = jest.fn().mockReturnValue(projectQuery);
  const from = jest.fn((table: string) =>
    table === 'projects' ? { select: projectSelect } : { select: userSelect },
  );

  return { from } as unknown as SupabaseClient;
}

describe('ClientCommercialsController (HTTP)', () => {
  let app: INestApplication<App>;
  let list: jest.Mock;
  let activeProjectExists: boolean;

  beforeEach(async () => {
    list = jest.fn().mockResolvedValue(commercials);
    activeProjectExists = true;

    const module = await Test.createTestingModule({
      controllers: [ClientCommercialsController],
      providers: [
        RolesGuard,
        Reflector,
        {
          provide: ClientCommercialsService,
          useValue: { list },
        },
        {
          provide: SUPABASE_CLIENT,
          useValue: createSupabaseRoleClient(() => activeProjectExists),
        },
      ],
    }).compile();

    app = module.createNestApplication();
    const jwtService = new JwtService({ secret: JWT_SECRET });
    app.useGlobalGuards(new AuthGuard(jwtService, new Reflector()));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('refuse la requête sans jeton au lieu de répondre Cannot GET', async () => {
    await request(app.getHttpServer())
      .get('/api/client/commerciaux')
      .expect(401)
      .expect(({ body }) => {
        expect(body).toEqual({
          success: false,
          error: "Jeton d'authentification manquant",
        });
      });

    expect(list).not.toHaveBeenCalled();
  });

  it('retourne la liste et son enveloppe API pour un client authentifié', async () => {
    process.env.JWT_ACCESS_SECRET = JWT_SECRET;
    const jwtService = new JwtService({ secret: JWT_SECRET });
    const token = await jwtService.signAsync({
      sub: CLIENT_ID,
      email: 'client@example.com',
    });

    await request(app.getHttpServer())
      .get('/api/client/commerciaux')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toEqual({ success: true, data: commercials });
      });

    expect(list).toHaveBeenCalledWith({
      id: CLIENT_ID,
      email: 'client@example.com',
      role: 'client',
    });
  });

  it('refuse les routes client lorsque le responsable n’a plus de projet actif', async () => {
    activeProjectExists = false;
    process.env.JWT_ACCESS_SECRET = JWT_SECRET;
    const jwtService = new JwtService({ secret: JWT_SECRET });
    const token = await jwtService.signAsync({
      sub: CLIENT_ID,
      email: 'client@example.com',
    });

    await request(app.getHttpServer())
      .get('/api/client/commerciaux')
      .set('Authorization', `Bearer ${token}`)
      .expect(403)
      .expect(({ body }) => {
        expect(body).toEqual({
          success: false,
          code: 'NO_ACTIVE_PROJECT',
          error: "Vous n'avez actuellement aucun projet actif.",
        });
      });

    expect(list).not.toHaveBeenCalled();
  });
});

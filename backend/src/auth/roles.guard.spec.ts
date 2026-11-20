import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { NO_ACTIVE_PROJECT_ASSIGNMENT_MESSAGE } from './auth.constants';
import { NoActiveProjectException } from './no-active-project.exception';
import { RolesGuard } from './roles.guard';

function createCommercialSupabase(
  activeProjectExists: boolean,
): SupabaseClient {
  const userSingle = jest.fn().mockResolvedValue({
    data: {
      is_active: true,
      roles: { role_name: 'commercial' },
    },
    error: null,
  });
  const userEq = jest.fn().mockReturnValue({ single: userSingle });
  const userSelect = jest.fn().mockReturnValue({ eq: userEq });

  const assignmentQuery = {
    eq: jest.fn(),
    limit: jest.fn(),
    maybeSingle: jest.fn(),
  };
  assignmentQuery.eq.mockReturnValue(assignmentQuery);
  assignmentQuery.limit.mockReturnValue(assignmentQuery);
  assignmentQuery.maybeSingle.mockResolvedValue({
    data: activeProjectExists ? { project_id: 'project-id' } : null,
    error: null,
  });
  const assignmentSelect = jest.fn().mockReturnValue(assignmentQuery);

  const from = jest.fn((table: string) =>
    table === 'users' ? { select: userSelect } : { select: assignmentSelect },
  );

  return { from } as unknown as SupabaseClient;
}

function commercialContext(): ExecutionContext {
  const request = {
    user: {
      id: '22222222-2222-4222-8222-222222222222',
      email: 'commercial@example.com',
    },
  };

  return {
    getHandler: () => commercialContext,
    getClass: () => RolesGuard,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard commercial project eligibility', () => {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(['commercial']),
  } as unknown as Reflector;

  it('autorise un commercial affecté à un projet actif', async () => {
    const guard = new RolesGuard(reflector, createCommercialSupabase(true));

    await expect(guard.canActivate(commercialContext())).resolves.toBe(true);
  });

  it('refuse un commercial sans projet affecté actif', async () => {
    const guard = new RolesGuard(reflector, createCommercialSupabase(false));

    let caught: unknown;
    try {
      await guard.canActivate(commercialContext());
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(NoActiveProjectException);
    expect((caught as NoActiveProjectException).getResponse()).toEqual({
      code: 'NO_ACTIVE_PROJECT',
      message: NO_ACTIVE_PROJECT_ASSIGNMENT_MESSAGE,
    });
  });
});

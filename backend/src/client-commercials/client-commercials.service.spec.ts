/*
 * `unbound-method` vise les vraies méthodes de classe passées sans binding.
 * Ici tous les membres du double sont des jest.fn() autonomes, et
 * `expect(repository.methode)` est l'usage normal de Jest : la règle n'a pas
 * d'objet dans ce fichier.
 */
/* eslint-disable @typescript-eslint/unbound-method */
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthRepository } from 'src/auth/auth.repository';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import type {
  ClientCommercialsRepository,
  CommercialRecord,
} from './client-commercials.repository';
import {
  ClientCommercialsService,
  diffAssignments,
} from './client-commercials.service';

const CLIENT: AuthenticatedUser = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'client@example.test',
};
const COMMERCIAL_ID = '22222222-2222-4222-8222-222222222222';
const PROJECT_ID = '33333333-3333-4333-8333-333333333333';

function commercialRecord(): CommercialRecord {
  return {
    id: COMMERCIAL_ID,
    account_id: CLIENT.id,
    first_name: 'Jean',
    last_name: 'Dupont',
    is_active: true,
    created_at: '2026-08-05T10:00:00.000Z',
    users: { email: 'jean.dupont@example.test', is_active: true },
  };
}

type Repository = jest.Mocked<ClientCommercialsRepository>;
type AuthRepo = jest.Mocked<AuthRepository>;

function buildRepository(): Repository {
  return {
    listByAccount: jest.fn().mockResolvedValue([]),
    findOwned: jest.fn().mockResolvedValue(commercialRecord()),
    listAssignments: jest.fn().mockResolvedValue([]),
    listAssignedProjectIds: jest.fn().mockResolvedValue([]),
    findOwnedProjectIds: jest.fn().mockResolvedValue([]),
    insertCommercialAccount: jest.fn().mockResolvedValue(undefined),
    updateCommercialAccount: jest.fn().mockResolvedValue(true),
    updateUser: jest.fn().mockResolvedValue(true),
    addAssignments: jest.fn().mockResolvedValue(undefined),
    removeAssignments: jest.fn().mockResolvedValue(undefined),
    deleteUser: jest.fn().mockResolvedValue(true),
  } as unknown as Repository;
}

function buildAuthRepository(): AuthRepo {
  return {
    findByEmail: jest.fn().mockResolvedValue(null),
    getRoleIdByName: jest.fn().mockResolvedValue(3),
    createUser: jest
      .fn()
      .mockResolvedValue({ id: COMMERCIAL_ID, email: 'jean@example.test' }),
    clearRefreshTokenHash: jest.fn().mockResolvedValue(undefined),
  } as unknown as AuthRepo;
}

describe('diffAssignments', () => {
  it('ne renvoie rien à faire quand les deux listes sont identiques', () => {
    expect(diffAssignments(['a', 'b'], ['b', 'a'])).toEqual({
      toAdd: [],
      toRemove: [],
    });
  });

  it('retire tout quand la cible est vide', () => {
    expect(diffAssignments(['a', 'b'], [])).toEqual({
      toAdd: [],
      toRemove: ['a', 'b'],
    });
  });

  it('ajoute tout quand rien n’est encore affecté', () => {
    expect(diffAssignments([], ['a'])).toEqual({ toAdd: ['a'], toRemove: [] });
  });

  it('dédoublonne la cible pour ne jamais insérer deux fois la même ligne', () => {
    expect(diffAssignments([], ['a', 'a', 'b'])).toEqual({
      toAdd: ['a', 'b'],
      toRemove: [],
    });
  });

  it('combine ajout et retrait', () => {
    expect(diffAssignments(['a', 'b'], ['b', 'c'])).toEqual({
      toAdd: ['c'],
      toRemove: ['a'],
    });
  });
});

describe('ClientCommercialsService', () => {
  let repository: Repository;
  let authRepository: AuthRepo;
  let service: ClientCommercialsService;

  beforeEach(() => {
    repository = buildRepository();
    authRepository = buildAuthRepository();
    service = new ClientCommercialsService(repository, authRepository);
  });

  describe('isolation entre clients', () => {
    it('renvoie 404 et non 403 sur le commercial d’un autre client', async () => {
      repository.findOwned.mockResolvedValue(null);

      await expect(
        service.remove(COMMERCIAL_ID, CLIENT),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.deleteUser).not.toHaveBeenCalled();
    });

    it('n’écrit jamais sur users sans avoir vérifié la propriété', async () => {
      repository.findOwned.mockResolvedValue(null);

      await expect(
        service.resetPassword(
          COMMERCIAL_ID,
          { password: 'MotDePasse1' },
          CLIENT,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.updateUser).not.toHaveBeenCalled();
    });

    it('refuse un projet qui n’appartient pas au client', async () => {
      repository.findOwnedProjectIds.mockResolvedValue([]);

      await expect(
        service.create(
          {
            firstName: 'Jean',
            lastName: 'Dupont',
            email: 'jean@example.test',
            password: 'MotDePasse1',
            projectIds: [PROJECT_ID],
          },
          CLIENT,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(authRepository.createUser).not.toHaveBeenCalled();
    });
  });

  describe('create', () => {
    it('refuse une adresse email déjà utilisée', async () => {
      authRepository.findByEmail.mockResolvedValue(commercialRecord() as never);

      await expect(
        service.create(
          {
            firstName: 'Jean',
            lastName: 'Dupont',
            email: 'jean@example.test',
            password: 'MotDePasse1',
          },
          CLIENT,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(authRepository.createUser).not.toHaveBeenCalled();
    });

    it('rattache toujours le commercial au client connecté', async () => {
      await service.create(
        {
          firstName: '  Jean  ',
          lastName: 'Dupont',
          email: 'jean@example.test',
          password: 'MotDePasse1',
        },
        CLIENT,
      );

      expect(repository.insertCommercialAccount).toHaveBeenCalledWith({
        id: COMMERCIAL_ID,
        first_name: 'Jean',
        last_name: 'Dupont',
        account_id: CLIENT.id,
      });
    });

    it('supprime le user en compensation si le profil échoue', async () => {
      repository.insertCommercialAccount.mockRejectedValue(
        new Error('insertion refusée'),
      );

      await expect(
        service.create(
          {
            firstName: 'Jean',
            lastName: 'Dupont',
            email: 'jean@example.test',
            password: 'MotDePasse1',
          },
          CLIENT,
        ),
      ).rejects.toThrow('insertion refusée');
      expect(repository.deleteUser).toHaveBeenCalledWith(COMMERCIAL_ID);
    });
  });

  describe('setStatus', () => {
    it('ferme le compte avant de fermer le profil', async () => {
      const ordre: string[] = [];
      repository.updateUser.mockImplementation(() => {
        ordre.push('users');
        return Promise.resolve(true);
      });
      repository.updateCommercialAccount.mockImplementation(() => {
        ordre.push('commercial_accounts');
        return Promise.resolve(true);
      });

      await service.setStatus(COMMERCIAL_ID, { isActive: false }, CLIENT);

      expect(ordre).toEqual(['users', 'commercial_accounts']);
      expect(authRepository.clearRefreshTokenHash).toHaveBeenCalledWith(
        COMMERCIAL_ID,
      );
    });

    it('ouvre le profil avant d’ouvrir le compte', async () => {
      const ordre: string[] = [];
      repository.updateUser.mockImplementation(() => {
        ordre.push('users');
        return Promise.resolve(true);
      });
      repository.updateCommercialAccount.mockImplementation(() => {
        ordre.push('commercial_accounts');
        return Promise.resolve(true);
      });

      await service.setStatus(COMMERCIAL_ID, { isActive: true }, CLIENT);

      expect(ordre).toEqual(['commercial_accounts', 'users']);
      expect(authRepository.clearRefreshTokenHash).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('retire les projets avant d’en ajouter', async () => {
      repository.listAssignedProjectIds.mockResolvedValue(['ancien']);
      repository.findOwnedProjectIds.mockResolvedValue([PROJECT_ID]);
      const ordre: string[] = [];
      repository.removeAssignments.mockImplementation(() => {
        ordre.push('remove');
        return Promise.resolve();
      });
      repository.addAssignments.mockImplementation(() => {
        ordre.push('add');
        return Promise.resolve();
      });

      await service.update(COMMERCIAL_ID, { projectIds: [PROJECT_ID] }, CLIENT);

      expect(ordre).toEqual(['remove', 'add']);
      expect(repository.removeAssignments).toHaveBeenCalledWith(COMMERCIAL_ID, [
        'ancien',
      ]);
      expect(repository.addAssignments).toHaveBeenCalledWith(COMMERCIAL_ID, [
        PROJECT_ID,
      ]);
    });

    it('ne déconnecte pas le commercial quand l’email est inchangé', async () => {
      authRepository.findByEmail.mockResolvedValue({
        id: COMMERCIAL_ID,
      } as never);

      await service.update(
        COMMERCIAL_ID,
        { email: 'jean.dupont@example.test' },
        CLIENT,
      );

      expect(repository.updateUser).not.toHaveBeenCalled();
      expect(authRepository.clearRefreshTokenHash).not.toHaveBeenCalled();
    });

    it('refuse un email déjà porté par un autre compte', async () => {
      authRepository.findByEmail.mockResolvedValue({ id: 'un-autre' } as never);

      await expect(
        service.update(COMMERCIAL_ID, { email: 'pris@example.test' }, CLIENT),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('list', () => {
    it('expose le statut porté par users, qui fait autorité', async () => {
      repository.listByAccount.mockResolvedValue([
        {
          ...commercialRecord(),
          is_active: true,
          users: { email: 'jean.dupont@example.test', is_active: false },
        },
      ]);

      const [commercial] = await service.list(CLIENT);

      expect(commercial.isActive).toBe(false);
      expect(commercial.email).toBe('jean.dupont@example.test');
    });

    it('n’interroge pas les affectations quand la liste est vide', async () => {
      repository.listByAccount.mockResolvedValue([]);

      await expect(service.list(CLIENT)).resolves.toEqual([]);
      expect(repository.listAssignments).not.toHaveBeenCalled();
    });
  });
});

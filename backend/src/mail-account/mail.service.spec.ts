import { PreconditionFailedException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import type { AuthenticatedUser } from 'src/auth/interfaces/jwt-payload.interface';
import type { InteractionsService } from 'src/interactions/interactions.service';
import type { SendMailDto } from './dto/send-mail.dto';
import type { MailAccountRow, MailRepository } from './mail.repository';
import { MailService } from './mail.service';
import { encrypt } from './utils/crypto.util';

const account: MailAccountRow = {
  id: 'mail-account-1',
  user_id: '845db62f-b0a8-47f7-9dd5-d15bd9bf3ddc',
  provider: 'GMAIL',
  email: 'commercial@example.com',
  encrypted_refresh_token: 'unused-in-reconnect-state',
  connection_status: 'reconnect_required',
  last_verified_at: '2026-08-05T07:00:00.000Z',
  last_error: 'invalid_grant',
  created_at: '2026-08-01T07:00:00.000Z',
  updated_at: '2026-08-05T07:00:00.000Z',
};

describe('MailService', () => {
  const repository = {
    findAccountByUserAndProvider: jest.fn(),
    updateConnectionHealth: jest.fn(),
  };
  const interactionsService = { create: jest.fn() };
  const service = new MailService(
    repository as unknown as MailRepository,
    {} as JwtService,
    interactionsService as unknown as InteractionsService,
  );
  const user: AuthenticatedUser = {
    id: account.user_id,
    email: account.email,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns disconnected when no Gmail account is stored', async () => {
    repository.findAccountByUserAndProvider.mockResolvedValue(null);

    await expect(service.getAccount(user.id)).resolves.toEqual({
      connected: false,
      status: 'disconnected',
    });
  });

  it('exposes a stored invalid grant as reconnect required', async () => {
    repository.findAccountByUserAndProvider.mockResolvedValue(account);

    await expect(service.getAccount(user.id)).resolves.toMatchObject({
      connected: false,
      status: 'reconnect_required',
      email: account.email,
      verificationError: 'invalid_grant',
    });
  });

  it('blocks an email before sending when reconnection is required', async () => {
    repository.findAccountByUserAndProvider.mockResolvedValue(account);
    const dto: SendMailDto = {
      to: 'lead@example.com',
      subject: 'Votre devis',
      body: 'Bonjour',
    };

    await expect(service.sendMail(user, dto)).rejects.toBeInstanceOf(
      PreconditionFailedException,
    );
    expect(interactionsService.create).not.toHaveBeenCalled();
  });

  it('persists reconnect required when Google rejects the refresh token', async () => {
    const previousEncryptionKey = process.env.MAIL_TOKEN_ENCRYPTION_KEY;
    process.env.MAIL_TOKEN_ENCRYPTION_KEY =
      'test-mail-token-encryption-key-000000';
    const connectedAccount: MailAccountRow = {
      ...account,
      encrypted_refresh_token: encrypt('revoked-refresh-token'),
      connection_status: 'connected',
      last_error: null,
    };
    repository.findAccountByUserAndProvider.mockResolvedValue(connectedAccount);
    const oauthClient = {
      setCredentials: jest.fn(),
      getAccessToken: jest.fn().mockRejectedValue(new Error('invalid_grant')),
    };
    const oauthClientSpy = jest
      .spyOn(
        service as unknown as {
          createOAuthClient: () => typeof oauthClient;
        },
        'createOAuthClient',
      )
      .mockReturnValue(oauthClient);

    try {
      await expect(
        service.sendMail(user, {
          to: 'lead@example.com',
          subject: 'Votre devis',
          body: 'Bonjour',
        }),
      ).rejects.toBeInstanceOf(PreconditionFailedException);
      expect(repository.updateConnectionHealth).toHaveBeenCalledWith(
        connectedAccount.user_id,
        'GMAIL',
        'reconnect_required',
        'invalid_grant',
      );
      expect(interactionsService.create).not.toHaveBeenCalled();
    } finally {
      oauthClientSpy.mockRestore();
      if (previousEncryptionKey === undefined) {
        delete process.env.MAIL_TOKEN_ENCRYPTION_KEY;
      } else {
        process.env.MAIL_TOKEN_ENCRYPTION_KEY = previousEncryptionKey;
      }
    }
  });
});

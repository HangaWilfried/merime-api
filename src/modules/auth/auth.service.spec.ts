import { UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import {
  type AuthAccount,
  type AuthRepository,
  type AuthSession,
} from './auth.repository.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let repository: AuthRepository;
  let account: AuthAccount;
  let storedSession: AuthSession | null;
  let createdSession: { userId: string; tokenHash: string; expiresAt: Date } | null;
  let deleteSessionCalls: number;

  beforeEach(async () => {
    account = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      passwordHash: await argon2.hash('password-valid'),
      platformRole: 'USER',
    };
    storedSession = null;
    createdSession = null;
    deleteSessionCalls = 0;
    repository = {
      findAccountByPhone: vi.fn(async (phone) => (phone === account.phone ? account : null)),
      createAccount: vi.fn(async (input) => ({
        id: '00000000-0000-4000-8000-000000000099',
        name: input.name,
        phone: input.phone,
        passwordHash: input.passwordHash,
        platformRole: 'USER' as const,
      })),
      createSession: vi.fn(async (userId, tokenHash, expiresAt) => {
        createdSession = { userId, tokenHash, expiresAt };
      }),
      findSession: vi.fn(async () => storedSession),
      deleteSession: vi.fn(async () => {
        deleteSessionCalls += 1;
        storedSession = null;
      }),
    };
    service = new AuthService(repository);
  });

  it('creates a hashed, expiring session for valid credentials', async () => {
    const result = await service.login({
      phone: account.phone,
      password: 'password-valid',
    });

    expect(result.user).toEqual({
      id: account.id,
      name: account.name,
      phone: account.phone,
      platformRole: account.platformRole,
    });
    expect(result.token).toHaveLength(43);
    expect(createdSession?.userId).toBe(account.id);
    expect(createdSession?.tokenHash).not.toBe(result.token);
    expect(createdSession?.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('returns the same authentication failure for unknown phones and wrong passwords', async () => {
    await expect(
      service.login({ phone: account.phone, password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      service.login({ phone: '+237699001234', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(createdSession).toBeNull();
  });

  it('rejects and revokes an expired session', async () => {
    storedSession = {
      user: {
        id: account.id,
        name: account.name,
        phone: account.phone,
        platformRole: account.platformRole,
      },
      expiresAt: new Date(Date.now() - 1),
    };

    await expect(service.getSession('expired-token')).resolves.toBeNull();
    expect(deleteSessionCalls).toBe(1);
  });
})

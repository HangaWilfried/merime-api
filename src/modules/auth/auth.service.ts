import { createHash, randomBytes } from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
  type AuthenticatedUser,
} from './auth.repository.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';

export const SESSION_COOKIE = 'merime_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface LoginResult {
  user: AuthenticatedUser;
  token: string;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(AUTH_REPOSITORY) private readonly authRepository: AuthRepository,
  ) {}

  async login(credentials: LoginDto): Promise<LoginResult> {
    const account = await this.authRepository.findAccountByPhone(credentials.phone);
    const passwordMatches = account
      ? await argon2.verify(account.passwordHash, credentials.password)
      : await this.consumeComparablePasswordWork(credentials.password);

    if (!account || !passwordMatches) {
      throw new UnauthorizedException('Identifiants invalides.');
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.authRepository.createSession(
      account.id,
      this.hashToken(token),
      expiresAt,
    );

    return {
      user: {
        id: account.id,
        name: account.name,
        phone: account.phone,
        platformRole: account.platformRole,
      },
      token,
      expiresAt,
    };
  }

  async register(input: RegisterDto): Promise<LoginResult> {
    const existing = await this.authRepository.findAccountByPhone(input.phone);
    if (existing) {
      throw new ConflictException({
        code: 'PHONE_ALREADY_EXISTS',
        message: 'Ce numéro de téléphone est déjà associé à un compte.',
        details: {},
      });
    }

    const passwordHash = await argon2.hash(input.password);
    const account = await this.authRepository.createAccount({
      name: input.name,
      phone: input.phone,
      city: input.city,
      neighborhood: input.neighborhood,
      passwordHash,
    });

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.authRepository.createSession(
      account.id,
      this.hashToken(token),
      expiresAt,
    );

    return {
      user: {
        id: account.id,
        name: account.name,
        phone: account.phone,
        platformRole: account.platformRole,
      },
      token,
      expiresAt,
    };
  }

  async getSession(token: string): Promise<{ user: AuthenticatedUser; expiresAt: Date } | null> {
    const session = await this.authRepository.findSession(this.hashToken(token));
    if (!session) {
      return null;
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await this.authRepository.deleteSession(this.hashToken(token));
      return null;
    }

    return session;
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) {
      await this.authRepository.deleteSession(this.hashToken(token));
    }
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async consumeComparablePasswordWork(password: string): Promise<false> {
    await argon2.hash(password);
    return false;
  }
}

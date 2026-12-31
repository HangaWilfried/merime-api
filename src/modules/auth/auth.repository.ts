import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

export type PlatformRole = 'USER' | 'ADMIN';

export interface AuthAccount {
  id: string;
  name: string;
  phone: string;
  passwordHash: string;
  platformRole: PlatformRole;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  phone: string;
  platformRole: PlatformRole;
}

export interface AuthSession {
  user: AuthenticatedUser;
  expiresAt: Date;
}

export interface CreateAccountInput {
  name: string;
  phone: string;
  city: string;
  neighborhood: string;
  passwordHash: string;
}

export interface AuthRepository {
  findAccountByPhone(phone: string): Promise<AuthAccount | null>;
  createAccount(input: CreateAccountInput): Promise<AuthAccount>;
  createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findSession(tokenHash: string): Promise<AuthSession | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

export const AUTH_REPOSITORY = Symbol('AUTH_REPOSITORY');

@Injectable()
export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAccountByPhone(phone: string): Promise<AuthAccount | null> {
    const user = await this.prisma.db.orm.public.User.where({ phone }).first();
    return user
      ? {
          id: user.id,
          name: user.name,
          phone: user.phone,
          passwordHash: user.passwordHash,
          platformRole: user.platformRole,
        }
      : null;
  }

  async createAccount(input: CreateAccountInput): Promise<AuthAccount> {
    const user = await this.prisma.db.orm.public.User.create({
      name: input.name,
      phone: input.phone,
      city: input.city,
      neighborhood: input.neighborhood,
      passwordHash: input.passwordHash,
      platformRole: 'USER',
    });

    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      passwordHash: user.passwordHash,
      platformRole: user.platformRole,
    };
  }

  async createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.prisma.db.orm.public.AuthSession.create({ userId, tokenHash, expiresAt });
  }

  async findSession(tokenHash: string): Promise<AuthSession | null> {
    const session = await this.prisma.db.orm.public.AuthSession.where({ tokenHash })
      .include('user')
      .first();

    return session
      ? {
          expiresAt: session.expiresAt,
          user: {
            id: session.user.id,
            name: session.user.name,
            phone: session.user.phone,
            platformRole: session.user.platformRole,
          },
        }
      : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.prisma.db.orm.public.AuthSession.where({ tokenHash }).deleteAndCount();
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

export interface AuthAccount {
  id: string;
  name: string;
  phone: string;
  passwordHash: string;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  phone: string;
}

export interface AuthSession {
  user: AuthenticatedUser;
  expiresAt: Date;
}

export interface AuthRepository {
  findAccountByPhone(phone: string): Promise<AuthAccount | null>;
  createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  findSession(tokenHash: string): Promise<AuthSession | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

export const AUTH_REPOSITORY = Symbol('AUTH_REPOSITORY');

@Injectable()
export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAccountByPhone(phone: string): Promise<AuthAccount | null> {
    return this.prisma.user.findUnique({
      where: { phone },
      select: { id: true, name: true, phone: true, passwordHash: true },
    });
  }

  async createSession(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.prisma.authSession.create({
      data: { userId, tokenHash, expiresAt },
    });
  }

  async findSession(tokenHash: string): Promise<AuthSession | null> {
    const session = await this.prisma.authSession.findUnique({
      where: { tokenHash },
      select: {
        expiresAt: true,
        user: { select: { id: true, name: true, phone: true } },
      },
    });

    return session;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.prisma.authSession.deleteMany({ where: { tokenHash } });
  }
}

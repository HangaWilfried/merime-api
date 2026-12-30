import { Injectable } from '@nestjs/common';
import type { PlatformRole } from '../auth/auth.repository.js';
import { PrismaService } from '../../database/prisma.service.js';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  platformRole: PlatformRole;
  email: string | null;
  city: string | null;
  neighborhood: string | null;
}

export interface UserProfileUpdate {
  name?: string;
  phone?: string;
  email?: string | null;
  city?: string | null;
  neighborhood?: string | null;
}

export interface UserProfileRepository {
  findById(userId: string): Promise<UserProfile | null>;
  updateById(
    userId: string,
    update: UserProfileUpdate,
  ): Promise<UserProfile | null>;
}

export const USER_PROFILE_REPOSITORY = Symbol('USER_PROFILE_REPOSITORY');

@Injectable()
export class PrismaUserProfileRepository implements UserProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findById(userId: string): Promise<UserProfile | null> {
    const user = await this.prisma.db.orm.public.User.where({
      id: userId,
    }).first();
    return user
      ? {
          id: user.id,
          name: user.name,
          phone: user.phone,
          platformRole: user.platformRole,
          email: user.email,
          city: user.city,
          neighborhood: user.neighborhood,
        }
      : null;
  }

  async updateById(
    userId: string,
    update: UserProfileUpdate,
  ): Promise<UserProfile | null> {
    const user = await this.prisma.db.orm.public.User.where({
      id: userId,
    }).updateFirst(update);
    return user
      ? {
          id: user.id,
          name: user.name,
          phone: user.phone,
          platformRole: user.platformRole,
          email: user.email,
          city: user.city,
          neighborhood: user.neighborhood,
        }
      : null;
  }
}

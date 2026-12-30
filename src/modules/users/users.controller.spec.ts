import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DatabaseModule } from '../../database/database.module.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
  type AuthSession,
} from '../auth/auth.repository.js';
import { SESSION_COOKIE } from '../auth/auth.service.js';
import {
  USER_PROFILE_REPOSITORY,
  type UserProfile,
  type UserProfileRepository,
} from './users.repository.js';
import { UsersModule } from './users.module.js';

describe('UsersController', () => {
  let app: INestApplication<App>;
  let session: AuthSession;
  let profile: UserProfile;
  let userProfileRepository: UserProfileRepository;
  let lookedUpUserId: string | null;
  let updatedUserId: string | null;

  beforeEach(async () => {
    session = {
      user: {
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Compte de test',
        phone: '+237689001234',
        platformRole: 'USER',
      },
      expiresAt: new Date(Date.now() + 60_000),
    };
    profile = {
      ...session.user,
      email: null,
      city: null,
      neighborhood: null,
    };
    lookedUpUserId = null;
    updatedUserId = null;
    const authRepository: AuthRepository = {
      findAccountByPhone: vi.fn(async () => null),
      createSession: vi.fn(async () => undefined),
      findSession: vi.fn(async () => session),
      deleteSession: vi.fn(async () => undefined),
    };
    userProfileRepository = {
      findById: vi.fn(async (userId) => {
        lookedUpUserId = userId;
        return userId === profile.id ? profile : null;
      }),
      updateById: vi.fn(async (userId, update) => {
        updatedUserId = userId;
        return userId === profile.id
          ? (profile = { ...profile, ...update })
          : null;
      }),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, UsersModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(USER_PROFILE_REPOSITORY)
      .useValue(userProfileRepository)
      .overrideProvider(PrismaService)
      .useValue({ db: {} })
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('returns the authenticated user profile without exposing credentials', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200)
      .expect({
        id: profile.id,
        name: profile.name,
        phone: profile.phone,
        platformRole: profile.platformRole,
        email: null,
        city: null,
        neighborhood: null,
      });

    expect(lookedUpUserId).toBe(profile.id);
  });

  it('updates only the authenticated user profile and rejects role changes', async () => {
    const response = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        name: 'Nouveau nom',
        email: 'user@example.com',
        city: 'Douala',
        neighborhood: 'Akwa',
      })
      .expect(200);

    expect(response.body.name).toBe('Nouveau nom');
    expect(response.body.email).toBe('user@example.com');
    expect(updatedUserId).toBe(profile.id);

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({ platformRole: 'ADMIN' })
      .expect(400);
  });
});

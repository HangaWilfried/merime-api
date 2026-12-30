import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../../app.module.js';
import { PrismaService } from '../../database/prisma.service.js';
import { SESSION_COOKIE } from '../auth/auth.service.js';

const databaseDescribe =
  process.env.RUN_DATABASE_TESTS === 'true' ? describe : describe.skip;

databaseDescribe('My profile with PostgreSQL', () => {
  let prisma: PrismaService | undefined;
  let app: INestApplication<App> | undefined;
  let userId: string | undefined;
  let conflictingUserId: string | undefined;
  let cookie: string;
  let existingPhone: string;
  let conflictingPhone: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    const user = await prisma.db.orm.public.User.create({
      name: 'Profile integration test',
      phone: `+237${randomInt(100_000_000, 999_999_999)}`,
      passwordHash: 'not-used-by-this-test',
    });
    userId = user.id;
    existingPhone = user.phone;

    const conflictingUser = await prisma.db.orm.public.User.create({
      name: 'Profile conflict test',
      phone: `+237${randomInt(100_000_000, 999_999_999)}`,
      passwordHash: 'not-used-by-this-test',
    });
    conflictingUserId = conflictingUser.id;
    conflictingPhone = conflictingUser.phone;

    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await prisma.db.orm.public.AuthSession.create({
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 60_000),
    });
    cookie = `${SESSION_COOKIE}=${token}`;

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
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

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (prisma && userId) {
      await prisma.db.orm.public.AuthSession.where({ userId }).deleteAndCount();
      await prisma.db.orm.public.User.where({ id: userId }).deleteAndCount();
    }
    if (prisma && conflictingUserId) {
      await prisma.db.orm.public.User.where({
        id: conflictingUserId,
      }).deleteAndCount();
    }
    if (prisma) {
      await prisma.db.close();
    }
  });

  it('reads and updates only the current account and maps duplicate phone numbers to 409', async () => {
    if (!app || !userId) {
      throw new Error(
        'L’application ou le compte de test n’est pas initialisé.',
      );
    }

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Cookie', cookie)
      .expect(200)
      .expect((response) => {
        expect(response.body.id).toBe(userId);
        expect(response.body.phone).toBe(existingPhone);
        expect(response.body.platformRole).toBe('USER');
        expect(response.body).not.toHaveProperty('passwordHash');
      });

    const updatedPhone = `+237${randomInt(100_000_000, 999_999_999)}`;
    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', cookie)
      .send({
        name: 'Profil mis à jour',
        phone: updatedPhone,
        email: 'profile@example.com',
        city: 'Douala',
        neighborhood: 'Akwa',
      })
      .expect(200)
      .expect({
        id: userId,
        name: 'Profil mis à jour',
        phone: updatedPhone,
        platformRole: 'USER',
        email: 'profile@example.com',
        city: 'Douala',
        neighborhood: 'Akwa',
      });

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', cookie)
      .send({ email: '  ', city: '  ' })
      .expect(200)
      .expect((response) => {
        expect(response.body.email).toBeNull();
        expect(response.body.city).toBeNull();
        expect(response.body.phone).toBe(updatedPhone);
      });

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', cookie)
      .send({ phone: conflictingPhone })
      .expect(409);
  });
});

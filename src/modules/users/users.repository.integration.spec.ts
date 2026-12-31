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
import {
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../storage/storage.types.js';

const databaseDescribe =
  process.env.RUN_DATABASE_TESTS === 'true' ? describe : describe.skip;

const JPEG_MAGIC = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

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

    const stubObjectStorage: ObjectStorage = {
      createPresignedUpload: async (input) => ({
        uploadUrl: `https://s3.example.test/${input.key}`,
        storageKey: input.key,
        expiresAt: new Date(Date.now() + 900_000),
        requiredHeaders: { 'Content-Type': input.mimeType },
      }),
      createPresignedDownload: async (key) =>
        `https://s3.example.test/${key}?get=1`,
      deleteObject: async () => undefined,
      inspectObject: async () => ({
        exists: true,
        sizeBytes: 512_000,
        contentType: 'image/jpeg',
        headerBytes: JPEG_MAGIC,
      }),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(OBJECT_STORAGE)
      .useValue(stubObjectStorage)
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
    const avatarKey = `users/avatars/${userId}/avatar.jpg`;
    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', cookie)
      .send({
        name: 'Profil mis à jour',
        phone: updatedPhone,
        email: 'profile@example.com',
        city: 'Douala',
        neighborhood: 'Akwa',
        avatarStorageKey: avatarKey,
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
        avatarUrl: `https://s3.example.test/${avatarKey}?get=1`,
        pharmacies: [],
      });

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', cookie)
      .send({ email: '  ', city: '  ', avatarStorageKey: null })
      .expect(200)
      .expect((response) => {
        expect(response.body.email).toBeNull();
        expect(response.body.city).toBeNull();
        expect(response.body.avatarUrl).toBeNull();
        expect(response.body.phone).toBe(updatedPhone);
      });

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', cookie)
      .send({ phone: conflictingPhone })
      .expect(409);
  });
});

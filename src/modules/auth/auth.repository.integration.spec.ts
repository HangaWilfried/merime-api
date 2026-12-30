import * as argon2 from 'argon2';
import { randomInt } from 'node:crypto';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../../app.module.js';
import { PrismaService } from '../../database/prisma.service.js';
import { SESSION_COOKIE } from './auth.service.js';

const databaseDescribe =
  process.env.RUN_DATABASE_TESTS === 'true' ? describe : describe.skip;

databaseDescribe('AuthRepository with PostgreSQL', () => {
  let prisma: PrismaService | undefined;
  let app: INestApplication<App> | undefined;
  let userId: string;
  let phone: string;
  const password = 'integration-test-password';

  beforeAll(async () => {
    const database = new PrismaService();
    prisma = database;
    const user = await database.db.orm.public.User.create({
      name: 'Merime integration test',
      phone: `+237${randomInt(100_000_000, 999_999_999)}`,
      passwordHash: await argon2.hash(password),
    });
    userId = user.id;
    phone = user.phone;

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
      await prisma.db.orm.public.User.where({ id: userId }).deleteAndCount();
    }
    if (prisma) {
      await prisma.db.close();
    }
  });

  it('logs in, reads the session cookie and logs out through the API', async () => {
    if (!app) {
      throw new Error('L’application NestJS du test d’intégration n’est pas initialisée.');
    }

    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ phone, password })
      .expect(200);
    const cookieHeader = loginResponse.headers['set-cookie']?.[0];
    const cookie = cookieHeader?.split(';', 1)[0];

    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Strict');
    expect(cookie).toMatch(new RegExp(`^${SESSION_COOKIE}=`));
    if (!cookie) {
      throw new Error('Le cookie de session attendu est absent.');
    }

    const sessionResponse = await request(app.getHttpServer())
      .get('/api/v1/auth/session')
      .set('Cookie', cookie)
      .expect(200);
    expect(sessionResponse.body).toMatchObject({ phone });

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', cookie)
      .expect(204);

    await request(app.getHttpServer())
      .get('/api/v1/auth/session')
      .set('Cookie', cookie)
      .expect(401);
  });
});

import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import * as argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
  type AuthSession,
} from './auth.repository.js';
import { DatabaseModule } from '../../database/database.module.js';
import { AuthModule } from './auth.module.js';
import { SESSION_COOKIE } from './auth.service.js';

describe('AuthController', () => {
  let app: INestApplication<App>;
  let account: {
    id: string;
    name: string;
    phone: string;
    passwordHash: string;
  };
  let session: AuthSession | null;
  let tokenHash: string | null;
  let deleteSessionCalls: number;

  beforeEach(async () => {
    account = {
      id: '00000000-0000-4000-8000-000000000001',
      name: 'Patient Merime',
      phone: '+237689001234',
      passwordHash: await argon2.hash('password-valid'),
    };
    session = null;
    tokenHash = null;
    deleteSessionCalls = 0;

    const repository: AuthRepository = {
      findAccountByPhone: vi.fn(async (phone) => (phone === account.phone ? account : null)),
      createSession: vi.fn(async (userId, newTokenHash, expiresAt) => {
        tokenHash = newTokenHash;
        session = {
          user: { id: account.id, name: account.name, phone: account.phone },
          expiresAt,
        };
        expect(userId).toBe(account.id);
      }),
      findSession: vi.fn(async (candidateHash) => (candidateHash === tokenHash ? session : null)),
      deleteSession: vi.fn(async (candidateHash) => {
        if (candidateHash === tokenHash) {
          deleteSessionCalls += 1;
          session = null;
        }
      }),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, AuthModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(repository)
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

  it('sets an HttpOnly session cookie, returns the account and supports logout', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ phone: account.phone, password: 'password-valid' })
      .expect(200);
    const cookieHeader = loginResponse.headers['set-cookie']?.[0];

    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Strict');
    const token = cookieHeader?.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`))?.[1];
    if (!token) {
      throw new Error('La réponse de connexion ne contient pas le cookie de session.');
    }

    await request(app.getHttpServer())
      .get('/api/v1/auth/session')
      .set('Cookie', `${SESSION_COOKIE}=${token}`)
      .expect(200)
      .expect({
        id: account.id,
        name: account.name,
        phone: account.phone,
      });

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Cookie', `${SESSION_COOKIE}=${token}`)
      .expect(204);

    expect(deleteSessionCalls).toBe(1);
    await request(app.getHttpServer())
      .get('/api/v1/auth/session')
      .set('Cookie', `${SESSION_COOKIE}=${token}`)
      .expect(401);
  });

  it('does not disclose whether the phone number exists', async () => {
    const unknownPhone = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ phone: '+237699001234', password: 'password-invalid' })
      .expect(401);
    const wrongPassword = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ phone: account.phone, password: 'password-invalid' })
      .expect(401);

    expect(unknownPhone.body).toEqual(wrongPassword.body);
    expect(unknownPhone.headers['set-cookie']).toBeUndefined();
  });
});

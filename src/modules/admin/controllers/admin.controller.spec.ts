import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DatabaseModule } from '../../../database/database.module.js';
import { PrismaService } from '../../../database/prisma.service.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
  type AuthSession,
} from '../../auth/auth.repository.js';
import { SESSION_COOKIE } from '../../auth/auth.service.js';
import { PharmacyStatusValue } from '../../pharmacies/dto/pharmacy-response.dto.js';
import {
  PHARMACIES_REPOSITORY,
  type PharmaciesRepository,
} from '../../pharmacies/repositories/pharmacies.repository.js';
import { OBJECT_STORAGE } from '../../storage/storage.types.js';
import { AdminModule } from '../admin.module.js';

describe('AdminController', () => {
  let app: INestApplication<App>;
  let currentSession: AuthSession;

  beforeEach(async () => {
    currentSession = {
      user: {
        id: '00000000-0000-4000-8000-000000000002',
        name: 'Marc Kouam',
        phone: '+237000000003',
        platformRole: 'ADMIN',
      },
      expiresAt: new Date(Date.now() + 60_000),
    };

    const authRepository: AuthRepository = {
      findAccountByPhone: vi.fn(async () => null),
      createSession: vi.fn(async () => undefined),
      findSession: vi.fn(async () => currentSession),
      deleteSession: vi.fn(async () => undefined),
    };

    const pharmaciesRepository: PharmaciesRepository = {
      createPharmacy: vi.fn(async () => {
        throw new Error('not used');
      }),
      findPharmaciesByUserId: vi.fn(async () => []),
      findAdminPharmacyStats: vi.fn(async () => ({
        pendingCount: 3,
        activeCount: 142,
        suspendedCount: 4,
        recentPending: [
          {
            id: '00000000-0000-4000-8000-000000000011',
            name: 'Pharmacie Saint-Luc',
            city: 'Douala',
            neighborhood: 'Akwa',
            status: PharmacyStatusValue.PENDING_VERIFICATION,
            createdAt: new Date('2026-12-30T20:00:00.000Z'),
          },
        ],
      })),
      findPendingPharmacies: vi.fn(async () => [
        {
          id: '00000000-0000-4000-8000-000000000011',
          name: 'Pharmacie Saint-Luc',
          city: 'Douala',
          neighborhood: 'Akwa',
          counterPhone: '+237699421805',
          status: PharmacyStatusValue.PENDING_VERIFICATION,
          createdAt: new Date('2026-12-30T20:00:00.000Z'),
        },
        {
          id: '00000000-0000-4000-8000-000000000012',
          name: 'Pharmacie du Rond-Point',
          city: 'Douala',
          neighborhood: 'Deïdo',
          counterPhone: '+237677153092',
          status: PharmacyStatusValue.ACTION_REQUIRED,
          createdAt: new Date('2026-12-30T19:00:00.000Z'),
        },
      ]),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, AdminModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(PHARMACIES_REPOSITORY)
      .useValue(pharmaciesRepository)
      .overrideProvider(OBJECT_STORAGE)
      .useValue({})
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

  it('rejects unauthenticated requests with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .expect(401);
  });

  it('rejects non-admin users with 403', async () => {
    currentSession.user.platformRole = 'USER';

    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(403);

    expect(response.body.code).toBe('ADMIN_ACCESS_REQUIRED');
  });

  it('returns dashboard stats for ADMIN users', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);

    expect(response.body.pendingApplicationsCount).toBe(3);
    expect(response.body.activePharmaciesCount).toBe(142);
    expect(response.body.suspendedPharmaciesCount).toBe(4);
    expect(response.body.reservationsByDay).toHaveLength(7);
    expect(response.body.recentPendingPharmacies).toHaveLength(1);
    expect(response.body.recentPendingPharmacies[0]?.name).toBe(
      'Pharmacie Saint-Luc',
    );
  });

  it('rejects unauthenticated requests to pending pharmacies with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/pharmacies/pending')
      .expect(401);
  });

  it('rejects non-admin users from pending pharmacies with 403', async () => {
    currentSession.user.platformRole = 'USER';

    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/pharmacies/pending')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(403);

    expect(response.body.code).toBe('ADMIN_ACCESS_REQUIRED');
  });

  it('returns pending pharmacies list for ADMIN users', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/pharmacies/pending')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);

    expect(response.body.total).toBe(2);
    expect(response.body.items).toHaveLength(2);
    expect(response.body.items[0]).toMatchObject({
      id: '00000000-0000-4000-8000-000000000011',
      name: 'Pharmacie Saint-Luc',
      neighborhood: 'Akwa',
      counterPhone: '+237699421805',
      status: PharmacyStatusValue.PENDING_VERIFICATION,
    });
    expect(response.body.items[1]?.status).toBe(
      PharmacyStatusValue.ACTION_REQUIRED,
    );
  });
});

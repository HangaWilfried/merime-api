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
import {
  PharmacyDocumentTypeValue,
} from '../../pharmacies/dto/create-pharmacy.dto.js';
import {
  PharmacyDocumentStatusValue,
  PharmacyStatusValue,
} from '../../pharmacies/dto/pharmacy-response.dto.js';
import {
  PHARMACIES_REPOSITORY,
  type PharmaciesRepository,
} from '../../pharmacies/repositories/pharmacies.repository.js';
import { OBJECT_STORAGE } from '../../storage/storage.types.js';
import { PharmacyRejectionReasonValue } from '../dto/admin-pharmacy-dossier.dto.js';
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
      findAdminPharmacies: vi.fn(async () => ({
        items: [
          {
            id: '00000000-0000-4000-8000-000000000011',
            name: "Pharmacie d'Akwa",
            city: 'Douala',
            neighborhood: 'Akwa',
            counterPhone: '+237699112233',
            status: PharmacyStatusValue.ACTIVE,
            createdAt: new Date('2026-12-30T20:00:00.000Z'),
          },
        ],
        cities: ['Douala'],
        neighborhoods: ['Akwa'],
      })),
      findPharmacyDossierById: vi.fn(async (id: string) =>
        id === '00000000-0000-4000-8000-000000000011'
          ? {
              id,
              name: 'Pharmacie Saint-Luc',
              city: 'Douala',
              neighborhood: 'Akwa',
              counterPhone: '+237699421805',
              landmark: 'Bd de la Liberté, face Total',
              latitude: 4.0511,
              longitude: 9.7679,
              pharmacistName: 'Dr. Mireille Ngassa',
              onpcNumber: 'ONPC-2023-1104',
              status: PharmacyStatusValue.PENDING_VERIFICATION,
              createdAt: new Date('2026-12-30T20:00:00.000Z'),
              documents: [
                {
                  id: '00000000-0000-4000-8000-000000000101',
                  type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
                  fileName: 'agrement.pdf',
                  mimeType: 'application/pdf',
                  sizeBytes: 245760,
                  storageKey: 'pharmacies/onboarding/agrement.pdf',
                  status: PharmacyDocumentStatusValue.PENDING,
                },
              ],
            }
          : null,
      ),
      updatePharmacyVerificationStatus: vi.fn(async (input) =>
        input.pharmacyId === '00000000-0000-4000-8000-000000000011'
          ? { kind: 'ok' as const, id: input.pharmacyId, status: input.nextStatus }
          : { kind: 'not-found' as const },
      ),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, AdminModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(PHARMACIES_REPOSITORY)
      .useValue(pharmaciesRepository)
      .overrideProvider(OBJECT_STORAGE)
      .useValue({
        createPresignedDownload: vi.fn(
          async (key: string) => `https://s3.example.com/${key}?signed=1`,
        ),
      })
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

  it('returns pharmacy dossier detail with signed document viewUrl for ADMIN users', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);

    expect(response.body).toMatchObject({
      id: '00000000-0000-4000-8000-000000000011',
      name: 'Pharmacie Saint-Luc',
      pharmacistName: 'Dr. Mireille Ngassa',
      onpcNumber: 'ONPC-2023-1104',
    });
    expect(response.body.documents[0]?.viewUrl).toBe(
      'https://s3.example.com/pharmacies/onboarding/agrement.pdf?signed=1',
    );
  });

  it('returns 404 when pharmacy dossier does not exist', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000099')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(404);
  });

  it('approves, requests photo, and rejects a pharmacy dossier for ADMIN users', async () => {
    const approveRes = await request(app.getHttpServer())
      .post('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011/approve')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);
    expect(approveRes.body.status).toBe(PharmacyStatusValue.ACTIVE);

    const requestPhotoRes = await request(app.getHttpServer())
      .post('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011/request-photo')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        documentType: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
        message: 'Photo floue, merci de renvoyer.',
      })
      .expect(200);
    expect(requestPhotoRes.body.status).toBe(
      PharmacyStatusValue.ACTION_REQUIRED,
    );

    const rejectRes = await request(app.getHttpServer())
      .post('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011/reject')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({ reasonCode: PharmacyRejectionReasonValue.DUPLICATE_PHARMACY })
      .expect(200);
    expect(rejectRes.body.status).toBe(PharmacyStatusValue.REJECTED);

    await request(app.getHttpServer())
      .post('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011/reject')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({ reasonCode: PharmacyRejectionReasonValue.OTHER })
      .expect(400);
  });

  it('lists and filters all system pharmacies for ADMIN users', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/pharmacies')
      .query({ status: PharmacyStatusValue.ACTIVE, city: 'Douala' })
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);

    expect(response.body.total).toBe(1);
    expect(response.body.cities).toEqual(['Douala']);
    expect(response.body.neighborhoods).toEqual(['Akwa']);
    expect(response.body.items[0]?.name).toBe("Pharmacie d'Akwa");
  });
});

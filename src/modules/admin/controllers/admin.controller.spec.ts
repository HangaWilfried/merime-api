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
import { PharmacySuspensionReasonValue } from '../dto/admin-pharmacy-detail.dto.js';
import {
  CATALOG_REPOSITORY,
  type CatalogRepository,
} from '../../catalog/catalog.repository.js';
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
      createAccount: vi.fn(async () => ({
        id: '00000000-0000-4000-8000-000000000099',
        name: 'Patient',
        phone: '+237690000000',
        passwordHash: 'hash',
        platformRole: 'USER' as const,
      })),
      createSession: vi.fn(async () => undefined),
      findSession: vi.fn(async () => currentSession),
      deleteSession: vi.fn(async () => undefined),
    };

    const pharmaciesRepository: PharmaciesRepository = {
      createPharmacy: vi.fn(async () => {
        throw new Error('not used');
      }),
      findPharmaciesByUserId: vi.fn(async () => []),
      findPharmacyMembership: vi.fn(async () => null),
      findPharmacyWorkspaceById: vi.fn(async () => null),
      findPharmacyDossierViewById: vi.fn(async () => null),
      upsertPharmacyDocument: vi.fn(async () => null),
      reviewPharmacyDocument: vi.fn(async (input) =>
        input.pharmacyId === '00000000-0000-4000-8000-000000000011' &&
        input.documentId === '00000000-0000-4000-8000-000000000101'
          ? {
              kind: 'ok' as const,
              id: input.documentId,
              status: input.status as PharmacyDocumentStatusValue,
            }
          : { kind: 'not-found' as const },
      ),
      findPharmacySchedules: vi.fn(async () => []),
      replacePharmacySchedules: vi.fn(async () => []),
      findPharmacyTeam: vi.fn(async () => null),
      addPharmacyMember: vi.fn(async () => ({ kind: 'user-not-found' as const })),
      updatePharmacyMemberRole: vi.fn(async () => ({ kind: 'not-found' as const })),
      removePharmacyMember: vi.fn(async () => ({ kind: 'not-found' as const })),
      findPharmacyInventory: vi.fn(async () => []),
      findPharmacyInventoryItemById: vi.fn(async () => null),
      searchCentralCatalogForPharmacy: vi.fn(async () => []),
      addPharmacyInventoryItem: vi.fn(async () => ({ kind: 'medicine-not-found' as const })),
      updatePharmacyInventoryItem: vi.fn(async () => ({ kind: 'not-found' as const })),
      removePharmacyInventoryItem: vi.fn(async () => ({ kind: 'not-found' as const })),
      findPharmacyReservations: vi.fn(async () => []),
      findPharmacyReservationByPickupCode: vi.fn(async () => null),
      createCounterReservation: vi.fn(async () => ({ kind: 'item-not-found' as const })),
      confirmPharmacyReservation: vi.fn(async () => ({ kind: 'not-found' as const })),
      markPharmacyReservationUnavailable: vi.fn(async () => ({ kind: 'not-found' as const })),
      completePharmacyPickup: vi.fn(async () => ({ kind: 'not-found' as const })),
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
      findAdminPharmacyDetailById: vi.fn(async (id: string) =>
        id === '00000000-0000-4000-8000-000000000011'
          ? {
              id,
              name: "Pharmacie d'Akwa",
              city: 'Douala',
              neighborhood: 'Akwa',
              landmark: 'Rue Joss',
              counterPhone: '+237699112233',
              pharmacistName: 'Dr. Jean-Paul Mbarga',
              onpcNumber: 'ONPC-DLA-0412',
              status: PharmacyStatusValue.ACTIVE,
              createdAt: new Date('2024-03-12T10:00:00.000Z'),
              membersCount: 3,
              verifiedAt: new Date('2024-03-12T12:00:00.000Z'),
              suspendedAt: null,
              suspensionReasonCode: null,
              suspensionCustomReason: null,
              documents: [],
            }
          : null,
      ),
      updateAdminPharmacySuspension: vi.fn(async (input) =>
        input.pharmacyId === '00000000-0000-4000-8000-000000000011'
          ? {
              kind: 'ok' as const,
              id: input.pharmacyId,
              status: input.nextStatus as PharmacyStatusValue,
            }
          : { kind: 'not-found' as const },
      ),
    };

    const existingMedicine = {
      id: '00000000-0000-4000-8000-000000000201',
      brandName: 'Clamoxyl',
      dci: 'Amoxicilline',
      dosage: '500 mg',
      form: 'Gélule',
      laboratory: 'GSK',
      packaging: 'Boîte de 12',
      requiresPrescription: true,
      isActive: true,
      createdAt: new Date('2026-12-30T20:00:00.000Z'),
    };

    const catalogRepository: CatalogRepository = {
      findMedicines: vi.fn(async () => [existingMedicine]),
      findMedicineById: vi.fn(async (id) =>
        id === existingMedicine.id ? existingMedicine : null,
      ),
      findPotentialDuplicate: vi.fn(async (input) =>
        input.brandName.toLowerCase() === 'clamoxyl' &&
        input.excludeId !== existingMedicine.id
          ? existingMedicine
          : null,
      ),
      createMedicine: vi.fn(async (input) => ({
        id: '00000000-0000-4000-8000-000000000202',
        brandName: input.brandName,
        dci: input.dci,
        dosage: input.dosage,
        form: input.form,
        laboratory: input.laboratory,
        packaging: input.packaging,
        requiresPrescription: input.requiresPrescription,
        isActive: true,
        createdAt: new Date('2026-12-31T01:00:00.000Z'),
      })),
      updateMedicine: vi.fn(async (input) =>
        input.id === existingMedicine.id
          ? {
              id: input.id,
              brandName: input.brandName,
              dci: input.dci,
              dosage: input.dosage,
              form: input.form,
              laboratory: input.laboratory,
              packaging: input.packaging,
              requiresPrescription: input.requiresPrescription,
              isActive: existingMedicine.isActive,
              createdAt: existingMedicine.createdAt,
            }
          : null,
      ),
      setMedicineActive: vi.fn(async (input) =>
        input.id === existingMedicine.id
          ? {
              ...existingMedicine,
              isActive: input.isActive,
            }
          : null,
      ),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, AdminModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(PHARMACIES_REPOSITORY)
      .useValue(pharmaciesRepository)
      .overrideProvider(CATALOG_REPOSITORY)
      .useValue(catalogRepository)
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

  it('lists and filters central catalog medicines for ADMIN users', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/catalog')
      .query({ prescription: 'rx', search: 'Clamoxyl' })
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);

    expect(response.body.total).toBe(1);
    expect(response.body.items[0]).toMatchObject({
      brandName: 'Clamoxyl',
      dci: 'Amoxicilline',
      dosage: '500 mg',
      requiresPrescription: true,
    });
  });

  it('returns system pharmacy detail, suspends and reactivates it for ADMIN users', async () => {
    const detailRes = await request(app.getHttpServer())
      .get('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011/detail')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);

    expect(detailRes.body).toMatchObject({
      name: "Pharmacie d'Akwa",
      onpcNumber: 'ONPC-DLA-0412',
      membersCount: 3,
      status: PharmacyStatusValue.ACTIVE,
    });

    const suspendRes = await request(app.getHttpServer())
      .post('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011/suspend')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({ reasonCode: PharmacySuspensionReasonValue.EXPIRED_LICENSE })
      .expect(200);
    expect(suspendRes.body.status).toBe(PharmacyStatusValue.SUSPENDED);

    const reactivateRes = await request(app.getHttpServer())
      .post('/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011/reactivate')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);
    expect(reactivateRes.body.status).toBe(PharmacyStatusValue.ACTIVE);
  });

  it('creates a catalog medicine and detects potential duplicates unless forced', async () => {
    const createdRes = await request(app.getHttpServer())
      .post('/api/v1/admin/catalog')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        brandName: 'Doliprane',
        dci: 'Paracétamol',
        dosage: '1000 mg',
        form: 'Comprimé',
        laboratory: 'Sanofi',
        packaging: 'Boîte de 8',
        requiresPrescription: false,
      })
      .expect(201);
    expect(createdRes.body.brandName).toBe('Doliprane');

    const duplicateRes = await request(app.getHttpServer())
      .post('/api/v1/admin/catalog')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        brandName: 'Clamoxyl',
        dci: 'Amoxicilline',
        dosage: '500 mg',
        form: 'Gélule',
        laboratory: 'GSK',
        packaging: 'Boîte de 12',
        requiresPrescription: true,
      })
      .expect(409);
    expect(duplicateRes.body.code).toBe('CATALOG_DUPLICATE_MEDICINE');
    expect(duplicateRes.body.details.duplicate.brandName).toBe('Clamoxyl');

    const forcedRes = await request(app.getHttpServer())
      .post('/api/v1/admin/catalog')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        brandName: 'Clamoxyl',
        dci: 'Amoxicilline',
        dosage: '500 mg',
        form: 'Gélule',
        laboratory: 'GSK',
        packaging: 'Boîte de 12',
        requiresPrescription: true,
        force: true,
      })
      .expect(201);
    expect(forcedRes.body.brandName).toBe('Clamoxyl');
  });

  it('retrieves a catalog medicine detail and updates it', async () => {
    const detailRes = await request(app.getHttpServer())
      .get('/api/v1/admin/catalog/00000000-0000-4000-8000-000000000201')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);
    expect(detailRes.body.brandName).toBe('Clamoxyl');
    expect(detailRes.body.isActive).toBe(true);

    await request(app.getHttpServer())
      .get('/api/v1/admin/catalog/00000000-0000-4000-8000-000000000999')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(404);

    const updatedRes = await request(app.getHttpServer())
      .patch('/api/v1/admin/catalog/00000000-0000-4000-8000-000000000201')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        brandName: 'Clamoxyl',
        dci: 'Amoxicilline',
        dosage: '1 g',
        form: 'Comprimé',
        laboratory: 'GSK',
        packaging: 'Boîte de 14',
        requiresPrescription: true,
      })
      .expect(200);
    expect(updatedRes.body.dosage).toBe('1 g');
    expect(updatedRes.body.packaging).toBe('Boîte de 14');

    const archivedRes = await request(app.getHttpServer())
      .post('/api/v1/admin/catalog/00000000-0000-4000-8000-000000000201/archive')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);
    expect(archivedRes.body.isActive).toBe(false);

    const reactivatedRes = await request(app.getHttpServer())
      .post('/api/v1/admin/catalog/00000000-0000-4000-8000-000000000201/reactivate')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .expect(200);
    expect(reactivatedRes.body.isActive).toBe(true);
  });

  it('allows admin to approve or reject an individual pharmacy document', async () => {
    const res = await request(app.getHttpServer())
      .patch(
        '/api/v1/admin/pharmacies/00000000-0000-4000-8000-000000000011/documents/00000000-0000-4000-8000-000000000101',
      )
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({ status: 'APPROVED' })
      .expect(200);

    expect(res.body).toEqual({
      id: '00000000-0000-4000-8000-000000000101',
      status: 'APPROVED',
    });
  });
});

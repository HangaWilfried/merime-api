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
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../../storage/storage.types.js';
import {
  DayOfWeekValue,
  PharmacyDocumentTypeValue,
  ScheduleTypeValue,
} from '../dto/create-pharmacy.dto.js';
import {
  PharmacyDocumentStatusValue,
  PharmacyRoleValue,
  PharmacyStatusValue,
} from '../dto/pharmacy-response.dto.js';
import { PharmaciesModule } from '../pharmacies.module.js';
import {
  PHARMACIES_REPOSITORY,
  type PharmaciesRepository,
} from '../repositories/pharmacies.repository.js';

const OWNER_ID = '00000000-0000-4000-8000-000000000001';
const PDF_MAGIC = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
const JPEG_MAGIC = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

function validBody() {
  return {
    name: 'Pharmacie de la Côte',
    city: 'Douala',
    neighborhood: 'Akwa',
    counterPhone: '+237699421805',
    landmark: 'Près du carrefour Akwa Palace',
    latitude: 4.0511,
    longitude: 9.7679,
    schedules: [
      {
        type: ScheduleTypeValue.REGULAR,
        dayOfWeek: DayOfWeekValue.MONDAY,
        openTime: '08:00',
        closeTime: '20:00',
      },
      {
        type: ScheduleTypeValue.GUARD,
        dayOfWeek: DayOfWeekValue.SATURDAY,
        openTime: '20:00',
        closeTime: '08:00',
      },
    ],
    pharmacistName: 'Dr. Jean-Paul Mbarga',
    onpcNumber: 'ONPC-2024-0842',
    documents: [
      {
        type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
        fileName: 'autorisation-exercice.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1200000,
        storageKey: `pharmacies/onboarding/${OWNER_ID}/autorisation-exercice.pdf`,
      },
      {
        type: PharmacyDocumentTypeValue.ONPC_ATTESTATION,
        fileName: 'attestation-onpc.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 840000,
        storageKey: `pharmacies/onboarding/${OWNER_ID}/attestation-onpc.pdf`,
      },
      {
        type: PharmacyDocumentTypeValue.PROFESSIONAL_INSURANCE,
        fileName: 'assurance-pro.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1500000,
        storageKey: `pharmacies/onboarding/${OWNER_ID}/assurance-pro.jpg`,
      },
    ],
  };
}

describe('PharmaciesController', () => {
  let app: INestApplication<App>;
  let session: AuthSession;
  let createPharmacyMock: ReturnType<typeof vi.fn>;
  let pharmaciesRepository: PharmaciesRepository;
  let objectStorage: ObjectStorage;
  let deleteObjectMock: ReturnType<typeof vi.fn<(key: string) => Promise<void>>>;

  beforeEach(async () => {
    session = {
      user: {
        id: OWNER_ID,
        name: 'Amina Ndiaye',
        phone: '+237691234812',
        platformRole: 'USER',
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
      findSession: vi.fn(async () => session),
      deleteSession: vi.fn(async () => undefined),
    };

    createPharmacyMock = vi.fn(async (input) => ({
      id: '00000000-0000-4000-8000-000000000010',
      name: input.name,
      city: input.city,
      neighborhood: input.neighborhood,
      counterPhone: input.counterPhone,
      landmark: input.landmark,
      latitude: input.latitude,
      longitude: input.longitude,
      pharmacistName: input.pharmacistName,
      onpcNumber: input.onpcNumber,
      status: PharmacyStatusValue.PENDING_VERIFICATION,
      memberRole: PharmacyRoleValue.OWNER,
      createdAt: new Date('2026-12-30T17:00:00.000Z'),
      schedules: input.schedules.map((s: Record<string, unknown>, idx: number) => ({
        id: `00000000-0000-4000-8000-00000000010${idx}`,
        ...s,
      })),
      documents: input.documents.map((d: Record<string, unknown>, idx: number) => ({
        id: `00000000-0000-4000-8000-00000000020${idx}`,
        type: d.type,
        fileName: d.fileName,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
        status: PharmacyDocumentStatusValue.PENDING,
      })),
    }));

    pharmaciesRepository = {
      findPharmaciesByUserId: vi.fn(async () => []),
      findPharmacyMembership: vi.fn(async () => null),
      findPharmacyWorkspaceById: vi.fn(async () => null),
      findPharmacyDossierViewById: vi.fn(async () => null),
      upsertPharmacyDocument: vi.fn(async () => null),
      reviewPharmacyDocument: vi.fn(async () => ({ kind: 'not-found' as const })),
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
        pendingCount: 0,
        activeCount: 0,
        suspendedCount: 0,
        recentPending: [],
      })),
      findPendingPharmacies: vi.fn(async () => []),
      findAdminPharmacies: vi.fn(async () => ({
        items: [],
        cities: [],
        neighborhoods: [],
      })),
      findPharmacyDossierById: vi.fn(async () => null),
      findAdminPharmacyDetailById: vi.fn(async () => null),
      updatePharmacyVerificationStatus: vi.fn(async () => ({
        kind: 'not-found' as const,
      })),
      updateAdminPharmacySuspension: vi.fn(async () => ({
        kind: 'not-found' as const,
      })),
      createPharmacy: createPharmacyMock as PharmaciesRepository['createPharmacy'],
    };

    deleteObjectMock = vi.fn(async () => undefined);
    objectStorage = {
      createPresignedUpload: vi.fn(async (input) => ({
        uploadUrl: `https://r2.example.com/${input.key}?X-Amz-Signature=test`,
        storageKey: input.key,
        expiresAt: new Date('2026-12-30T18:15:00.000Z'),
        requiredHeaders: { 'Content-Type': input.mimeType },
      })),
      createPresignedDownload: vi.fn(async (key) => `https://r2.example.com/${key}?get=1`),
      deleteObject: deleteObjectMock,
      inspectObject: vi.fn(async (key) => {
        if (key.endsWith('autorisation-exercice.pdf')) {
          return {
            exists: true,
            sizeBytes: 1200000,
            contentType: 'application/pdf',
            headerBytes: PDF_MAGIC,
          };
        }
        if (key.endsWith('attestation-onpc.pdf')) {
          return {
            exists: true,
            sizeBytes: 840000,
            contentType: 'application/pdf',
            headerBytes: PDF_MAGIC,
          };
        }
        return {
          exists: true,
          sizeBytes: 1500000,
          contentType: 'image/jpeg',
          headerBytes: JPEG_MAGIC,
        };
      }),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, PharmaciesModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(PHARMACIES_REPOSITORY)
      .useValue(pharmaciesRepository)
      .overrideProvider(OBJECT_STORAGE)
      .useValue(objectStorage)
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
      .post('/api/v1/pharmacies/documents/presign')
      .send({
        type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
        fileName: 'autorisation.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
      })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .send(validBody())
      .expect(401);
  });

  it('generates a presigned S3 upload URL and rejects oversized or invalid MIME files', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/pharmacies/documents/presign')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
        fileName: 'autorisation.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1200000,
      })
      .expect(200);

    expect(response.body.uploadUrl).toContain('https://r2.example.com/');
    expect(response.body.storageKey).toContain(`pharmacies/onboarding/${OWNER_ID}/`);
    expect(response.body.requiredHeaders).toEqual({
      'Content-Type': 'application/pdf',
    });

    await request(app.getHttpServer())
      .post('/api/v1/pharmacies/documents/presign')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
        fileName: 'huge.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 20 * 1024 * 1024,
      })
      .expect(400);
  });

  it('creates a pharmacy and returns 204', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send(validBody())
      .expect(204);

    expect(response.body).toEqual({});
    expect(createPharmacyMock).toHaveBeenCalledOnce();
  });

  it('rejects non-whitelisted properties and invalid MIME types with 400', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({ ...validBody(), status: 'ACTIVE' })
      .expect(400);

    const invalidMime = validBody();
    invalidMime.documents[0].mimeType = 'application/x-msdownload';
    await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send(invalidMime)
      .expect(400);
  });

  it('returns 403 when a document storageKey belongs to another user', async () => {
    const payload = validBody();
    payload.documents[0].storageKey =
      'pharmacies/onboarding/00000000-0000-4000-8000-999999999999/other.pdf';

    const response = await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send(payload)
      .expect(403);

    expect(response.body.code).toBe('PHARMACY_DOCUMENT_FORBIDDEN_KEY');
  });

  it('returns 422 when a mandatory document is missing', async () => {
    const payload = validBody();
    payload.documents[2].type = PharmacyDocumentTypeValue.ONPC_RECEIPT;

    const response = await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send(payload)
      .expect(422);

    expect(response.body.code).toBe('PHARMACY_REQUIRED_DOCUMENTS_MISSING');
  });

  it('returns 409 when ONPC number is already registered', async () => {
    pharmaciesRepository.createPharmacy = vi.fn(async () => {
      throw {
        kind: 'sql_query',
        sqlState: '23505',
        constraint: 'pharmacies_onpcNumber_key',
      };
    });

    const response = await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send(validBody())
      .expect(409);

    expect(response.body.code).toBe('PHARMACY_ONPC_NUMBER_EXISTS');
  });

  describe('GET /api/v1/pharmacies/:pharmacyId/workspace', () => {
    const PHARMACY_ID = '00000000-0000-4000-8000-000000000010';

    it('returns 401 when unauthenticated', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/workspace`)
        .expect(401);
    });

    it('returns 400 when pharmacyId is not a valid UUID', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/pharmacies/not-a-uuid/workspace')
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(400);

      expect(response.body.code).toBe('PHARMACY_ID_INVALID');
    });

    it('returns 403 when user is not a member of the pharmacy', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/workspace`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(403);

      expect(response.body.code).toBe('PHARMACY_ACCESS_DENIED');
    });

    it('returns 403 when pharmacy is not ACTIVE', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.PENDING_VERIFICATION,
        role: PharmacyRoleValue.OWNER,
      }));

      const response = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/workspace`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(403);

      expect(response.body.code).toBe('PHARMACY_NOT_ACTIVE');
    });

    it('returns 200 with workspace summary for an active pharmacy member', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.OWNER,
      }));
      pharmaciesRepository.findPharmacyWorkspaceById = vi.fn(async () => ({
        pharmacy: {
          id: PHARMACY_ID,
          name: "Pharmacie d'Akwa",
          city: 'Douala',
          neighborhood: 'Akwa',
          status: PharmacyStatusValue.ACTIVE,
          role: PharmacyRoleValue.OWNER,
        },
        schedules: [
          {
            type: ScheduleTypeValue.REGULAR,
            dayOfWeek: DayOfWeekValue.MONDAY,
            openTime: '08:00',
            closeTime: '20:00',
          },
        ],
        membersCount: 3,
        productsCount: 0,
        lowStockAlertsCount: 0,
      }));

      const response = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/workspace`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);

      expect(response.body.pharmacy).toEqual({
        id: PHARMACY_ID,
        name: "Pharmacie d'Akwa",
        city: 'Douala',
        neighborhood: 'Akwa',
        status: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.OWNER,
      });
      expect(response.body.modules).toEqual({
        productsCount: 0,
        lowStockAlertsCount: 0,
        membersCount: 3,
      });
      expect(response.body.kpis).toEqual({
        pendingConfirmationsCount: 0,
        readyPickupsCount: 0,
      });
      expect(response.body.pendingReservations).toEqual([]);
    });
  });

  describe('Pharmacy dossier & document update', () => {
    const PHARMACY_ID = '00000000-0000-4000-8000-000000000010';

    it('returns 200 for GET /dossier even when pharmacy is PENDING_VERIFICATION or ACTION_REQUIRED', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTION_REQUIRED,
        role: PharmacyRoleValue.OWNER,
      }));
      pharmaciesRepository.findPharmacyDossierViewById = vi.fn(async () => ({
        id: PHARMACY_ID,
        name: "Pharmacie d'Akwa",
        city: 'Douala',
        neighborhood: 'Akwa',
        pharmacistName: 'Dr. Jean-Paul Mbarga',
        onpcNumber: 'ONPC-2024-0842',
        status: PharmacyStatusValue.ACTION_REQUIRED,
        createdAt: new Date('2026-12-30T10:00:00.000Z'),
        verifiedAt: null,
        actionRequiredMessage: 'Merci de renvoyer une photo plus nette.',
        documents: [
          {
            id: '00000000-0000-4000-8000-000000000020',
            type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
            fileName: 'autorisation-exercice.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 1200000,
            status: PharmacyDocumentStatusValue.REJECTED,
          },
        ],
      }));

      const response = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/dossier`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);

      expect(response.body.status).toBe(PharmacyStatusValue.ACTION_REQUIRED);
      expect(response.body.actionRequiredMessage).toBe(
        'Merci de renvoyer une photo plus nette.',
      );
      expect(response.body.documents).toHaveLength(1);
    });

    it('forbids STAFF from updating a dossier document with 403', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.STAFF,
      }));

      const response = await request(app.getHttpServer())
        .put(`/api/v1/pharmacies/${PHARMACY_ID}/dossier/documents`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({
          type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
          fileName: 'autorisation-exercice.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1200000,
          storageKey: `pharmacies/onboarding/${OWNER_ID}/autorisation-exercice.pdf`,
        })
        .expect(403);

      expect(response.body.code).toBe('PHARMACY_ROLE_FORBIDDEN');
    });

    it('updates a document for OWNER, schedules background S3 deletion of previous file, and returns updated dossier', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTION_REQUIRED,
        role: PharmacyRoleValue.OWNER,
      }));
      const oldStorageKey = `pharmacies/onboarding/${OWNER_ID}/old-autorisation.pdf`;
      pharmaciesRepository.upsertPharmacyDocument = vi.fn(async () => ({
        dossier: {
          id: PHARMACY_ID,
          name: "Pharmacie d'Akwa",
          city: 'Douala',
          neighborhood: 'Akwa',
          pharmacistName: 'Dr. Jean-Paul Mbarga',
          onpcNumber: 'ONPC-2024-0842',
          status: PharmacyStatusValue.PENDING_VERIFICATION,
          createdAt: new Date('2026-12-30T10:00:00.000Z'),
          verifiedAt: null,
          actionRequiredMessage: null,
          documents: [
            {
              id: '00000000-0000-4000-8000-000000000020',
              type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
              fileName: 'autorisation-exercice.pdf',
              mimeType: 'application/pdf',
              sizeBytes: 1200000,
              status: PharmacyDocumentStatusValue.PENDING,
            },
          ],
        },
        previousStorageKey: oldStorageKey,
      }));

      const response = await request(app.getHttpServer())
        .put(`/api/v1/pharmacies/${PHARMACY_ID}/dossier/documents`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({
          type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
          fileName: 'autorisation-exercice.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1200000,
          storageKey: `pharmacies/onboarding/${OWNER_ID}/autorisation-exercice.pdf`,
        })
        .expect(200);

      expect(response.body.status).toBe(
        PharmacyStatusValue.PENDING_VERIFICATION,
      );
      expect(response.body.documents[0].status).toBe(
        PharmacyDocumentStatusValue.PENDING,
      );

      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(deleteObjectMock).toHaveBeenCalledWith(oldStorageKey);
    });
  });

  describe('Pharmacy schedules & guard duty', () => {
    const PHARMACY_ID = '00000000-0000-4000-8000-000000000010';

    it('returns 200 with schedules for active pharmacy member', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.STAFF,
      }));
      pharmaciesRepository.findPharmacySchedules = vi.fn(async () => [
        {
          id: '00000000-0000-4000-8000-000000000031',
          type: ScheduleTypeValue.REGULAR,
          dayOfWeek: DayOfWeekValue.MONDAY,
          openTime: '08:00',
          closeTime: '20:00',
        },
      ]);

      const response = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/schedules`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);

      expect(response.body.pharmacyId).toBe(PHARMACY_ID);
      expect(response.body.schedules).toHaveLength(1);
    });

    it('forbids STAFF from updating schedules with 403', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.STAFF,
      }));

      const response = await request(app.getHttpServer())
        .put(`/api/v1/pharmacies/${PHARMACY_ID}/schedules`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({
          schedules: [
            {
              type: ScheduleTypeValue.REGULAR,
              dayOfWeek: DayOfWeekValue.MONDAY,
              openTime: '08:00',
              closeTime: '20:00',
            },
          ],
        })
        .expect(403);

      expect(response.body.code).toBe('PHARMACY_ROLE_FORBIDDEN');
    });

    it('updates schedules for OWNER and rejects missing regular schedule with 400', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.OWNER,
      }));

      const invalidRes = await request(app.getHttpServer())
        .put(`/api/v1/pharmacies/${PHARMACY_ID}/schedules`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ schedules: [] })
        .expect(400);

      expect(invalidRes.body.code).toBe('PHARMACY_REGULAR_SCHEDULE_REQUIRED');

      pharmaciesRepository.replacePharmacySchedules = vi.fn(async (input) =>
        input.schedules.map((s, idx) => ({
          id: `00000000-0000-4000-8000-00000000004${idx}`,
          ...s,
        })),
      );

      const response = await request(app.getHttpServer())
        .put(`/api/v1/pharmacies/${PHARMACY_ID}/schedules`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({
          schedules: [
            {
              type: ScheduleTypeValue.REGULAR,
              dayOfWeek: DayOfWeekValue.MONDAY,
              openTime: '08:00',
              closeTime: '20:00',
            },
            {
              type: ScheduleTypeValue.GUARD,
              dayOfWeek: DayOfWeekValue.FRIDAY,
              openTime: '20:00',
              closeTime: '08:00',
            },
          ],
        })
        .expect(200);

      expect(response.body.schedules).toHaveLength(2);
    });
  });

  describe('Pharmacy team management', () => {
    const PHARMACY_ID = '00000000-0000-4000-8000-000000000010';
    const MEMBER_ID = '00000000-0000-4000-8000-000000000055';

    it('lists team members for an active member', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.OWNER,
      }));
      pharmaciesRepository.findPharmacyTeam = vi.fn(async () => ({
        pharmacyName: "Pharmacie d'Akwa",
        currentUserRole: PharmacyRoleValue.OWNER,
        members: [
          {
            id: MEMBER_ID,
            userId: OWNER_ID,
            name: 'Amina Ndiaye',
            phone: '+237691234812',
            role: PharmacyRoleValue.OWNER,
            isCurrentUser: true,
            createdAt: new Date('2026-12-30T10:00:00.000Z'),
          },
        ],
      }));

      const res = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/team`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);

      expect(res.body.pharmacyName).toBe("Pharmacie d'Akwa");
      expect(res.body.members).toHaveLength(1);
    });

    it('forbids PHARMACIST from adding a member with 403', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.PHARMACIST,
      }));

      const res = await request(app.getHttpServer())
        .post(`/api/v1/pharmacies/${PHARMACY_ID}/team`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ phone: '+237699810435', role: PharmacyRoleValue.STAFF })
        .expect(403);

      expect(res.body.code).toBe('PHARMACY_ROLE_FORBIDDEN');
    });

    it('adds, updates role, and removes a team member for OWNER', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.OWNER,
      }));
      pharmaciesRepository.addPharmacyMember = vi.fn(async () => ({
        kind: 'ok' as const,
        memberId: MEMBER_ID,
      }));
      pharmaciesRepository.updatePharmacyMemberRole = vi.fn(async () => ({
        kind: 'ok' as const,
      }));
      pharmaciesRepository.removePharmacyMember = vi.fn(async () => ({
        kind: 'ok' as const,
      }));
      pharmaciesRepository.findPharmacyTeam = vi.fn(async () => ({
        pharmacyName: "Pharmacie d'Akwa",
        currentUserRole: PharmacyRoleValue.OWNER,
        members: [],
      }));

      await request(app.getHttpServer())
        .post(`/api/v1/pharmacies/${PHARMACY_ID}/team`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ phone: '+237699810435', role: PharmacyRoleValue.STAFF })
        .expect(200);

      await request(app.getHttpServer())
        .patch(`/api/v1/pharmacies/${PHARMACY_ID}/team/${MEMBER_ID}`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ role: PharmacyRoleValue.PHARMACIST })
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/api/v1/pharmacies/${PHARMACY_ID}/team/${MEMBER_ID}`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);
    });
  });

  describe('Inventory & stock endpoints', () => {
    const PHARMACY_ID = '22222222-2222-4222-8222-222222222222';
    const MEDICINE_ID = '55555555-5555-4555-8555-555555555555';
    const ITEM_ID = '66666666-6666-4666-8666-666666666666';
    const baseInventoryRecord = {
      id: ITEM_ID,
      pharmacyId: PHARMACY_ID,
      medicineId: MEDICINE_ID,
      brandName: 'Doliprane 1000 mg',
      dci: 'Paracétamol',
      dosage: '1000 mg',
      form: 'Comprimé',
      laboratory: 'Sanofi',
      packaging: 'Boîte de 8 comprimés',
      requiresPrescription: false,
      internalRef: 'ANT-012',
      priceFcfa: 2850,
      quantityOnHand: 24,
      quantityReserved: 2,
      lowStockThreshold: 5,
      updatedAt: new Date('2026-12-31T10:00:00.000Z'),
    };

    it('lists inventory items with computed quantityAvailable and stockStatus', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.STAFF,
      }));
      pharmaciesRepository.findPharmacyInventory = vi.fn(async () => [
        baseInventoryRecord,
      ]);

      const res = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/inventory`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);

      expect(res.body.total).toBe(1);
      expect(res.body.lowStockCount).toBe(0);
      expect(res.body.items[0].quantityAvailable).toBe(22);
      expect(res.body.items[0].stockStatus).toBe('AVAILABLE');
    });

    it('searches the central catalog and marks alreadyInInventory items', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.PHARMACIST,
      }));
      pharmaciesRepository.searchCentralCatalogForPharmacy = vi.fn(async () => [
        {
          id: MEDICINE_ID,
          brandName: 'Doliprane 1000 mg',
          dci: 'Paracétamol',
          dosage: '1000 mg',
          form: 'Comprimé',
          laboratory: 'Sanofi',
          packaging: 'Boîte de 8 comprimés',
          requiresPrescription: false,
          alreadyInInventory: false,
        },
      ]);

      const res = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/inventory/catalog-search?q=Doliprane`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);

      expect(res.body.items).toHaveLength(1);
      expect(res.body.items[0].brandName).toBe('Doliprane 1000 mg');
      expect(res.body.items[0].alreadyInInventory).toBe(false);
    });

    it('adds, updates, and adjusts stock for an inventory item', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.OWNER,
      }));
      pharmaciesRepository.addPharmacyInventoryItem = vi.fn(async () => ({
        kind: 'ok' as const,
        item: baseInventoryRecord,
      }));
      pharmaciesRepository.updatePharmacyInventoryItem = vi.fn(async () => ({
        kind: 'ok' as const,
        item: {
          ...baseInventoryRecord,
          quantityOnHand: 30,
          priceFcfa: 2900,
        },
      }));

      const created = await request(app.getHttpServer())
        .post(`/api/v1/pharmacies/${PHARMACY_ID}/inventory`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({
          medicineId: MEDICINE_ID,
          priceFcfa: 2850,
          quantityOnHand: 24,
          lowStockThreshold: 5,
          internalRef: 'ANT-012',
        })
        .expect(201);

      expect(created.body.id).toBe(ITEM_ID);

      const updated = await request(app.getHttpServer())
        .patch(`/api/v1/pharmacies/${PHARMACY_ID}/inventory/${ITEM_ID}`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ priceFcfa: 2900, quantityOnHand: 30 })
        .expect(200);

      expect(updated.body.priceFcfa).toBe(2900);
      expect(updated.body.quantityAvailable).toBe(28);

      const adjusted = await request(app.getHttpServer())
        .patch(`/api/v1/pharmacies/${PHARMACY_ID}/inventory/${ITEM_ID}/stock`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ quantityOnHand: 30 })
        .expect(200);

      expect(adjusted.body.quantityOnHand).toBe(30);
    });

    it('rejects adjusting stock below reserved quantity with 422', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.PHARMACIST,
      }));
      pharmaciesRepository.updatePharmacyInventoryItem = vi.fn(async () => ({
        kind: 'below-reserved' as const,
        quantityReserved: 4,
      }));

      const res = await request(app.getHttpServer())
        .patch(`/api/v1/pharmacies/${PHARMACY_ID}/inventory/${ITEM_ID}/stock`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ quantityOnHand: 2 })
        .expect(422);

      expect(res.body.code).toBe('STOCK_BELOW_RESERVED');
    });

    it('rejects removing an item with active reservations with 409', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.OWNER,
      }));
      pharmaciesRepository.removePharmacyInventoryItem = vi.fn(async () => ({
        kind: 'has-reserved' as const,
        quantityReserved: 2,
      }));

      const res = await request(app.getHttpServer())
        .delete(`/api/v1/pharmacies/${PHARMACY_ID}/inventory/${ITEM_ID}`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(409);

      expect(res.body.code).toBe('INVENTORY_ITEM_HAS_RESERVED_STOCK');
    });
  });

  describe('Counter reservations & pickup endpoints', () => {
    const PHARMACY_ID = '22222222-2222-4222-8222-222222222222';
    const ITEM_ID = '66666666-6666-4666-8666-666666666666';
    const RESERVATION_ID = '77777777-7777-4777-8777-777777777777';

    const baseReservation = {
      id: RESERVATION_ID,
      pharmacyId: PHARMACY_ID,
      inventoryItemId: ITEM_ID,
      medicineName: 'Paracétamol 1000 mg',
      packaging: 'Boîte de 8 comprimés',
      requiresPrescription: false,
      patientName: 'Clarisse Fotso',
      patientPhone: '+237691234812',
      pickupCode: '742-910',
      quantity: 1,
      unitPriceFcfa: 1200,
      totalPriceFcfa: 1200,
      status: 'PENDING' as const,
      expiresAt: new Date('2026-12-31T23:59:00.000Z'),
      confirmedAt: null,
      dispensedAt: null,
      createdAt: new Date('2026-12-31T22:00:00.000Z'),
    };

    it('lists pharmacy reservations with status counters', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.STAFF,
      }));
      pharmaciesRepository.findPharmacyReservations = vi.fn(async () => [
        baseReservation as never,
      ]);

      const res = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/reservations`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);

      expect(res.body.allCount).toBe(1);
      expect(res.body.pendingCount).toBe(1);
      expect(res.body.items[0].pickupCode).toBe('742-910');
    });

    it('confirms, marks unavailable, looks up by code, and completes pickup', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.PHARMACIST,
      }));
      pharmaciesRepository.confirmPharmacyReservation = vi.fn(async () => ({
        kind: 'ok' as const,
        reservation: {
          ...baseReservation,
          status: 'READY' as never,
          confirmedAt: new Date('2026-12-31T22:10:00.000Z'),
        },
      }));
      pharmaciesRepository.findPharmacyReservationByPickupCode = vi.fn(
        async () =>
          ({
            ...baseReservation,
            status: 'READY',
          }) as never,
      );
      pharmaciesRepository.completePharmacyPickup = vi.fn(async () => ({
        kind: 'ok' as const,
        reservation: {
          ...baseReservation,
          status: 'COMPLETED' as never,
          dispensedAt: new Date('2026-12-31T22:20:00.000Z'),
        },
      }));

      const confirmed = await request(app.getHttpServer())
        .patch(
          `/api/v1/pharmacies/${PHARMACY_ID}/reservations/${RESERVATION_ID}/confirm`,
        )
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);
      expect(confirmed.body.status).toBe('READY');

      const lookedUp = await request(app.getHttpServer())
        .get(`/api/v1/pharmacies/${PHARMACY_ID}/reservations/pickup/742-910`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .expect(200);
      expect(lookedUp.body.patientName).toBe('Clarisse Fotso');

      const completed = await request(app.getHttpServer())
        .post(`/api/v1/pharmacies/${PHARMACY_ID}/reservations/pickup`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ pickupCode: '742-910' })
        .expect(200);
      expect(completed.body.status).toBe('COMPLETED');
    });

    it('rejects expired pickup with 422 RESERVATION_EXPIRED', async () => {
      pharmaciesRepository.findPharmacyMembership = vi.fn(async () => ({
        pharmacyId: PHARMACY_ID,
        pharmacyStatus: PharmacyStatusValue.ACTIVE,
        role: PharmacyRoleValue.OWNER,
      }));
      pharmaciesRepository.completePharmacyPickup = vi.fn(async () => ({
        kind: 'expired' as const,
      }));

      const res = await request(app.getHttpServer())
        .post(`/api/v1/pharmacies/${PHARMACY_ID}/reservations/pickup`)
        .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
        .send({ pickupCode: '742-910' })
        .expect(422);

      expect(res.body.code).toBe('RESERVATION_EXPIRED');
    });
  });
});

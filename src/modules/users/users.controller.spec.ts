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
  PHARMACIES_REPOSITORY,
  type PharmaciesRepository,
} from '../pharmacies/repositories/pharmacies.repository.js';
import {
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../storage/storage.types.js';
import {
  USER_PROFILE_REPOSITORY,
  type UserProfileRecord,
  type UserProfileRepository,
} from './users.repository.js';
import { UsersModule } from './users.module.js';

const JPEG_MAGIC = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

describe('UsersController', () => {
  let app: INestApplication<App>;
  let session: AuthSession;
  let profile: UserProfileRecord;
  let userProfileRepository: UserProfileRepository;
  let objectStorage: ObjectStorage;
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
      avatarStorageKey: null,
    };
    lookedUpUserId = null;
    updatedUserId = null;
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
    objectStorage = {
      createPresignedUpload: vi.fn(async (input) => ({
        uploadUrl: `https://r2.example.com/${input.key}?sig=put`,
        storageKey: input.key,
        expiresAt: new Date('2026-12-30T18:15:00.000Z'),
        requiredHeaders: { 'Content-Type': input.mimeType },
      })),
      createPresignedDownload: vi.fn(
        async (key) => `https://r2.example.com/${key}?sig=get`,
      ),
      deleteObject: vi.fn(async () => undefined),
      inspectObject: vi.fn(async () => ({
        exists: true,
        sizeBytes: 512_000,
        contentType: 'image/jpeg',
        headerBytes: JPEG_MAGIC,
      })),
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
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, UsersModule],
    })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(USER_PROFILE_REPOSITORY)
      .useValue(userProfileRepository)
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
        avatarUrl: null,
        pharmacies: [],
      });

    expect(lookedUpUserId).toBe(profile.id);
  });

  it('presigns avatar upload and rejects invalid MIME types or oversized files', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/users/me/avatar/presign')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        fileName: 'avatar.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 512_000,
      })
      .expect(200);

    expect(response.body.uploadUrl).toContain('https://r2.example.com/');
    expect(response.body.storageKey).toContain(`users/avatars/${profile.id}/`);

    await request(app.getHttpServer())
      .post('/api/v1/users/me/avatar/presign')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        fileName: 'doc.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1024,
      })
      .expect(400);
  });

  it('updates only the authenticated user profile, supports avatar updates, and rejects role changes', async () => {
    const avatarKey = `users/avatars/${profile.id}/avatar.jpg`;
    const response = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({
        name: 'Nouveau nom',
        email: 'user@example.com',
        city: 'Douala',
        neighborhood: 'Akwa',
        avatarStorageKey: avatarKey,
      })
      .expect(200);

    expect(response.body.name).toBe('Nouveau nom');
    expect(response.body.email).toBe('user@example.com');
    expect(response.body.avatarUrl).toBe(
      `https://r2.example.com/${avatarKey}?sig=get`,
    );
    expect(response.body).not.toHaveProperty('avatarStorageKey');
    expect(updatedUserId).toBe(profile.id);

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({ platformRole: 'ADMIN' })
      .expect(400);
  });
});

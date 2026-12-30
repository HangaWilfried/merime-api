import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../../app.module.js';
import { PrismaService } from '../../../database/prisma.service.js';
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
  PharmacyRoleValue,
  PharmacyStatusValue,
} from '../dto/pharmacy-response.dto.js';

const databaseDescribe =
  process.env.RUN_DATABASE_TESTS === 'true' ? describe : describe.skip;

const PDF_MAGIC = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
const JPEG_MAGIC = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

databaseDescribe('Pharmacies creation with PostgreSQL', () => {
  let prisma: PrismaService | undefined;
  let app: INestApplication<App> | undefined;
  let userId: string | undefined;
  let createdPharmacyId: string | undefined;
  let cookie: string;

  beforeAll(async () => {
    prisma = new PrismaService();
    const user = await prisma.db.orm.public.User.create({
      name: 'Pharmacy owner integration test',
      phone: `+237${randomInt(100_000_000, 999_999_999)}`,
      passwordHash: 'not-used-by-this-test',
    });
    userId = user.id;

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
      createPresignedDownload: async (key) => `https://s3.example.test/${key}?get=1`,
      inspectObject: async (key) => {
        if (key.endsWith('.jpg')) {
          return {
            exists: true,
            sizeBytes: 1500000,
            contentType: 'image/jpeg',
            headerBytes: JPEG_MAGIC,
          };
        }
        return {
          exists: true,
          sizeBytes: key.includes('autorisation')
            ? 1200000
            : key.includes('attestation')
              ? 840000
              : 950000,
          contentType: 'application/pdf',
          headerBytes: PDF_MAGIC,
        };
      },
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
    if (prisma && createdPharmacyId) {
      await prisma.db.orm.public.AuditLog.where({
        entityId: createdPharmacyId,
      }).deleteAndCount();
      await prisma.db.orm.public.Pharmacy.where({
        id: createdPharmacyId,
      }).deleteAndCount();
    }
    if (prisma && userId) {
      await prisma.db.orm.public.AuthSession.where({ userId }).deleteAndCount();
      await prisma.db.orm.public.User.where({ id: userId }).deleteAndCount();
    }
    if (prisma) {
      await prisma.db.close();
    }
  });

  it('persists pharmacy, owner membership, schedules, documents, and audit log atomically', async () => {
    if (!app || !prisma || !userId) {
      throw new Error("L'application ou le compte de test n'est pas initialisé.");
    }

    const onpcNumber = `ONPC-TEST-${randomInt(100_000, 999_999)}`;
    const payload = {
      name: 'Pharmacie Intégration',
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
          dayOfWeek: DayOfWeekValue.SUNDAY,
          openTime: '20:00',
          closeTime: '08:00',
        },
      ],
      pharmacistName: 'Dr. Jean-Paul Mbarga',
      onpcNumber,
      documents: [
        {
          type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
          fileName: 'autorisation-exercice.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1200000,
          storageKey: `pharmacies/onboarding/${userId}/autorisation-exercice.pdf`,
        },
        {
          type: PharmacyDocumentTypeValue.ONPC_ATTESTATION,
          fileName: 'attestation-onpc.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 840000,
          storageKey: `pharmacies/onboarding/${userId}/attestation-onpc.pdf`,
        },
        {
          type: PharmacyDocumentTypeValue.PROFESSIONAL_INSURANCE,
          fileName: 'assurance-pro.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 1500000,
          storageKey: `pharmacies/onboarding/${userId}/assurance-pro.jpg`,
        },
        {
          type: PharmacyDocumentTypeValue.RCCM_NIU,
          fileName: 'rccm-niu.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 950000,
          storageKey: `pharmacies/onboarding/${userId}/rccm-niu.pdf`,
        },
      ],
    };

    const response = await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .set('Cookie', cookie)
      .send(payload)
      .expect(201);

    createdPharmacyId = response.body.id as string;
    expect(response.body.status).toBe(PharmacyStatusValue.PENDING_VERIFICATION);
    expect(response.body.memberRole).toBe(PharmacyRoleValue.OWNER);
    expect(response.body.schedules).toHaveLength(2);
    expect(response.body.documents).toHaveLength(4);

    const member = await prisma.db.orm.public.PharmacyMember.where({
      pharmacyId: createdPharmacyId,
      userId,
    }).first();
    expect(member?.role).toBe('OWNER');

    const audit = await prisma.db.orm.public.AuditLog.where({
      entityId: createdPharmacyId,
      action: 'PHARMACY_SUBMITTED',
    }).first();
    expect(audit?.actorId).toBe(userId);

    await request(app.getHttpServer())
      .post('/api/v1/pharmacies')
      .set('Cookie', cookie)
      .send(payload)
      .expect(409);
  });
});

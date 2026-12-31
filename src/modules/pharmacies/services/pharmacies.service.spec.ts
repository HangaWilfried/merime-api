import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ObjectStorage } from '../../storage/storage.types.js';
import {
  CreatePharmacyDocumentDto,
  DayOfWeekValue,
  PharmacyDocumentTypeValue,
  ScheduleTypeValue,
  type CreatePharmacyDto,
} from '../dto/create-pharmacy.dto.js';
import {
  PharmacyDocumentStatusValue,
  PharmacyRoleValue,
  PharmacyStatusValue,
} from '../dto/pharmacy-response.dto.js';
import type {
  CreatePharmacyInput,
  PharmaciesRepository,
} from '../repositories/pharmacies.repository.js';
import { PharmaciesService } from './pharmacies.service.js';

const OWNER_USER_ID = '00000000-0000-4000-8000-000000000001';
const PDF_MAGIC = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
const JPEG_MAGIC = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

function buildValidPayload(userId = OWNER_USER_ID): CreatePharmacyDto {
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
        fileName: '../autorisation exercice.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 1200000,
        storageKey: `pharmacies/onboarding/${userId}/auth.pdf`,
      },
      {
        type: PharmacyDocumentTypeValue.ONPC_ATTESTATION,
        fileName: 'attestation-onpc.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 840000,
        storageKey: `pharmacies/onboarding/${userId}/onpc.pdf`,
      },
      {
        type: PharmacyDocumentTypeValue.PROFESSIONAL_INSURANCE,
        fileName: 'assurance-pro.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1500000,
        storageKey: `pharmacies/onboarding/${userId}/insurance.jpg`,
      },
    ],
  };
}

describe('PharmaciesService', () => {
  let capturedInput: CreatePharmacyInput | null;
  let repository: PharmaciesRepository;
  let objectStorage: ObjectStorage;
  let service: PharmaciesService;

  beforeEach(() => {
    capturedInput = null;
    repository = {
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
      createPharmacy: vi.fn(async (input) => {
        capturedInput = input;
        return {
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
          schedules: input.schedules.map((s, idx) => ({
            id: `00000000-0000-4000-8000-00000000010${idx}`,
            ...s,
          })),
          documents: input.documents.map((d, idx) => ({
            id: `00000000-0000-4000-8000-00000000020${idx}`,
            type: d.type,
            fileName: d.fileName,
            mimeType: d.mimeType,
            sizeBytes: d.sizeBytes,
            status: PharmacyDocumentStatusValue.PENDING,
          })),
        };
      }),
    };

    objectStorage = {
      createPresignedUpload: vi.fn(async (input) => ({
        uploadUrl: `https://s3.example.com/${input.key}?signature=abc`,
        storageKey: input.key,
        expiresAt: new Date('2026-12-30T18:15:00.000Z'),
        requiredHeaders: { 'Content-Type': input.mimeType },
      })),
      createPresignedDownload: vi.fn(async (key) => `https://s3.example.com/${key}?get=1`),
      deleteObject: vi.fn(async () => undefined),
      inspectObject: vi.fn(async (key) => {
        if (key.endsWith('auth.pdf')) {
          return {
            exists: true,
            sizeBytes: 1200000,
            contentType: 'application/pdf',
            headerBytes: PDF_MAGIC,
          };
        }
        if (key.endsWith('onpc.pdf')) {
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

    service = new PharmaciesService(repository, objectStorage);
  });

  it('generates a user-scoped presigned upload URL with normalized filename', async () => {
    const result = await service.presignDocumentUpload(OWNER_USER_ID, {
      type: PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
      fileName: '../autorisation exercice.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1200000,
    });

    expect(result.storageKey).toMatch(
      new RegExp(
        `^pharmacies/onboarding/${OWNER_USER_ID}/[0-9a-f-]+-autorisation_exercice\\.pdf$`,
      ),
    );
    expect(result.uploadUrl).toContain('https://s3.example.com/');
    expect(result.requiredHeaders).toEqual({
      'Content-Type': 'application/pdf',
    });
  });

  it('creates a pharmacy with normalized filenames and verified S3 documents', async () => {
    await service.createPharmacy(
      OWNER_USER_ID,
      buildValidPayload(),
    );

    expect(capturedInput?.documents[0]?.fileName).toBe('autorisation_exercice.pdf');
    expect(capturedInput?.ownerUserId).toBe(OWNER_USER_ID);
  });

  it('rejects incomplete coordinates', async () => {
    const payload = buildValidPayload();
    delete payload.longitude;

    await expect(
      service.createPharmacy(OWNER_USER_ID, payload),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects submissions without at least one regular schedule', async () => {
    const payload = buildValidPayload();
    payload.schedules = [
      {
        type: ScheduleTypeValue.GUARD,
        dayOfWeek: DayOfWeekValue.SUNDAY,
        openTime: '20:00',
        closeTime: '08:00',
      },
    ];

    await expect(
      service.createPharmacy(OWNER_USER_ID, payload),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('rejects schedule slots where openTime equals closeTime', async () => {
    const payload = buildValidPayload();
    payload.schedules[0] = {
      type: ScheduleTypeValue.REGULAR,
      dayOfWeek: DayOfWeekValue.MONDAY,
      openTime: '08:00',
      closeTime: '08:00',
    };

    await expect(
      service.createPharmacy(OWNER_USER_ID, payload),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects missing mandatory documents', async () => {
    const payload = buildValidPayload();
    payload.documents = payload.documents.slice(0, 2);

    await expect(
      service.createPharmacy(OWNER_USER_ID, payload),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('rejects duplicate document types', async () => {
    const payload = buildValidPayload();
    payload.documents[1] = Object.assign(
      new CreatePharmacyDocumentDto(),
      payload.documents[0],
    );

    await expect(
      service.createPharmacy(OWNER_USER_ID, payload),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects storage keys belonging to another user', async () => {
    const payload = buildValidPayload('00000000-0000-4000-8000-999999999999');

    await expect(
      service.createPharmacy(OWNER_USER_ID, payload),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects missing S3 objects', async () => {
    objectStorage.inspectObject = vi.fn(async () => ({
      exists: false,
      sizeBytes: null,
      contentType: null,
      headerBytes: null,
    }));

    await expect(
      service.createPharmacy(OWNER_USER_ID, buildValidPayload()),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('rejects deceptive files whose magic bytes do not match declared MIME type', async () => {
    objectStorage.inspectObject = vi.fn(async () => ({
      exists: true,
      sizeBytes: 1200000,
      contentType: 'application/pdf',
      headerBytes: new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), // MZ executable header
    }));

    await expect(
      service.createPharmacy(OWNER_USER_ID, buildValidPayload()),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('maps duplicate ONPC number to ConflictException', async () => {
    repository.createPharmacy = vi.fn(async () => {
      throw {
        kind: 'sql_query',
        sqlState: '23505',
        constraint: 'pharmacies_onpcNumber_key',
      };
    });

    await expect(
      service.createPharmacy(OWNER_USER_ID, buildValidPayload()),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

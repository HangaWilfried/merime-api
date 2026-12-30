import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import {
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../../storage/storage.types.js';
import {
  CreatePharmacyDto,
  MAX_DOCUMENT_SIZE_BYTES,
  PharmacyDocumentTypeValue,
  ScheduleTypeValue,
} from '../dto/create-pharmacy.dto.js';
import type { PharmacyResponseDto } from '../dto/pharmacy-response.dto.js';
import type {
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
} from '../dto/presign-pharmacy-document.dto.js';
import { toPharmacyResponseDto } from '../mappers/pharmacy.mapper.js';
import {
  PHARMACIES_REPOSITORY,
  type PharmaciesRepository,
} from '../repositories/pharmacies.repository.js';

const REQUIRED_DOCUMENT_TYPES: readonly PharmacyDocumentTypeValue[] = [
  PharmacyDocumentTypeValue.EXERCISE_AUTHORIZATION,
  PharmacyDocumentTypeValue.ONPC_ATTESTATION,
  PharmacyDocumentTypeValue.PROFESSIONAL_INSURANCE,
];

function isOnpcUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'kind' in error &&
    error.kind === 'sql_query' &&
    'sqlState' in error &&
    error.sqlState === '23505' &&
    'constraint' in error &&
    error.constraint === 'pharmacies_onpcNumber_key'
  );
}

function normalizeFileName(rawFileName: string): string {
  const base = basename(rawFileName.trim()).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.length > 0 ? base : 'document';
}

function matchesMagicBytes(
  mimeType: string,
  bytes: Uint8Array | null,
): boolean {
  if (!bytes || bytes.length < 4) {
    return false;
  }

  switch (mimeType) {
    case 'application/pdf':
      return (
        bytes.length >= 5 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d
      );
    case 'image/jpeg':
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case 'image/png':
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case 'image/webp':
      return (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    default:
      return false;
  }
}

@Injectable()
export class PharmaciesService {
  constructor(
    @Inject(PHARMACIES_REPOSITORY)
    private readonly pharmaciesRepository: PharmaciesRepository,
    @Inject(OBJECT_STORAGE)
    private readonly objectStorage: ObjectStorage,
  ) {}

  async presignDocumentUpload(
    ownerUserId: string,
    payload: PresignPharmacyDocumentDto,
  ): Promise<PresignedPharmacyDocumentDto> {
    const safeFileName = normalizeFileName(payload.fileName);
    const storageKey = `pharmacies/onboarding/${ownerUserId}/${randomUUID()}-${safeFileName}`;

    const presigned = await this.objectStorage.createPresignedUpload({
      key: storageKey,
      mimeType: payload.mimeType,
      sizeBytes: payload.sizeBytes,
    });

    return {
      uploadUrl: presigned.uploadUrl,
      storageKey: presigned.storageKey,
      expiresAt: presigned.expiresAt.toISOString(),
      requiredHeaders: presigned.requiredHeaders,
    };
  }

  async createPharmacy(
    ownerUserId: string,
    payload: CreatePharmacyDto,
  ): Promise<PharmacyResponseDto> {
    this.validateCoordinates(payload.latitude, payload.longitude);
    this.validateSchedules(payload.schedules);
    this.validateDocuments(payload.documents);
    await this.verifyUploadedDocuments(ownerUserId, payload.documents);

    try {
      const created = await this.pharmaciesRepository.createPharmacy({
        ownerUserId,
        name: payload.name,
        city: payload.city,
        neighborhood: payload.neighborhood,
        counterPhone: payload.counterPhone,
        landmark: payload.landmark,
        latitude: payload.latitude ?? null,
        longitude: payload.longitude ?? null,
        pharmacistName: payload.pharmacistName,
        onpcNumber: payload.onpcNumber,
        schedules: payload.schedules.map((schedule) => ({
          type: schedule.type,
          dayOfWeek: schedule.dayOfWeek,
          openTime: schedule.openTime,
          closeTime: schedule.closeTime,
        })),
        documents: payload.documents.map((doc) => ({
          type: doc.type,
          fileName: normalizeFileName(doc.fileName),
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
          storageKey: doc.storageKey,
        })),
      });

      return toPharmacyResponseDto(created);
    } catch (error) {
      if (isOnpcUniqueViolation(error)) {
        throw new ConflictException({
          code: 'PHARMACY_ONPC_NUMBER_EXISTS',
          message: 'Une pharmacie avec ce numéro ONPC est déjà enregistrée.',
          details: {},
        });
      }

      throw error;
    }
  }

  private validateCoordinates(latitude?: number, longitude?: number): void {
    const hasLatitude = latitude !== undefined;
    const hasLongitude = longitude !== undefined;
    if (hasLatitude !== hasLongitude) {
      throw new BadRequestException({
        code: 'PHARMACY_INCOMPLETE_COORDINATES',
        message:
          'La latitude et la longitude doivent être fournies ensemble.',
        details: {},
      });
    }
  }

  private validateSchedules(
    schedules: CreatePharmacyDto['schedules'],
  ): void {
    const hasRegularSchedule = schedules.some(
      (schedule) => schedule.type === ScheduleTypeValue.REGULAR,
    );
    if (!hasRegularSchedule) {
      throw new UnprocessableEntityException({
        code: 'PHARMACY_REGULAR_SCHEDULE_REQUIRED',
        message: "Au moins un horaire d'ouverture régulier est requis.",
        details: {},
      });
    }

    for (const schedule of schedules) {
      if (schedule.openTime === schedule.closeTime) {
        throw new BadRequestException({
          code: 'PHARMACY_INVALID_SCHEDULE_SLOT',
          message:
            "L'heure d'ouverture et de fermeture d'un créneau ne peuvent pas être identiques.",
          details: {
            dayOfWeek: schedule.dayOfWeek,
            type: schedule.type,
          },
        });
      }
    }
  }

  private validateDocuments(
    documents: CreatePharmacyDto['documents'],
  ): void {
    const seenTypes = new Set<PharmacyDocumentTypeValue>();
    for (const document of documents) {
      if (seenTypes.has(document.type)) {
        throw new BadRequestException({
          code: 'PHARMACY_DUPLICATE_DOCUMENT_TYPE',
          message: 'Chaque type de pièce justificative ne peut être fourni qu’une seule fois.',
          details: { type: document.type },
        });
      }
      seenTypes.add(document.type);
    }

    const missingTypes = REQUIRED_DOCUMENT_TYPES.filter(
      (requiredType) => !seenTypes.has(requiredType),
    );
    if (missingTypes.length > 0) {
      throw new UnprocessableEntityException({
        code: 'PHARMACY_REQUIRED_DOCUMENTS_MISSING',
        message: 'Toutes les pièces justificatives obligatoires doivent être fournies.',
        details: { missingTypes },
      });
    }
  }

  private async verifyUploadedDocuments(
    ownerUserId: string,
    documents: CreatePharmacyDto['documents'],
  ): Promise<void> {
    const expectedPrefix = `pharmacies/onboarding/${ownerUserId}/`;

    for (const document of documents) {
      if (
        !document.storageKey.startsWith(expectedPrefix) ||
        document.storageKey.includes('..')
      ) {
        throw new ForbiddenException({
          code: 'PHARMACY_DOCUMENT_FORBIDDEN_KEY',
          message: "La clé de stockage du document n'appartient pas à cette session utilisateur.",
          details: { type: document.type },
        });
      }

      const inspected = await this.objectStorage.inspectObject(
        document.storageKey,
      );
      if (!inspected.exists) {
        throw new UnprocessableEntityException({
          code: 'PHARMACY_DOCUMENT_NOT_FOUND',
          message: 'Une pièce justificative est absente du stockage objet.',
          details: { type: document.type },
        });
      }

      if (
        inspected.sizeBytes === null ||
        inspected.sizeBytes < 1 ||
        inspected.sizeBytes > MAX_DOCUMENT_SIZE_BYTES ||
        inspected.sizeBytes !== document.sizeBytes
      ) {
        throw new UnprocessableEntityException({
          code: 'PHARMACY_DOCUMENT_INVALID_SIZE',
          message: 'La taille réelle du document ne correspond pas au fichier déclaré.',
          details: { type: document.type },
        });
      }

      if (
        inspected.contentType !== null &&
        inspected.contentType.toLowerCase() !== document.mimeType
      ) {
        throw new UnprocessableEntityException({
          code: 'PHARMACY_DOCUMENT_INVALID_MIME',
          message: 'Le type MIME du document ne correspond pas au fichier déclaré.',
          details: { type: document.type },
        });
      }

      if (!matchesMagicBytes(document.mimeType, inspected.headerBytes)) {
        throw new UnprocessableEntityException({
          code: 'PHARMACY_DOCUMENT_CONTENT_MISMATCH',
          message: 'Le contenu binaire du document ne correspond pas au format déclaré.',
          details: { type: document.type },
        });
      }
    }
  }
}

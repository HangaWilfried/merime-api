import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  matchesMagicBytes,
  normalizeFileName,
} from '../../storage/file-validation.js';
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
import type {
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
} from '../dto/presign-pharmacy-document.dto.js';
import {
  PHARMACIES_REPOSITORY,
  type AdminPharmacyStats,
  type PendingPharmacySummary,
  type PharmaciesRepository,
  type UserPharmacySummary,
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

  async listUserPharmacies(userId: string): Promise<UserPharmacySummary[]> {
    return this.pharmaciesRepository.findPharmaciesByUserId(userId);
  }

  async getAdminPharmacyStats(): Promise<AdminPharmacyStats> {
    return this.pharmaciesRepository.findAdminPharmacyStats();
  }

  async listPendingPharmacies(): Promise<PendingPharmacySummary[]> {
    return this.pharmaciesRepository.findPendingPharmacies();
  }

  async deleteOnboardingDocument(
    ownerUserId: string,
    storageKey: string,
  ): Promise<void> {
    const expectedPrefix = `pharmacies/onboarding/${ownerUserId}/`;
    if (!storageKey.startsWith(expectedPrefix) || storageKey.includes('..')) {
      throw new ForbiddenException({
        code: 'PHARMACY_DOCUMENT_FORBIDDEN_KEY',
        message:
          "La clé de stockage du document n'appartient pas à cette session utilisateur.",
        details: {},
      });
    }

    await this.objectStorage.deleteObject(storageKey);
  }

  async createPharmacy(
    ownerUserId: string,
    payload: CreatePharmacyDto,
  ): Promise<void> {
    this.validateCoordinates(payload.latitude, payload.longitude);
    this.validateSchedules(payload.schedules);
    this.validateDocuments(payload.documents);
    await this.verifyUploadedDocuments(ownerUserId, payload.documents);

    try {
      await this.pharmaciesRepository.createPharmacy({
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

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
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
  CreatePharmacyDocumentDto,
  CreatePharmacyDto,
  DayOfWeekValue,
  MAX_DOCUMENT_SIZE_BYTES,
  PharmacyDocumentTypeValue,
  ScheduleTypeValue,
} from '../dto/create-pharmacy.dto.js';
import type { PharmacyDossierViewDto } from '../dto/pharmacy-dossier-view.dto.js';
import {
  InventoryStockStatusValue,
  type AddPharmacyInventoryItemDto,
  type AdjustPharmacyStockDto,
  type CatalogSearchResponseDto,
  type PharmacyInventoryItemDto,
  type PharmacyInventoryListResponseDto,
  type UpdatePharmacyInventoryItemDto,
} from '../dto/pharmacy-inventory.dto.js';
import type {
  CompletePickupDto,
  CreateCounterReservationDto,
  PharmacyReservationItemDto,
  PharmacyReservationListResponseDto,
  ReservationStatusValue,
} from '../dto/pharmacy-reservation.dto.js';
import type {
  PharmacySchedulesResponseDto,
  UpdatePharmacySchedulesDto,
} from '../dto/pharmacy-schedules.dto.js';
import type {
  AddPharmacyMemberDto,
  PharmacyTeamResponseDto,
  UpdatePharmacyMemberRoleDto,
} from '../dto/pharmacy-team.dto.js';
import type { PharmacyWorkspaceDto } from '../dto/pharmacy-workspace.dto.js';
import type {
  PharmacyDocumentStatusValue,
  PharmacyStatusValue,
} from '../dto/pharmacy-response.dto.js';
import type {
  PresignedPharmacyDocumentDto,
  PresignPharmacyDocumentDto,
} from '../dto/presign-pharmacy-document.dto.js';
import {
  PHARMACIES_REPOSITORY,
  type AdminPharmaciesFilter,
  type AdminPharmaciesResult,
  type AdminPharmacyDetailRecord,
  type AdminPharmacyStats,
  type PendingPharmacySummary,
  type PharmaciesRepository,
  type PharmacyInventoryRecord,
  type PharmacyReservationRecord,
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
  private readonly logger = new Logger(PharmaciesService.name);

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

  async listAdminPharmacies(
    filter: AdminPharmaciesFilter,
  ): Promise<AdminPharmaciesResult> {
    return this.pharmaciesRepository.findAdminPharmacies(filter);
  }

  async getAdminPharmacyDetail(
    pharmacyId: string,
  ): Promise<AdminPharmacyDetailRecord> {
    const detail =
      await this.pharmaciesRepository.findAdminPharmacyDetailById(pharmacyId);
    if (!detail) {
      throw new NotFoundException({
        code: 'PHARMACY_NOT_FOUND',
        message: 'Pharmacie introuvable.',
        details: {},
      });
    }
    return detail;
  }

  async suspendAdminPharmacy(
    pharmacyId: string,
    adminUserId: string,
    input: { reasonCode: string; customReason?: string },
  ): Promise<{ id: string; status: PharmacyStatusValue }> {
    const trimmedCustom = input.customReason?.trim() ?? '';
    if (input.reasonCode === 'OTHER' && trimmedCustom.length === 0) {
      throw new BadRequestException({
        code: 'PHARMACY_SUSPENSION_REASON_REQUIRED',
        message: 'Un motif détaillé est requis lorsque le code est OTHER.',
        details: {},
      });
    }

    const result =
      await this.pharmaciesRepository.updateAdminPharmacySuspension({
        pharmacyId,
        adminUserId,
        nextStatus: 'SUSPENDED',
        auditAction: 'PHARMACY_SUSPENDED',
        auditMetadata: {
          reasonCode: input.reasonCode,
          customReason: trimmedCustom.length > 0 ? trimmedCustom : null,
        },
      });
    return this.unwrapStatusResult(result);
  }

  async reactivateAdminPharmacy(
    pharmacyId: string,
    adminUserId: string,
  ): Promise<{ id: string; status: PharmacyStatusValue }> {
    const result =
      await this.pharmaciesRepository.updateAdminPharmacySuspension({
        pharmacyId,
        adminUserId,
        nextStatus: 'ACTIVE',
        auditAction: 'PHARMACY_REACTIVATED',
      });
    return this.unwrapStatusResult(result);
  }

  private unwrapStatusResult(
    result:
      | { kind: 'ok'; id: string; status: PharmacyStatusValue }
      | { kind: 'not-found' }
      | { kind: 'invalid-status' },
  ): { id: string; status: PharmacyStatusValue } {
    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'PHARMACY_NOT_FOUND',
        message: 'Pharmacie introuvable.',
        details: {},
      });
    }
    if (result.kind === 'invalid-status') {
      throw new ConflictException({
        code: 'PHARMACY_INVALID_STATUS_TRANSITION',
        message: 'Cette pharmacie ne peut pas changer vers ce statut.',
        details: {},
      });
    }
    return {
      id: result.id,
      status: result.status,
    };
  }

  async getPharmacyDossier(pharmacyId: string): Promise<{
    id: string;
    name: string;
    city: string;
    neighborhood: string;
    counterPhone: string;
    landmark: string;
    latitude: number | null;
    longitude: number | null;
    pharmacistName: string;
    onpcNumber: string;
    status: PharmacyStatusValue;
    createdAt: Date;
    documents: Array<{
      id: string;
      type: PharmacyDocumentTypeValue;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      status: PharmacyDocumentStatusValue;
      viewUrl: string;
    }>;
  }> {
    const dossier =
      await this.pharmaciesRepository.findPharmacyDossierById(pharmacyId);
    if (!dossier) {
      throw new NotFoundException({
        code: 'PHARMACY_NOT_FOUND',
        message: 'Dossier de pharmacie introuvable.',
        details: {},
      });
    }

    const documents = await Promise.all(
      dossier.documents.map(async (doc) => ({
        id: doc.id,
        type: doc.type,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        status: doc.status,
        viewUrl: await this.objectStorage.createPresignedDownload(
          doc.storageKey,
          900,
        ),
      })),
    );

    return {
      ...dossier,
      documents,
    };
  }

  async approvePharmacy(
    pharmacyId: string,
    adminUserId: string,
  ): Promise<{ id: string; status: PharmacyStatusValue }> {
    return this.applyVerificationUpdate({
      pharmacyId,
      adminUserId,
      nextStatus: 'ACTIVE' as PharmacyStatusValue,
      auditAction: 'PHARMACY_APPROVED',
    });
  }

  async requestPharmacyPhoto(
    pharmacyId: string,
    adminUserId: string,
    input: { documentType?: PharmacyDocumentTypeValue; message: string },
  ): Promise<{ id: string; status: PharmacyStatusValue }> {
    return this.applyVerificationUpdate({
      pharmacyId,
      adminUserId,
      nextStatus: 'ACTION_REQUIRED' as PharmacyStatusValue,
      auditAction: 'PHARMACY_ACTION_REQUIRED',
      auditMetadata: {
        documentType: input.documentType ?? null,
        message: input.message.trim(),
      },
    });
  }

  async rejectPharmacy(
    pharmacyId: string,
    adminUserId: string,
    input: { reasonCode: string; customReason?: string },
  ): Promise<{ id: string; status: PharmacyStatusValue }> {
    const trimmedCustom = input.customReason?.trim() ?? '';
    if (input.reasonCode === 'OTHER' && trimmedCustom.length === 0) {
      throw new BadRequestException({
        code: 'PHARMACY_REJECTION_REASON_REQUIRED',
        message: 'Un motif détaillé est requis lorsque le code est OTHER.',
        details: {},
      });
    }

    return this.applyVerificationUpdate({
      pharmacyId,
      adminUserId,
      nextStatus: 'REJECTED' as PharmacyStatusValue,
      auditAction: 'PHARMACY_REJECTED',
      auditMetadata: {
        reasonCode: input.reasonCode,
        customReason: trimmedCustom.length > 0 ? trimmedCustom : null,
      },
    });
  }

  private async applyVerificationUpdate(input: {
    pharmacyId: string;
    adminUserId: string;
    nextStatus: PharmacyStatusValue;
    auditAction: string;
    auditMetadata?: Record<string, string | null>;
  }): Promise<{ id: string; status: PharmacyStatusValue }> {
    const result =
      await this.pharmaciesRepository.updatePharmacyVerificationStatus(input);
    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'PHARMACY_NOT_FOUND',
        message: 'Dossier de pharmacie introuvable.',
        details: {},
      });
    }
    if (result.kind === 'invalid-status') {
      throw new ConflictException({
        code: 'PHARMACY_INVALID_STATUS_TRANSITION',
        message: 'Ce dossier ne peut plus être modifié depuis son statut actuel.',
        details: {},
      });
    }
    return {
      id: result.id,
      status: result.status,
    };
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

  async getPharmacyWorkspace(
    pharmacyId: string,
    userId: string,
    now: Date = new Date(),
  ): Promise<PharmacyWorkspaceDto> {
    const workspace = await this.pharmaciesRepository.findPharmacyWorkspaceById(
      pharmacyId,
      userId,
    );

    if (!workspace) {
      throw new ForbiddenException({
        code: 'PHARMACY_ACCESS_DENIED',
        message: 'Accès refusé à cette officine.',
        details: {},
      });
    }

    const { isOpenNow, todayScheduleLabel } = computeTodayScheduleStatus(
      workspace.schedules,
      now,
    );

    return {
      pharmacy: workspace.pharmacy,
      isOpenNow,
      todayScheduleLabel,
      kpis: {
        pendingConfirmationsCount: workspace.pendingConfirmationsCount ?? 0,
        readyPickupsCount: workspace.readyPickupsCount ?? 0,
      },
      modules: {
        productsCount: workspace.productsCount,
        lowStockAlertsCount: workspace.lowStockAlertsCount,
        membersCount: workspace.membersCount,
      },
      pendingReservations: (workspace.pendingReservations ?? []).map((item) => ({
        id: item.id,
        medicineLabel: item.medicineLabel,
        patientName: item.patientName,
        quantity: item.quantity,
        totalPriceFcfa: item.totalPriceFcfa,
        status: item.status,
        pickupCode: item.pickupCode,
        expiresAt: item.expiresAt.toISOString(),
      })),
    };
  }

  async getPharmacyDossierView(
    pharmacyId: string,
  ): Promise<PharmacyDossierViewDto> {
    const dossier =
      await this.pharmaciesRepository.findPharmacyDossierViewById(pharmacyId);

    if (!dossier) {
      throw new NotFoundException({
        code: 'PHARMACY_NOT_FOUND',
        message: 'Pharmacie introuvable.',
        details: {},
      });
    }

    return {
      ...dossier,
      createdAt: dossier.createdAt.toISOString(),
      verifiedAt: dossier.verifiedAt ? dossier.verifiedAt.toISOString() : null,
    };
  }

  async updatePharmacyDocument(
    pharmacyId: string,
    userId: string,
    payload: CreatePharmacyDocumentDto,
  ): Promise<PharmacyDossierViewDto> {
    await this.verifyUploadedDocuments(userId, [payload]);

    const updated = await this.pharmaciesRepository.upsertPharmacyDocument({
      pharmacyId,
      actorUserId: userId,
      document: {
        type: payload.type,
        fileName: payload.fileName,
        mimeType: payload.mimeType,
        sizeBytes: payload.sizeBytes,
        storageKey: payload.storageKey,
      },
    });

    if (!updated) {
      throw new NotFoundException({
        code: 'PHARMACY_NOT_FOUND',
        message: 'Pharmacie introuvable.',
        details: {},
      });
    }

    if (updated.previousStorageKey) {
      const obsoleteKey = updated.previousStorageKey;
      setTimeout(() => {
        void this.objectStorage.deleteObject(obsoleteKey).catch((error) => {
          this.logger.warn(
            `Échec de suppression en arrière-plan du document S3 ${obsoleteKey}: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        });
      }, 0);
    }

    return {
      ...updated.dossier,
      createdAt: updated.dossier.createdAt.toISOString(),
      verifiedAt: updated.dossier.verifiedAt
        ? updated.dossier.verifiedAt.toISOString()
        : null,
    };
  }

  async reviewPharmacyDocument(input: {
    pharmacyId: string;
    documentId: string;
    adminUserId: string;
    status: 'APPROVED' | 'REJECTED';
    reason?: string;
  }): Promise<{ id: string; status: PharmacyDocumentStatusValue }> {
    const result = await this.pharmaciesRepository.reviewPharmacyDocument(input);
    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'PHARMACY_DOCUMENT_NOT_FOUND',
        message: 'Document introuvable pour cette officine.',
        details: {},
      });
    }
    return { id: result.id, status: result.status };
  }

  async getPharmacySchedules(
    pharmacyId: string,
  ): Promise<PharmacySchedulesResponseDto> {
    const schedules =
      await this.pharmaciesRepository.findPharmacySchedules(pharmacyId);
    return {
      pharmacyId,
      schedules,
    };
  }

  async updatePharmacySchedules(
    pharmacyId: string,
    userId: string,
    payload: UpdatePharmacySchedulesDto,
  ): Promise<PharmacySchedulesResponseDto> {
    const hasRegular = payload.schedules.some(
      (s) => s.type === ScheduleTypeValue.REGULAR,
    );
    if (!hasRegular) {
      throw new BadRequestException({
        code: 'PHARMACY_REGULAR_SCHEDULE_REQUIRED',
        message: 'Au moins un créneau horaire régulier est requis.',
        details: {},
      });
    }

    const slotCounts = new Map<string, number>();
    for (const slot of payload.schedules) {
      if (slot.openTime === slot.closeTime) {
        throw new BadRequestException({
          code: 'PHARMACY_INVALID_SCHEDULE_SLOT',
          message:
            "L'heure d'ouverture et de fermeture d'un créneau doivent être différentes.",
          details: {},
        });
      }
      const key = `${slot.type}:${slot.dayOfWeek}`;
      const nextCount = (slotCounts.get(key) ?? 0) + 1;
      if (nextCount > 3) {
        throw new BadRequestException({
          code: 'PHARMACY_TOO_MANY_SLOTS',
          message: 'Maximum 3 créneaux autorisés par jour.',
          details: { dayOfWeek: slot.dayOfWeek, type: slot.type },
        });
      }
      slotCounts.set(key, nextCount);
    }

    const schedules = await this.pharmaciesRepository.replacePharmacySchedules({
      pharmacyId,
      actorUserId: userId,
      schedules: payload.schedules,
    });

    return {
      pharmacyId,
      schedules,
    };
  }

  async getPharmacyTeam(
    pharmacyId: string,
    currentUserId: string,
  ): Promise<PharmacyTeamResponseDto> {
    const team = await this.pharmaciesRepository.findPharmacyTeam(
      pharmacyId,
      currentUserId,
    );
    if (!team) {
      throw new ForbiddenException({
        code: 'PHARMACY_ACCESS_DENIED',
        message: 'Accès refusé à cette officine.',
        details: {},
      });
    }

    return {
      pharmacyId,
      pharmacyName: team.pharmacyName,
      currentUserRole: team.currentUserRole,
      members: team.members.map((m) => ({
        ...m,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  async addPharmacyMember(
    pharmacyId: string,
    actorUserId: string,
    payload: AddPharmacyMemberDto,
  ): Promise<PharmacyTeamResponseDto> {
    const result = await this.pharmaciesRepository.addPharmacyMember({
      pharmacyId,
      actorUserId,
      phone: payload.phone,
      role: payload.role,
    });

    if (result.kind === 'user-not-found') {
      throw new NotFoundException({
        code: 'TEAM_USER_NOT_FOUND',
        message: 'Aucun compte Merime trouvé avec ce numéro de téléphone.',
        details: {},
      });
    }

    if (result.kind === 'already-member') {
      throw new ConflictException({
        code: 'TEAM_MEMBER_ALREADY_EXISTS',
        message: "Cet utilisateur fait déjà partie de l'équipe.",
        details: {},
      });
    }

    return this.getPharmacyTeam(pharmacyId, actorUserId);
  }

  async updatePharmacyMemberRole(
    pharmacyId: string,
    memberId: string,
    actorUserId: string,
    payload: UpdatePharmacyMemberRoleDto,
  ): Promise<PharmacyTeamResponseDto> {
    const result = await this.pharmaciesRepository.updatePharmacyMemberRole({
      pharmacyId,
      memberId,
      actorUserId,
      role: payload.role,
    });

    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'TEAM_MEMBER_NOT_FOUND',
        message: 'Membre introuvable dans cette officine.',
        details: {},
      });
    }

    if (result.kind === 'owner-protected') {
      throw new ForbiddenException({
        code: 'TEAM_OWNER_PROTECTED',
        message: 'Impossible de modifier le rôle du propriétaire ou de votre propre compte.',
        details: {},
      });
    }

    return this.getPharmacyTeam(pharmacyId, actorUserId);
  }

  async removePharmacyMember(
    pharmacyId: string,
    memberId: string,
    actorUserId: string,
  ): Promise<PharmacyTeamResponseDto> {
    const result = await this.pharmaciesRepository.removePharmacyMember({
      pharmacyId,
      memberId,
      actorUserId,
    });

    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'TEAM_MEMBER_NOT_FOUND',
        message: 'Membre introuvable dans cette officine.',
        details: {},
      });
    }

    if (result.kind === 'owner-protected') {
      throw new ForbiddenException({
        code: 'TEAM_OWNER_PROTECTED',
        message: 'Impossible de retirer le propriétaire ou votre propre compte.',
        details: {},
      });
    }

    return this.getPharmacyTeam(pharmacyId, actorUserId);
  }

  async listPharmacyInventory(
    pharmacyId: string,
    query?: string,
    statusFilter?: string,
  ): Promise<PharmacyInventoryListResponseDto> {
    const records =
      await this.pharmaciesRepository.findPharmacyInventory(pharmacyId);
    const mapped = records.map(mapInventoryRecordToDto);

    const lowStockCount = mapped.filter(
      (i) => i.stockStatus === InventoryStockStatusValue.LOW,
    ).length;
    const outOfStockCount = mapped.filter(
      (i) => i.stockStatus === InventoryStockStatusValue.OUT,
    ).length;

    const needle = query?.trim().toLowerCase() ?? '';
    const normalizedFilter = statusFilter?.trim().toLowerCase() ?? 'all';

    const items = mapped.filter((item) => {
      if (needle) {
        const hay = `${item.brandName} ${item.dci} ${item.internalRef ?? ''}`.toLowerCase();
        if (!hay.includes(needle)) {
          return false;
        }
      }
      if (normalizedFilter === 'available') {
        return item.quantityAvailable > 0;
      }
      if (normalizedFilter === 'low') {
        return item.stockStatus === InventoryStockStatusValue.LOW;
      }
      if (normalizedFilter === 'out') {
        return item.stockStatus === InventoryStockStatusValue.OUT;
      }
      return true;
    });

    return {
      pharmacyId,
      total: mapped.length,
      lowStockCount,
      outOfStockCount,
      items,
    };
  }

  async getPharmacyInventoryItem(
    pharmacyId: string,
    itemId: string,
  ): Promise<PharmacyInventoryItemDto> {
    const record =
      await this.pharmaciesRepository.findPharmacyInventoryItemById(
        pharmacyId,
        itemId,
      );
    if (!record) {
      throw new NotFoundException({
        code: 'INVENTORY_ITEM_NOT_FOUND',
        message: "Produit introuvable dans l'inventaire de cette officine.",
        details: {},
      });
    }
    return mapInventoryRecordToDto(record);
  }

  async searchCentralCatalogForPharmacy(
    pharmacyId: string,
    query: string,
  ): Promise<CatalogSearchResponseDto> {
    const items =
      await this.pharmaciesRepository.searchCentralCatalogForPharmacy(
        pharmacyId,
        query,
      );
    return { items };
  }

  async addPharmacyInventoryItem(
    pharmacyId: string,
    actorUserId: string,
    payload: AddPharmacyInventoryItemDto,
  ): Promise<PharmacyInventoryItemDto> {
    const result = await this.pharmaciesRepository.addPharmacyInventoryItem({
      pharmacyId,
      actorUserId,
      medicineId: payload.medicineId,
      priceFcfa: payload.priceFcfa,
      quantityOnHand: payload.quantityOnHand,
      lowStockThreshold: payload.lowStockThreshold ?? 5,
      internalRef: payload.internalRef ?? null,
    });

    if (result.kind === 'medicine-not-found') {
      throw new NotFoundException({
        code: 'CATALOG_MEDICINE_NOT_FOUND',
        message: 'Médicament introuvable dans le catalogue central.',
        details: {},
      });
    }

    if (result.kind === 'already-exists') {
      throw new ConflictException({
        code: 'INVENTORY_ITEM_ALREADY_EXISTS',
        message: "Ce médicament figure déjà dans l'inventaire de l'officine.",
        details: {},
      });
    }

    return mapInventoryRecordToDto(result.item);
  }

  async updatePharmacyInventoryItem(
    pharmacyId: string,
    itemId: string,
    actorUserId: string,
    payload: UpdatePharmacyInventoryItemDto,
  ): Promise<PharmacyInventoryItemDto> {
    const result = await this.pharmaciesRepository.updatePharmacyInventoryItem({
      pharmacyId,
      itemId,
      actorUserId,
      priceFcfa: payload.priceFcfa,
      quantityOnHand: payload.quantityOnHand,
      lowStockThreshold: payload.lowStockThreshold,
      internalRef: payload.internalRef,
    });

    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'INVENTORY_ITEM_NOT_FOUND',
        message: "Produit introuvable dans l'inventaire de cette officine.",
        details: {},
      });
    }

    if (result.kind === 'below-reserved') {
      throw new UnprocessableEntityException({
        code: 'STOCK_BELOW_RESERVED',
        message:
          'Le stock physique ne peut pas être inférieur au stock actuellement réservé.',
        details: { quantityReserved: result.quantityReserved },
      });
    }

    return mapInventoryRecordToDto(result.item);
  }

  async adjustPharmacyStock(
    pharmacyId: string,
    itemId: string,
    actorUserId: string,
    payload: AdjustPharmacyStockDto,
  ): Promise<PharmacyInventoryItemDto> {
    return this.updatePharmacyInventoryItem(pharmacyId, itemId, actorUserId, {
      quantityOnHand: payload.quantityOnHand,
    });
  }

  async removePharmacyInventoryItem(
    pharmacyId: string,
    itemId: string,
    actorUserId: string,
  ): Promise<void> {
    const result = await this.pharmaciesRepository.removePharmacyInventoryItem({
      pharmacyId,
      itemId,
      actorUserId,
    });

    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'INVENTORY_ITEM_NOT_FOUND',
        message: "Produit introuvable dans l'inventaire de cette officine.",
        details: {},
      });
    }

    if (result.kind === 'has-reserved') {
      throw new ConflictException({
        code: 'INVENTORY_ITEM_HAS_RESERVED_STOCK',
        message:
          'Impossible de supprimer un produit ayant des réservations en cours.',
        details: { quantityReserved: result.quantityReserved },
      });
    }
  }

  async listPharmacyReservations(
    pharmacyId: string,
    query?: string,
    status?: ReservationStatusValue,
  ): Promise<PharmacyReservationListResponseDto> {
    const all =
      await this.pharmaciesRepository.findPharmacyReservations(pharmacyId);
    const pendingCount = all.filter((r) => r.status === 'PENDING').length;
    const readyCount = all.filter((r) => r.status === 'READY').length;
    const completedCount = all.filter((r) => r.status === 'COMPLETED').length;

    const normalizedSearch = query?.trim().toLowerCase() ?? '';
    const filtered = all.filter((item) => {
      if (status && item.status !== status) {
        return false;
      }
      if (normalizedSearch.length === 0) return true;
      return (
        item.patientName.toLowerCase().includes(normalizedSearch) ||
        item.pickupCode.toLowerCase().includes(normalizedSearch) ||
        item.medicineName.toLowerCase().includes(normalizedSearch)
      );
    });

    return {
      pharmacyId,
      allCount: all.length,
      pendingCount,
      readyCount,
      completedCount,
      items: filtered.map(mapReservationRecordToDto),
    };
  }

  async createCounterReservation(
    pharmacyId: string,
    actorUserId: string,
    payload: CreateCounterReservationDto,
  ): Promise<PharmacyReservationItemDto> {
    const result = await this.pharmaciesRepository.createCounterReservation({
      pharmacyId,
      actorUserId,
      inventoryItemId: payload.inventoryItemId,
      patientName: payload.patientName,
      patientPhone: payload.patientPhone ?? null,
      quantity: payload.quantity ?? 1,
      notes: payload.notes ?? null,
    });

    if (result.kind === 'item-not-found') {
      throw new NotFoundException({
        code: 'INVENTORY_ITEM_NOT_FOUND',
        message: "Produit introuvable dans l'inventaire de cette officine.",
        details: {},
      });
    }

    if (result.kind === 'insufficient-stock') {
      throw new ConflictException({
        code: 'INSUFFICIENT_AVAILABLE_STOCK',
        message: 'Stock disponible insuffisant pour cette réservation.',
        details: { quantityAvailable: result.quantityAvailable },
      });
    }

    return mapReservationRecordToDto(result.reservation);
  }

  async lookupPharmacyReservationByCode(
    pharmacyId: string,
    pickupCode: string,
  ): Promise<PharmacyReservationItemDto> {
    const record =
      await this.pharmaciesRepository.findPharmacyReservationByPickupCode(
        pharmacyId,
        pickupCode,
      );

    if (!record) {
      throw new NotFoundException({
        code: 'RESERVATION_NOT_FOUND',
        message: 'Aucune réservation trouvée pour ce code de retrait.',
        details: {},
      });
    }

    return mapReservationRecordToDto(record);
  }

  async confirmPharmacyReservation(
    pharmacyId: string,
    reservationId: string,
    actorUserId: string,
  ): Promise<PharmacyReservationItemDto> {
    const result = await this.pharmaciesRepository.confirmPharmacyReservation({
      pharmacyId,
      reservationId,
      actorUserId,
    });

    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'RESERVATION_NOT_FOUND',
        message: 'Réservation introuvable.',
        details: {},
      });
    }

    if (result.kind === 'expired') {
      throw new UnprocessableEntityException({
        code: 'RESERVATION_EXPIRED',
        message: 'Cette réservation a expiré.',
        details: {},
      });
    }

    if (result.kind === 'invalid-status') {
      throw new ConflictException({
        code: 'RESERVATION_INVALID_STATUS',
        message: 'Cette réservation ne peut plus être confirmée.',
        details: {},
      });
    }

    return mapReservationRecordToDto(result.reservation);
  }

  async markPharmacyReservationUnavailable(
    pharmacyId: string,
    reservationId: string,
    actorUserId: string,
  ): Promise<PharmacyReservationItemDto> {
    const result =
      await this.pharmaciesRepository.markPharmacyReservationUnavailable({
        pharmacyId,
        reservationId,
        actorUserId,
      });

    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'RESERVATION_NOT_FOUND',
        message: 'Réservation introuvable.',
        details: {},
      });
    }

    if (result.kind === 'invalid-status') {
      throw new ConflictException({
        code: 'RESERVATION_INVALID_STATUS',
        message: 'Cette réservation ne peut plus être marquée indisponible.',
        details: {},
      });
    }

    return mapReservationRecordToDto(result.reservation);
  }

  async completePharmacyPickup(
    pharmacyId: string,
    actorUserId: string,
    payload: CompletePickupDto,
  ): Promise<PharmacyReservationItemDto> {
    const result = await this.pharmaciesRepository.completePharmacyPickup({
      pharmacyId,
      pickupCode: payload.pickupCode,
      actorUserId,
    });

    if (result.kind === 'not-found') {
      throw new NotFoundException({
        code: 'RESERVATION_NOT_FOUND',
        message: 'Aucune réservation trouvée pour ce code de retrait.',
        details: {},
      });
    }

    if (result.kind === 'expired') {
      throw new UnprocessableEntityException({
        code: 'RESERVATION_EXPIRED',
        message: 'Le délai de retrait de deux heures est expiré.',
        details: {},
      });
    }

    if (result.kind === 'already-completed') {
      throw new ConflictException({
        code: 'RESERVATION_ALREADY_COMPLETED',
        message: 'Cette réservation a déjà été remise au patient.',
        details: {},
      });
    }

    if (result.kind === 'invalid-status') {
      throw new ConflictException({
        code: 'RESERVATION_INVALID_STATUS',
        message: 'Cette réservation n’est plus active pour un retrait.',
        details: {},
      });
    }

    return mapReservationRecordToDto(result.reservation);
  }
}

function mapReservationRecordToDto(
  record: PharmacyReservationRecord,
): PharmacyReservationItemDto {
  return {
    id: record.id,
    pharmacyId: record.pharmacyId,
    inventoryItemId: record.inventoryItemId,
    medicineName: record.medicineName,
    packaging: record.packaging,
    requiresPrescription: record.requiresPrescription,
    patientName: record.patientName,
    patientPhone: record.patientPhone,
    pickupCode: record.pickupCode,
    quantity: record.quantity,
    unitPriceFcfa: record.unitPriceFcfa,
    totalPriceFcfa: record.totalPriceFcfa,
    status: record.status,
    expiresAt: record.expiresAt.toISOString(),
    confirmedAt: record.confirmedAt ? record.confirmedAt.toISOString() : null,
    dispensedAt: record.dispensedAt ? record.dispensedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
  };
}

function mapInventoryRecordToDto(
  record: PharmacyInventoryRecord,
): PharmacyInventoryItemDto {
  const quantityAvailable = Math.max(
    0,
    record.quantityOnHand - record.quantityReserved,
  );
  const stockStatus =
    quantityAvailable === 0
      ? InventoryStockStatusValue.OUT
      : quantityAvailable <= record.lowStockThreshold
        ? InventoryStockStatusValue.LOW
        : InventoryStockStatusValue.AVAILABLE;

  return {
    id: record.id,
    pharmacyId: record.pharmacyId,
    medicineId: record.medicineId,
    brandName: record.brandName,
    dci: record.dci,
    dosage: record.dosage,
    form: record.form,
    laboratory: record.laboratory,
    packaging: record.packaging,
    requiresPrescription: record.requiresPrescription,
    internalRef: record.internalRef,
    priceFcfa: record.priceFcfa,
    quantityOnHand: record.quantityOnHand,
    quantityReserved: record.quantityReserved,
    quantityAvailable,
    lowStockThreshold: record.lowStockThreshold,
    stockStatus,
    updatedAt: record.updatedAt.toISOString(),
  };
}

const WEEKDAY_MAP: Record<string, DayOfWeekValue> = {
  Monday: DayOfWeekValue.MONDAY,
  Tuesday: DayOfWeekValue.TUESDAY,
  Wednesday: DayOfWeekValue.WEDNESDAY,
  Thursday: DayOfWeekValue.THURSDAY,
  Friday: DayOfWeekValue.FRIDAY,
  Saturday: DayOfWeekValue.SATURDAY,
  Sunday: DayOfWeekValue.SUNDAY,
};

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

function computeTodayScheduleStatus(
  schedules: Array<{
    type: ScheduleTypeValue;
    dayOfWeek: DayOfWeekValue;
    openTime: string;
    closeTime: string;
  }>,
  now: Date,
): { isOpenNow: boolean; todayScheduleLabel: string | null } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Douala',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const weekdayName =
    parts.find((part) => part.type === 'weekday')?.value ?? 'Monday';
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? '0');
  const minute = Number(
    parts.find((part) => part.type === 'minute')?.value ?? '0',
  );
  const currentMinutes = (hour % 24) * 60 + minute;
  const today = WEEKDAY_MAP[weekdayName] ?? DayOfWeekValue.MONDAY;

  const todayRegular = schedules.filter(
    (s) => s.type === ScheduleTypeValue.REGULAR && s.dayOfWeek === today,
  );
  const todayGuard = schedules.filter(
    (s) => s.type === ScheduleTypeValue.GUARD && s.dayOfWeek === today,
  );
  const activeSlots = [...todayRegular, ...todayGuard];

  const isOpenNow = activeSlots.some((slot) => {
    const start = toMinutes(slot.openTime);
    const end = toMinutes(slot.closeTime);
    if (end > start) {
      return currentMinutes >= start && currentMinutes < end;
    }
    if (end < start) {
      return currentMinutes >= start || currentMinutes < end;
    }
    return true;
  });

  const primarySlot = todayRegular[0] ?? todayGuard[0] ?? null;
  const todayScheduleLabel = primarySlot
    ? `${primarySlot.openTime}–${primarySlot.closeTime}`
    : null;

  return { isOpenNow, todayScheduleLabel };
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PharmaciesService } from '../pharmacies/services/pharmacies.service.js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_AVATAR_SIZE_BYTES,
  matchesMagicBytes,
  normalizeFileName,
} from '../storage/file-validation.js';
import {
  OBJECT_STORAGE,
  type ObjectStorage,
} from '../storage/storage.types.js';
import type {
  PresignUserAvatarDto,
  PresignedUserAvatarDto,
} from './dto/presign-user-avatar.dto.js';
import {
  USER_PROFILE_REPOSITORY,
  type UserProfile,
  type UserProfileRecord,
  type UserProfileRepository,
  type UserProfileUpdate,
} from './users.repository.js';

function isPhoneUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'kind' in error &&
    error.kind === 'sql_query' &&
    'sqlState' in error &&
    error.sqlState === '23505' &&
    'constraint' in error &&
    error.constraint === 'users_phone_key'
  );
}

@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_PROFILE_REPOSITORY)
    private readonly userProfileRepository: UserProfileRepository,
    @Inject(OBJECT_STORAGE)
    private readonly objectStorage: ObjectStorage,
    private readonly pharmaciesService: PharmaciesService,
  ) {}

  async presignAvatarUpload(
    userId: string,
    payload: PresignUserAvatarDto,
  ): Promise<PresignedUserAvatarDto> {
    const safeFileName = normalizeFileName(payload.fileName);
    const storageKey = `users/avatars/${userId}/${randomUUID()}-${safeFileName}`;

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

  async deleteAvatar(userId: string, storageKey?: string): Promise<void> {
    if (storageKey !== undefined) {
      this.assertAvatarOwnership(userId, storageKey);
      await this.objectStorage.deleteObject(storageKey);

      const existing = await this.userProfileRepository.findById(userId);
      if (existing?.avatarStorageKey === storageKey) {
        await this.userProfileRepository.updateById(userId, {
          avatarStorageKey: null,
        });
      }
      return;
    }

    const existing = await this.userProfileRepository.findById(userId);
    if (!existing) {
      throw new NotFoundException('Le profil demandé est introuvable.');
    }

    if (existing.avatarStorageKey) {
      await this.objectStorage.deleteObject(existing.avatarStorageKey);
      await this.userProfileRepository.updateById(userId, {
        avatarStorageKey: null,
      });
    }
  }

  async getMyProfile(userId: string): Promise<UserProfile> {
    const profile = await this.userProfileRepository.findById(userId);
    if (!profile) {
      throw new NotFoundException('Le profil demandé est introuvable.');
    }

    return this.toProfileResponse(profile);
  }

  async updateMyProfile(
    userId: string,
    update: UserProfileUpdate,
  ): Promise<UserProfile> {
    if (Object.keys(update).length === 0) {
      throw new BadRequestException(
        'Au moins un champ du profil doit être fourni.',
      );
    }

    const existing =
      update.avatarStorageKey !== undefined
        ? await this.userProfileRepository.findById(userId)
        : null;

    if (
      update.avatarStorageKey !== undefined &&
      update.avatarStorageKey !== null
    ) {
      await this.verifyUploadedAvatar(userId, update.avatarStorageKey);
    }

    try {
      const profile = await this.userProfileRepository.updateById(
        userId,
        update,
      );
      if (!profile) {
        throw new NotFoundException('Le profil demandé est introuvable.');
      }

      if (
        existing?.avatarStorageKey &&
        update.avatarStorageKey !== undefined &&
        existing.avatarStorageKey !== update.avatarStorageKey
      ) {
        await this.objectStorage.deleteObject(existing.avatarStorageKey);
      }

      return this.toProfileResponse(profile);
    } catch (error) {
      if (isPhoneUniqueViolation(error)) {
        throw new ConflictException('Ce numéro de téléphone est déjà utilisé.');
      }

      throw error;
    }
  }

  private async toProfileResponse(
    record: UserProfileRecord,
  ): Promise<UserProfile> {
    const [avatarUrl, pharmacies] = await Promise.all([
      record.avatarStorageKey
        ? this.objectStorage.createPresignedDownload(record.avatarStorageKey)
        : Promise.resolve(null),
      this.pharmaciesService.listUserPharmacies(record.id),
    ]);

    return {
      id: record.id,
      name: record.name,
      phone: record.phone,
      platformRole: record.platformRole,
      email: record.email,
      city: record.city,
      neighborhood: record.neighborhood,
      avatarUrl,
      pharmacies,
    };
  }

  private assertAvatarOwnership(userId: string, storageKey: string): void {
    const expectedPrefix = `users/avatars/${userId}/`;
    if (!storageKey.startsWith(expectedPrefix) || storageKey.includes('..')) {
      throw new ForbiddenException({
        code: 'USER_AVATAR_FORBIDDEN_KEY',
        message:
          "La clé de stockage de la photo de profil n'appartient pas à cette session utilisateur.",
        details: {},
      });
    }
  }

  private async verifyUploadedAvatar(
    userId: string,
    storageKey: string,
  ): Promise<void> {
    this.assertAvatarOwnership(userId, storageKey);

    const inspected = await this.objectStorage.inspectObject(storageKey);
    if (!inspected.exists) {
      throw new UnprocessableEntityException({
        code: 'USER_AVATAR_NOT_FOUND',
        message: 'La photo de profil est absente du stockage objet.',
        details: {},
      });
    }

    if (
      inspected.sizeBytes === null ||
      inspected.sizeBytes < 1 ||
      inspected.sizeBytes > MAX_AVATAR_SIZE_BYTES
    ) {
      throw new UnprocessableEntityException({
        code: 'USER_AVATAR_INVALID_SIZE',
        message: 'La taille de la photo de profil dépasse la limite autorisée (5 Mo).',
        details: {},
      });
    }

    const mimeType = inspected.contentType?.toLowerCase() ?? '';
    if (
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
      )
    ) {
      throw new UnprocessableEntityException({
        code: 'USER_AVATAR_INVALID_MIME',
        message: 'Le format de la photo de profil doit être JPEG, PNG ou WebP.',
        details: {},
      });
    }

    if (!matchesMagicBytes(mimeType, inspected.headerBytes)) {
      throw new UnprocessableEntityException({
        code: 'USER_AVATAR_CONTENT_MISMATCH',
        message: 'Le contenu binaire de la photo ne correspond pas à une image valide.',
        details: {},
      });
    }
  }
}

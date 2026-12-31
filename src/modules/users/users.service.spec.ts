import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { PharmaciesService } from '../pharmacies/services/pharmacies.service.js';
import type { ObjectStorage } from '../storage/storage.types.js';
import { UsersService } from './users.service.js';
import type {
  UserProfileRecord,
  UserProfileRepository,
} from './users.repository.js';

const JPEG_MAGIC = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

describe('UsersService', () => {
  const profile: UserProfileRecord = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Compte de test',
    phone: '+237689001234',
    platformRole: 'USER',
    email: null,
    city: null,
    neighborhood: null,
    avatarStorageKey: null,
  };

  function createPharmaciesServiceMock(): PharmaciesService {
    return {
      listUserPharmacies: vi.fn(async () => []),
    } as unknown as PharmaciesService;
  }

  function createObjectStorageMock(): ObjectStorage {
    return {
      createPresignedUpload: vi.fn(async (input) => ({
        uploadUrl: `https://s3.example.com/${input.key}?sig=put`,
        storageKey: input.key,
        expiresAt: new Date('2026-12-30T18:15:00.000Z'),
        requiredHeaders: { 'Content-Type': input.mimeType },
      })),
      createPresignedDownload: vi.fn(
        async (key) => `https://s3.example.com/${key}?sig=get`,
      ),
      deleteObject: vi.fn(async () => undefined),
      inspectObject: vi.fn(async () => ({
        exists: true,
        sizeBytes: 512_000,
        contentType: 'image/jpeg',
        headerBytes: JPEG_MAGIC,
      })),
    };
  }

  it('rejects empty profile updates', async () => {
    let updateCalls = 0;
    const repository: UserProfileRepository = {
      findById: vi.fn(async () => profile),
      updateById: vi.fn(async () => {
        updateCalls += 1;
        return profile;
      }),
    };
    const service = new UsersService(
      repository,
      createObjectStorageMock(),
      createPharmaciesServiceMock(),
    );

    await expect(
      service.updateMyProfile(profile.id, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateCalls).toBe(0);
  });

  it('reports a conflicting phone number as a conflict response', async () => {
    const repository: UserProfileRepository = {
      findById: vi.fn(async () => profile),
      updateById: vi.fn(async () => {
        throw {
          kind: 'sql_query',
          sqlState: '23505',
          constraint: 'users_phone_key',
        };
      }),
    };
    const service = new UsersService(
      repository,
      createObjectStorageMock(),
      createPharmaciesServiceMock(),
    );

    await expect(
      service.updateMyProfile(profile.id, { phone: '+237689001235' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('generates a user-scoped presigned upload URL for avatar', async () => {
    const repository: UserProfileRepository = {
      findById: vi.fn(async () => profile),
      updateById: vi.fn(async () => profile),
    };
    const service = new UsersService(
      repository,
      createObjectStorageMock(),
      createPharmaciesServiceMock(),
    );

    const result = await service.presignAvatarUpload(profile.id, {
      fileName: '../ma photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 512_000,
    });

    expect(result.storageKey).toMatch(
      new RegExp(`^users/avatars/${profile.id}/[0-9a-f-]+-ma_photo\\.jpg$`),
    );
    expect(result.requiredHeaders).toEqual({ 'Content-Type': 'image/jpeg' });
  });

  it('verifies S3 avatar and returns a presigned avatarUrl without exposing avatarStorageKey', async () => {
    const storageKey = `users/avatars/${profile.id}/avatar.jpg`;
    const repository: UserProfileRepository = {
      findById: vi.fn(async () => profile),
      updateById: vi.fn(async (_id, update) => ({
        ...profile,
        ...update,
      })),
    };
    const service = new UsersService(
      repository,
      createObjectStorageMock(),
      createPharmaciesServiceMock(),
    );

    const updated = await service.updateMyProfile(profile.id, {
      avatarStorageKey: storageKey,
    });

    expect(updated.avatarUrl).toBe(`https://s3.example.com/${storageKey}?sig=get`);
    expect(updated).not.toHaveProperty('avatarStorageKey');
  });

  it('deletes the previous avatar from S3 when cleared or deleted explicitly', async () => {
    const oldKey = `users/avatars/${profile.id}/old.jpg`;
    const deleteObjectMock = vi.fn(async () => undefined);
    const updateByIdMock = vi.fn(async (_id: string, update: Record<string, unknown>) => ({
      ...profile,
      avatarStorageKey: oldKey,
      ...update,
    }));
    const objectStorage: ObjectStorage = {
      ...createObjectStorageMock(),
      deleteObject: deleteObjectMock,
    };
    const repository: UserProfileRepository = {
      findById: vi.fn(async () => ({ ...profile, avatarStorageKey: oldKey })),
      updateById: updateByIdMock as UserProfileRepository['updateById'],
    };
    const service = new UsersService(
      repository,
      objectStorage,
      createPharmaciesServiceMock(),
    );

    await service.deleteAvatar(profile.id);
    expect(deleteObjectMock).toHaveBeenCalledWith(oldKey);
    expect(updateByIdMock).toHaveBeenCalledWith(profile.id, {
      avatarStorageKey: null,
    });
  });

  it('rejects avatar keys belonging to another user', async () => {
    const repository: UserProfileRepository = {
      findById: vi.fn(async () => profile),
      updateById: vi.fn(async () => profile),
    };
    const service = new UsersService(
      repository,
      createObjectStorageMock(),
      createPharmaciesServiceMock(),
    );

    await expect(
      service.updateMyProfile(profile.id, {
        avatarStorageKey:
          'users/avatars/00000000-0000-4000-8000-999999999999/avatar.jpg',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects deceptive avatar files whose magic bytes do not match an image', async () => {
    const repository: UserProfileRepository = {
      findById: vi.fn(async () => profile),
      updateById: vi.fn(async () => profile),
    };
    const objectStorage = createObjectStorageMock();
    objectStorage.inspectObject = vi.fn(async () => ({
      exists: true,
      sizeBytes: 512_000,
      contentType: 'image/jpeg',
      headerBytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
    }));
    const service = new UsersService(
      repository,
      objectStorage,
      createPharmaciesServiceMock(),
    );

    await expect(
      service.updateMyProfile(profile.id, {
        avatarStorageKey: `users/avatars/${profile.id}/fake.jpg`,
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});

import { BadRequestException, ConflictException } from '@nestjs/common';
import { UsersService } from './users.service.js';
import type { UserProfile, UserProfileRepository } from './users.repository.js';

describe('UsersService', () => {
  const profile: UserProfile = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Compte de test',
    phone: '+237689001234',
    platformRole: 'USER',
    email: null,
    city: null,
    neighborhood: null,
  };

  it('rejects empty profile updates', async () => {
    let updateCalls = 0;
    const repository: UserProfileRepository = {
      findById: vi.fn(async () => profile),
      updateById: vi.fn(async () => {
        updateCalls += 1;
        return profile;
      }),
    };
    const service = new UsersService(repository);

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
    const service = new UsersService(repository);

    await expect(
      service.updateMyProfile(profile.id, { phone: '+237689001235' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

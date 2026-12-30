import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  USER_PROFILE_REPOSITORY,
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
  ) {}

  async getMyProfile(userId: string) {
    const profile = await this.userProfileRepository.findById(userId);
    if (!profile) {
      throw new NotFoundException('Le profil demandé est introuvable.');
    }

    return profile;
  }

  async updateMyProfile(userId: string, update: UserProfileUpdate) {
    if (Object.keys(update).length === 0) {
      throw new BadRequestException(
        'Au moins un champ du profil doit être fourni.',
      );
    }

    try {
      const profile = await this.userProfileRepository.updateById(
        userId,
        update,
      );
      if (!profile) {
        throw new NotFoundException('Le profil demandé est introuvable.');
      }

      return profile;
    } catch (error) {
      if (isPhoneUniqueViolation(error)) {
        throw new ConflictException('Ce numéro de téléphone est déjà utilisé.');
      }

      throw error;
    }
  }
}

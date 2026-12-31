import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PharmaciesModule } from '../pharmacies/pharmacies.module.js';
import { StorageModule } from '../storage/storage.module.js';
import {
  USER_PROFILE_REPOSITORY,
  PrismaUserProfileRepository,
} from './users.repository.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [AuthModule, StorageModule, PharmaciesModule],
  controllers: [UsersController],
  providers: [
    UsersService,
    PrismaUserProfileRepository,
    {
      provide: USER_PROFILE_REPOSITORY,
      useExisting: PrismaUserProfileRepository,
    },
  ],
})
export class UsersModule {}

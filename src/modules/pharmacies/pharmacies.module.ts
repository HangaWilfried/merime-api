import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { PharmaciesController } from './controllers/pharmacies.controller.js';
import { PharmacyAccessGuard } from './guards/pharmacy-access.guard.js';
import {
  PHARMACIES_REPOSITORY,
  PrismaPharmaciesRepository,
} from './repositories/pharmacies.repository.js';
import { PharmaciesService } from './services/pharmacies.service.js';

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [PharmaciesController],
  providers: [
    PharmaciesService,
    PharmacyAccessGuard,
    PrismaPharmaciesRepository,
    {
      provide: PHARMACIES_REPOSITORY,
      useExisting: PrismaPharmaciesRepository,
    },
  ],
  exports: [PharmaciesService, PharmacyAccessGuard, PHARMACIES_REPOSITORY],
})
export class PharmaciesModule {}

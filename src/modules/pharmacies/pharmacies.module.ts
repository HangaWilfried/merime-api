import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { PharmaciesController } from './controllers/pharmacies.controller.js';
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
    PrismaPharmaciesRepository,
    {
      provide: PHARMACIES_REPOSITORY,
      useExisting: PrismaPharmaciesRepository,
    },
  ],
  exports: [PharmaciesService],
})
export class PharmaciesModule {}

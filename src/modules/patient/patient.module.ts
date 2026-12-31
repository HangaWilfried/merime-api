import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../../database/database.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { PatientController } from './patient.controller.js';
import {
  PATIENT_REPOSITORY,
  PrismaPatientRepository,
} from './patient.repository.js';
import { PatientService } from './patient.service.js';

@Module({
  imports: [DatabaseModule, AuthModule, PaymentsModule],
  controllers: [PatientController],
  providers: [
    PatientService,
    PrismaPatientRepository,
    { provide: PATIENT_REPOSITORY, useExisting: PrismaPatientRepository },
  ],
})
export class PatientModule {}

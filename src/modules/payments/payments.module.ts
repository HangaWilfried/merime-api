import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { CampayGateway } from './campay.gateway.js';
import { PAYMENT_GATEWAY } from './payment.gateway.js';
import { PaymentsController } from './payments.controller.js';
import {
  PAYMENTS_REPOSITORY,
  PrismaPaymentsRepository,
} from './payments.repository.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    CampayGateway,
    PrismaPaymentsRepository,
    { provide: PAYMENT_GATEWAY, useExisting: CampayGateway },
    { provide: PAYMENTS_REPOSITORY, useExisting: PrismaPaymentsRepository },
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}

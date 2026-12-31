import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthService, SESSION_COOKIE } from '../auth/auth.service.js';
import {
  InitiateUnlockPaymentDto,
  PaymentStatusResponseDto,
} from './dto/payment.dto.js';
import { PaymentsService } from './payments.service.js';

@ApiTags('Payments')
@Controller('api/v1/payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly authService: AuthService,
  ) {}

  @Post('unlock')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Initier un paiement Mobile Money (100 FCFA) via CamPay pour débloquer les résultats',
  })
  @ApiCreatedResponse({ type: PaymentStatusResponseDto })
  async initiateUnlockPayment(
    @Req() request: Request,
    @Body() payload: InitiateUnlockPaymentDto,
  ): Promise<PaymentStatusResponseDto> {
    const token = request.cookies?.[SESSION_COOKIE];
    const session = token ? await this.authService.getSession(token) : null;
    return this.paymentsService.initiateUnlockPayment(
      payload,
      session?.user.id ?? null,
    );
  }

  @Get(':paymentId/status')
  @ApiOperation({
    summary: 'Vérifier côté serveur le statut d’un paiement Mobile Money',
  })
  @ApiParam({ name: 'paymentId', format: 'uuid' })
  @ApiOkResponse({ type: PaymentStatusResponseDto })
  @ApiNotFoundResponse({ description: 'Paiement introuvable' })
  getPaymentStatus(
    @Param('paymentId', new ParseUUIDPipe()) paymentId: string,
  ): Promise<PaymentStatusResponseDto> {
    return this.paymentsService.getPaymentStatus(paymentId);
  }

  @Post('webhooks/campay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Webhook de confirmation CamPay' })
  @ApiUnauthorizedResponse({ description: 'Signature webhook invalide' })
  handleCampayWebhook(
    @Headers('x-campay-webhook-secret') secretHeader: string | undefined,
    @Body() payload: Record<string, unknown>,
  ): Promise<{ received: true }> {
    return this.paymentsService.handleCampayWebhook(secretHeader, payload);
  }
}

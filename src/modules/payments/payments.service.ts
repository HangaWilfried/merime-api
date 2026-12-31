import { createHash, createHmac } from 'node:crypto';
import {
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  type InitiateUnlockPaymentDto,
  PaymentStatusValue,
  type PaymentStatusResponseDto,
} from './dto/payment.dto.js';
import { PAYMENT_GATEWAY, type PaymentGateway } from './payment.gateway.js';
import {
  PAYMENTS_REPOSITORY,
  type PaymentRecord,
  type PaymentsRepository,
} from './payments.repository.js';

const UNLOCK_AMOUNT_FCFA = 100;
const UNLOCK_CURRENCY = 'XAF';
const UNLOCK_TTL_MS = 2 * 60 * 60 * 1000;

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PAYMENTS_REPOSITORY)
    private readonly paymentsRepository: PaymentsRepository,
    @Inject(PAYMENT_GATEWAY)
    private readonly paymentGateway: PaymentGateway,
  ) {}

  async initiateUnlockPayment(
    payload: InitiateUnlockPaymentDto,
    userId: string | null,
  ): Promise<PaymentStatusResponseDto> {
    const existing = await this.paymentsRepository.findByIdempotencyKey(
      payload.idempotencyKey,
    );
    if (existing && existing.status !== PaymentStatusValue.FAILED) {
      return this.mapPaymentDto(existing);
    }

    const created = await this.paymentsRepository.createPayment({
      idempotencyKey: payload.idempotencyKey,
      method: payload.method,
      purpose: 'SEARCH_RESULTS_UNLOCK',
      amountFcfa: UNLOCK_AMOUNT_FCFA,
      currency: UNLOCK_CURRENCY,
      payerPhone: payload.phone,
      searchContext: payload.searchContext
        ? {
            q: payload.searchContext.q ?? null,
            city: payload.searchContext.city ?? null,
            neighborhood: payload.searchContext.neighborhood ?? null,
          }
        : null,
      userId,
    });

    try {
      const collect = await this.paymentGateway.initiateCollect({
        internalPaymentId: created.id,
        amountFcfa: UNLOCK_AMOUNT_FCFA,
        currency: UNLOCK_CURRENCY,
        phone: payload.phone,
        method: payload.method,
        description: 'Merime - Déblocage résultats officines (100 FCFA)',
      });

      if (collect.status === PaymentStatusValue.COMPLETED) {
        const completed = await this.issueUnlockForPayment(created.id, 'collect');
        return this.mapPaymentDto(completed);
      }

      const updated = await this.paymentsRepository.markPendingWithGatewayRef({
        id: created.id,
        externalReference: collect.externalReference,
        ussdCode: collect.ussdCode,
        status: collect.status,
      });

      return this.mapPaymentDto(updated);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Erreur passerelle CamPay';
      await this.paymentsRepository.markFailed(created.id, message);
      throw error;
    }
  }

  async getPaymentStatus(paymentId: string): Promise<PaymentStatusResponseDto> {
    const payment = await this.paymentsRepository.findById(paymentId);
    if (!payment) {
      throw new NotFoundException({
        code: 'PAYMENT_NOT_FOUND',
        message: 'Transaction introuvable.',
        details: {},
      });
    }

    if (
      payment.status === PaymentStatusValue.PENDING &&
      payment.externalReference
    ) {
      const remote = await this.paymentGateway.checkTransactionStatus(
        payment.externalReference,
      );

      if (remote.status === PaymentStatusValue.COMPLETED) {
        const completed = await this.issueUnlockForPayment(payment.id, 'poll');
        return this.mapPaymentDto(completed);
      }

      if (
        remote.status === PaymentStatusValue.FAILED ||
        remote.status === PaymentStatusValue.CANCELLED
      ) {
        const failed = await this.paymentsRepository.markFailed(
          payment.id,
          `CamPay: ${remote.rawStatus}`,
        );
        return this.mapPaymentDto(failed);
      }
    }

    return this.mapPaymentDto(payment);
  }

  async handleCampayWebhook(
    secretHeader: string | undefined,
    payload: Record<string, unknown>,
  ): Promise<{ received: true }> {
    const signatureValid = this.paymentGateway.verifyWebhookSecret(secretHeader);
    const externalReference =
      typeof payload.reference === 'string' ? payload.reference : '';
    const statusRaw =
      typeof payload.status === 'string' ? payload.status.toUpperCase() : '';
    const eventKey = `${externalReference}:${statusRaw}`;

    const payment = externalReference
      ? await this.paymentsRepository.findByExternalReference(externalReference)
      : null;

    const recorded = await this.paymentsRepository.recordWebhookEvent({
      externalReference,
      eventKey,
      payload,
      signatureValid,
      paymentId: payment?.id ?? null,
    });

    if (!signatureValid) {
      throw new UnauthorizedException({
        code: 'INVALID_WEBHOOK_SIGNATURE',
        message: 'Signature webhook CamPay invalide.',
        details: {},
      });
    }

    if (recorded.alreadyProcessed || !payment) {
      return { received: true };
    }

    if (statusRaw === 'SUCCESSFUL') {
      await this.issueUnlockForPayment(payment.id, 'webhook');
    } else if (statusRaw === 'FAILED' || statusRaw === 'CANCELLED') {
      await this.paymentsRepository.markFailed(payment.id, `Webhook: ${statusRaw}`);
    }

    await this.paymentsRepository.markWebhookProcessed(recorded.eventId);
    return { received: true };
  }

  async verifyUnlockToken(rawToken: string | undefined): Promise<boolean> {
    if (!rawToken || !rawToken.trim()) {
      return false;
    }
    const tokenHash = hashToken(rawToken.trim());
    return this.paymentsRepository.hasValidUnlockToken(tokenHash, new Date());
  }

  private async issueUnlockForPayment(
    paymentId: string,
    auditSource: string,
  ): Promise<PaymentRecord> {
    const expiresAt = new Date(Date.now() + UNLOCK_TTL_MS);
    const token = buildUnlockToken(paymentId, expiresAt);
    return this.paymentsRepository.completePaymentAndIssueUnlock({
      id: paymentId,
      unlockTokenHash: hashToken(token),
      unlockExpiresAt: expiresAt,
      auditSource,
    });
  }

  private mapPaymentDto(payment: PaymentRecord): PaymentStatusResponseDto {
    const unlockToken =
      payment.status === PaymentStatusValue.COMPLETED && payment.unlockExpiresAt
        ? buildUnlockToken(payment.id, payment.unlockExpiresAt)
        : null;

    return {
      paymentId: payment.id,
      status: payment.status,
      method: payment.method,
      payerPhone: payment.payerPhone,
      amountFcfa: payment.amountFcfa,
      currency: payment.currency,
      externalReference: payment.externalReference,
      ussdCode: payment.ussdCode,
      unlockToken,
      unlockExpiresAt: payment.unlockExpiresAt
        ? payment.unlockExpiresAt.toISOString()
        : null,
      createdAt: payment.createdAt.toISOString(),
    };
  }
}

function getSigningKey(): string {
  return (
    process.env.CAMPAY_WEBHOOK_SECRET ||
    process.env.CAMPAY_PASSWORD ||
    'merime-dev-unlock-key'
  );
}

function buildUnlockToken(paymentId: string, expiresAt: Date): string {
  const expMs = expiresAt.getTime();
  const sig = createHmac('sha256', getSigningKey())
    .update(`${paymentId}:${expMs}`)
    .digest('hex')
    .slice(0, 24);
  return `${paymentId}.${expMs}.${sig}`;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

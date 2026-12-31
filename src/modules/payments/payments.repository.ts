import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import type { PaymentMethodValue, PaymentStatusValue } from './dto/payment.dto.js';

export interface PaymentRecord {
  id: string;
  externalReference: string | null;
  idempotencyKey: string;
  method: PaymentMethodValue;
  purpose: string;
  amountFcfa: number;
  currency: string;
  status: PaymentStatusValue;
  payerPhone: string;
  ussdCode: string | null;
  unlockTokenHash: string | null;
  unlockExpiresAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}

export interface PaymentsRepository {
  findByIdempotencyKey(key: string): Promise<PaymentRecord | null>;
  findById(id: string): Promise<PaymentRecord | null>;
  findByExternalReference(ref: string): Promise<PaymentRecord | null>;
  createPayment(input: {
    idempotencyKey: string;
    method: PaymentMethodValue;
    purpose: string;
    amountFcfa: number;
    currency: string;
    payerPhone: string;
    searchContext: Record<string, string | number | boolean | null> | null;
    userId: string | null;
  }): Promise<PaymentRecord>;
  markPendingWithGatewayRef(input: {
    id: string;
    externalReference: string;
    ussdCode: string | null;
    status: PaymentStatusValue;
  }): Promise<PaymentRecord>;
  markFailed(id: string, reason: string): Promise<PaymentRecord>;
  completePaymentAndIssueUnlock(input: {
    id: string;
    unlockTokenHash: string;
    unlockExpiresAt: Date;
    auditSource: string;
  }): Promise<PaymentRecord>;
  recordWebhookEvent(input: {
    externalReference: string;
    eventKey: string;
    payload: Record<string, unknown>;
    signatureValid: boolean;
    paymentId: string | null;
  }): Promise<{ alreadyProcessed: boolean; eventId: string }>;
  markWebhookProcessed(eventId: string): Promise<void>;
  hasValidUnlockToken(tokenHash: string, now: Date): Promise<boolean>;
}

export const PAYMENTS_REPOSITORY = Symbol('PAYMENTS_REPOSITORY');

@Injectable()
export class PrismaPaymentsRepository implements PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByIdempotencyKey(key: string): Promise<PaymentRecord | null> {
    const row = await this.prisma.db.orm.public.PaymentTransaction.where({
      idempotencyKey: key,
    }).first();
    return row ? mapPaymentRow(row) : null;
  }

  async findById(id: string): Promise<PaymentRecord | null> {
    const row = await this.prisma.db.orm.public.PaymentTransaction.where({
      id,
    }).first();
    return row ? mapPaymentRow(row) : null;
  }

  async findByExternalReference(ref: string): Promise<PaymentRecord | null> {
    const row = await this.prisma.db.orm.public.PaymentTransaction.where({
      externalReference: ref,
    }).first();
    return row ? mapPaymentRow(row) : null;
  }

  async createPayment(input: {
    idempotencyKey: string;
    method: PaymentMethodValue;
    purpose: string;
    amountFcfa: number;
    currency: string;
    payerPhone: string;
    searchContext: Record<string, string | number | boolean | null> | null;
    userId: string | null;
  }): Promise<PaymentRecord> {
    const row = await this.prisma.db.orm.public.PaymentTransaction.create({
      idempotencyKey: input.idempotencyKey,
      provider: 'CAMPAY',
      method: input.method,
      purpose: input.purpose,
      amountFcfa: input.amountFcfa,
      currency: input.currency,
      status: 'CREATED',
      payerPhone: input.payerPhone,
      searchContext: input.searchContext,
      userId: input.userId,
    });
    return mapPaymentRow(row);
  }

  async markPendingWithGatewayRef(input: {
    id: string;
    externalReference: string;
    ussdCode: string | null;
    status: PaymentStatusValue;
  }): Promise<PaymentRecord> {
    const updated = await this.prisma.db.orm.public.PaymentTransaction.where({
      id: input.id,
    }).updateFirst({
      externalReference: input.externalReference,
      ussdCode: input.ussdCode,
      status: input.status,
    });
    return mapPaymentRow(updated!);
  }

  async markFailed(id: string, reason: string): Promise<PaymentRecord> {
    const updated = await this.prisma.db.orm.public.PaymentTransaction.where({
      id,
    }).updateFirst({
      status: 'FAILED',
      lastError: reason,
    });
    return mapPaymentRow(updated!);
  }

  async completePaymentAndIssueUnlock(input: {
    id: string;
    unlockTokenHash: string;
    unlockExpiresAt: Date;
    auditSource: string;
  }): Promise<PaymentRecord> {
    const now = new Date();
    return this.prisma.db.transaction(async (tx) => {
      const existing = await tx.orm.public.PaymentTransaction.where({
        id: input.id,
      }).first();

      if (existing?.status === 'COMPLETED' && existing.unlockTokenHash) {
        return mapPaymentRow(existing);
      }

      const updated = await tx.orm.public.PaymentTransaction.where({
        id: input.id,
      }).updateFirst({
        status: 'COMPLETED',
        completedAt: now,
        unlockTokenHash: input.unlockTokenHash,
        unlockExpiresAt: input.unlockExpiresAt,
      });

      await tx.orm.public.AuditLog.create({
        actorId: existing?.userId ?? null,
        action: 'PAYMENT_UNLOCK_COMPLETED',
        entityType: 'PaymentTransaction',
        entityId: input.id,
        metadata: {
          provider: 'CAMPAY',
          source: input.auditSource,
          amountFcfa: existing?.amountFcfa ?? 100,
        },
      });

      return mapPaymentRow(updated!);
    });
  }

  async recordWebhookEvent(input: {
    externalReference: string;
    eventKey: string;
    payload: Record<string, unknown>;
    signatureValid: boolean;
    paymentId: string | null;
  }): Promise<{ alreadyProcessed: boolean; eventId: string }> {
    const existing = await this.prisma.db.orm.public.PaymentWebhookEvent.where({
      eventKey: input.eventKey,
    }).first();

    if (existing) {
      return {
        alreadyProcessed: existing.processedAt !== null,
        eventId: existing.id,
      };
    }

    const created = await this.prisma.db.orm.public.PaymentWebhookEvent.create({
      provider: 'CAMPAY',
      externalReference: input.externalReference,
      eventKey: input.eventKey,
      payload: JSON.parse(JSON.stringify(input.payload)) as Record<
        string,
        string | number | boolean | null
      >,
      signatureValid: input.signatureValid,
      paymentId: input.paymentId,
    });

    return {
      alreadyProcessed: false,
      eventId: created.id,
    };
  }

  async markWebhookProcessed(eventId: string): Promise<void> {
    await this.prisma.db.orm.public.PaymentWebhookEvent.where({
      id: eventId,
    }).updateFirst({
      processedAt: new Date(),
    });
  }

  async hasValidUnlockToken(tokenHash: string, now: Date): Promise<boolean> {
    const row = await this.prisma.db.orm.public.PaymentTransaction.where({
      unlockTokenHash: tokenHash,
      status: 'COMPLETED',
    })
      .where((p) => p.unlockExpiresAt.gt(now))
      .first();

    return Boolean(row);
  }
}

function mapPaymentRow(row: {
  id: string;
  externalReference: string | null;
  idempotencyKey: string;
  method: string;
  purpose: string;
  amountFcfa: number;
  currency: string;
  status: string;
  payerPhone: string;
  ussdCode: string | null;
  unlockTokenHash: string | null;
  unlockExpiresAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}): PaymentRecord {
  return {
    id: row.id,
    externalReference: row.externalReference,
    idempotencyKey: row.idempotencyKey,
    method: row.method as PaymentMethodValue,
    purpose: row.purpose,
    amountFcfa: row.amountFcfa,
    currency: row.currency,
    status: row.status as PaymentStatusValue,
    payerPhone: row.payerPhone,
    ussdCode: row.ussdCode,
    unlockTokenHash: row.unlockTokenHash,
    unlockExpiresAt: row.unlockExpiresAt,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
  };
}

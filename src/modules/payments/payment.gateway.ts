import type { PaymentMethodValue, PaymentStatusValue } from './dto/payment.dto.js';

export interface GatewayCollectRequest {
  internalPaymentId: string;
  amountFcfa: number;
  currency: 'XAF';
  phone: string;
  method: PaymentMethodValue;
  description: string;
}

export interface GatewayCollectResponse {
  externalReference: string;
  ussdCode: string | null;
  status: PaymentStatusValue;
}

export interface GatewayStatusResponse {
  externalReference: string;
  status: PaymentStatusValue;
  rawStatus: string;
}

export interface PaymentGateway {
  readonly providerName: 'CAMPAY';
  initiateCollect(input: GatewayCollectRequest): Promise<GatewayCollectResponse>;
  checkTransactionStatus(externalReference: string): Promise<GatewayStatusResponse>;
  verifyWebhookSecret(headerValue: string | undefined): boolean;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

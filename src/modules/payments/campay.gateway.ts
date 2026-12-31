import { timingSafeEqual } from 'node:crypto';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PaymentStatusValue } from './dto/payment.dto.js';
import type {
  GatewayCollectRequest,
  GatewayCollectResponse,
  GatewayStatusResponse,
  PaymentGateway,
} from './payment.gateway.js';

interface CampayConfig {
  baseUrl: string;
  username: string;
  password: string;
  webhookSecret: string;
}

@Injectable()
export class CampayGateway implements PaymentGateway {
  readonly providerName = 'CAMPAY' as const;

  private getConfig(): CampayConfig {
    const baseUrl = (
      process.env.CAMPAY_BASE_URL ?? 'https://demo.campay.net/api'
    ).replace(/\/+$/, '');
    const username = process.env.CAMPAY_USERNAME ?? '';
    const password = process.env.CAMPAY_PASSWORD ?? '';
    const webhookSecret = process.env.CAMPAY_WEBHOOK_SECRET ?? '';

    if (!username || !password) {
      throw new ServiceUnavailableException({
        code: 'CAMPAY_NOT_CONFIGURED',
        message: 'La passerelle CamPay n’est pas configurée.',
        details: {},
      });
    }

    return { baseUrl, username, password, webhookSecret };
  }

  private async fetchAuthToken(config: CampayConfig): Promise<string> {
    const response = await fetch(`${config.baseUrl}/token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: config.username,
        password: config.password,
      }),
    });

    if (!response.ok) {
      throw new ServiceUnavailableException({
        code: 'CAMPAY_AUTH_FAILED',
        message: 'Authentification CamPay impossible.',
        details: { status: response.status },
      });
    }

    const data = (await response.json()) as { token?: string };
    if (!data.token) {
      throw new ServiceUnavailableException({
        code: 'CAMPAY_AUTH_FAILED',
        message: 'Jeton CamPay manquant dans la réponse.',
        details: {},
      });
    }
    return data.token;
  }

  async initiateCollect(
    input: GatewayCollectRequest,
  ): Promise<GatewayCollectResponse> {
    const config = this.getConfig();
    const token = await this.fetchAuthToken(config);
    const normalizedPhone = input.phone.replace(/^\+/, '');

    const response = await fetch(`${config.baseUrl}/collect/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${token}`,
      },
      body: JSON.stringify({
        amount: String(input.amountFcfa),
        currency: input.currency,
        from: normalizedPhone,
        description: input.description,
        external_reference: input.internalPaymentId,
      }),
    });

    if (!response.ok) {
      throw new ServiceUnavailableException({
        code: 'CAMPAY_COLLECT_FAILED',
        message: 'Impossible d’initier la collecte Mobile Money.',
        details: { status: response.status },
      });
    }

    const data = (await response.json()) as {
      reference?: string;
      ussd_code?: string;
      status?: string;
    };

    if (!data.reference) {
      throw new ServiceUnavailableException({
        code: 'CAMPAY_COLLECT_FAILED',
        message: 'Référence CamPay manquante.',
        details: {},
      });
    }

    return {
      externalReference: data.reference,
      ussdCode: data.ussd_code ?? null,
      status: mapCampayStatus(data.status),
    };
  }

  async checkTransactionStatus(
    externalReference: string,
  ): Promise<GatewayStatusResponse> {
    const config = this.getConfig();
    const token = await this.fetchAuthToken(config);

    const response = await fetch(
      `${config.baseUrl}/transaction/${encodeURIComponent(externalReference)}/`,
      {
        method: 'GET',
        headers: {
          Authorization: `Token ${token}`,
        },
      },
    );

    if (!response.ok) {
      throw new ServiceUnavailableException({
        code: 'CAMPAY_STATUS_FAILED',
        message: 'Impossible de vérifier le statut CamPay.',
        details: { status: response.status },
      });
    }

    const data = (await response.json()) as {
      reference?: string;
      status?: string;
    };

    return {
      externalReference: data.reference ?? externalReference,
      status: mapCampayStatus(data.status),
      rawStatus: data.status ?? 'PENDING',
    };
  }

  verifyWebhookSecret(headerValue: string | undefined): boolean {
    const expected = process.env.CAMPAY_WEBHOOK_SECRET ?? '';
    if (!expected) {
      return false;
    }
    if (!headerValue) {
      return false;
    }
    const a = Buffer.from(headerValue);
    const b = Buffer.from(expected);
    if (a.length !== b.length) {
      return false;
    }
    return timingSafeEqual(a, b);
  }
}

function mapCampayStatus(raw: string | undefined): PaymentStatusValue {
  const normalized = (raw ?? 'PENDING').toUpperCase();
  if (normalized === 'SUCCESSFUL') return PaymentStatusValue.COMPLETED;
  if (normalized === 'FAILED') return PaymentStatusValue.FAILED;
  if (normalized === 'CANCELLED') return PaymentStatusValue.CANCELLED;
  return PaymentStatusValue.PENDING;
}

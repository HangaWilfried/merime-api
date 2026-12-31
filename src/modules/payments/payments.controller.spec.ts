import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DatabaseModule } from '../../database/database.module.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AUTH_REPOSITORY, type AuthRepository } from '../auth/auth.repository.js';
import { PaymentMethodValue, PaymentStatusValue } from './dto/payment.dto.js';
import { PAYMENT_GATEWAY, type PaymentGateway } from './payment.gateway.js';
import { PaymentsModule } from './payments.module.js';
import {
  PAYMENTS_REPOSITORY,
  type PaymentRecord,
  type PaymentsRepository,
} from './payments.repository.js';

describe('PaymentsController', () => {
  let app: INestApplication<App>;
  let gateway: PaymentGateway;
  let storedPayment: PaymentRecord | null;

  const PAYMENT_ID = '88888888-8888-4888-8888-888888888888';

  beforeEach(async () => {
    vi.stubEnv(
      'FRONTEND_SESSION_REDIRECT_URL',
      'http://localhost:5173/session/preparation',
    );
    vi.stubEnv('CAMPAY_WEBHOOK_SECRET', 'test-webhook-secret');
    storedPayment = null;

    const authRepository: AuthRepository = {
      findAccountByPhone: vi.fn(async () => null),
      createAccount: vi.fn(async () => ({
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Patient',
        phone: '+237689001234',
        passwordHash: 'hash',
        platformRole: 'USER' as const,
      })),
      createSession: vi.fn(async () => undefined),
      findSession: vi.fn(async () => null),
      deleteSession: vi.fn(async () => undefined),
    };

    gateway = {
      providerName: 'CAMPAY',
      initiateCollect: vi.fn(async () => ({
        externalReference: 'campay-ref-123',
        ussdCode: '*126#',
        status: PaymentStatusValue.PENDING,
      })),
      checkTransactionStatus: vi.fn(async () => ({
        externalReference: 'campay-ref-123',
        status: PaymentStatusValue.COMPLETED,
        rawStatus: 'SUCCESSFUL',
      })),
      verifyWebhookSecret: vi.fn((header) => header === 'test-webhook-secret'),
    };

    const paymentsRepository: PaymentsRepository = {
      findByIdempotencyKey: vi.fn(async (key) =>
        storedPayment && storedPayment.idempotencyKey === key ? storedPayment : null,
      ),
      findById: vi.fn(async (id) =>
        storedPayment && storedPayment.id === id ? storedPayment : null,
      ),
      findByExternalReference: vi.fn(async (ref) =>
        storedPayment && storedPayment.externalReference === ref ? storedPayment : null,
      ),
      createPayment: vi.fn(async (input) => {
        storedPayment = {
          id: PAYMENT_ID,
          externalReference: null,
          idempotencyKey: input.idempotencyKey,
          method: input.method,
          purpose: input.purpose,
          amountFcfa: input.amountFcfa,
          currency: input.currency,
          status: PaymentStatusValue.CREATED,
          payerPhone: input.payerPhone,
          ussdCode: null,
          unlockTokenHash: null,
          unlockExpiresAt: null,
          completedAt: null,
          createdAt: new Date('2027-01-01T00:00:00.000Z'),
        };
        return storedPayment;
      }),
      markPendingWithGatewayRef: vi.fn(async (input) => {
        storedPayment = {
          ...storedPayment!,
          externalReference: input.externalReference,
          ussdCode: input.ussdCode,
          status: input.status,
        };
        return storedPayment;
      }),
      markFailed: vi.fn(async () => ({
        ...storedPayment!,
        status: PaymentStatusValue.FAILED,
      })),
      completePaymentAndIssueUnlock: vi.fn(async (input) => {
        storedPayment = {
          ...storedPayment!,
          status: PaymentStatusValue.COMPLETED,
          unlockTokenHash: input.unlockTokenHash,
          unlockExpiresAt: input.unlockExpiresAt,
          completedAt: new Date(),
        };
        return storedPayment;
      }),
      recordWebhookEvent: vi.fn(async () => ({
        alreadyProcessed: false,
        eventId: 'evt-1',
      })),
      markWebhookProcessed: vi.fn(async () => undefined),
      hasValidUnlockToken: vi.fn(async (hash) => storedPayment?.unlockTokenHash === hash),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, PaymentsModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ db: {} })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(gateway)
      .overrideProvider(PAYMENTS_REPOSITORY)
      .useValue(paymentsRepository)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  it('initiates a 100 FCFA CamPay collect without requiring login and issues unlockToken on completion', async () => {
    const initiated = await request(app.getHttpServer())
      .post('/api/v1/payments/unlock')
      .send({
        method: PaymentMethodValue.MTN_MOMO,
        phone: '+237689001234',
        idempotencyKey: 'idem-001',
      })
      .expect(201);

    expect(initiated.body.paymentId).toBe(PAYMENT_ID);
    expect(initiated.body.amountFcfa).toBe(100);
    expect(initiated.body.status).toBe('PENDING');
    expect(initiated.body.ussdCode).toBe('*126#');

    const status = await request(app.getHttpServer())
      .get(`/api/v1/payments/${PAYMENT_ID}/status`)
      .expect(200);

    expect(status.body.status).toBe('COMPLETED');
    expect(status.body.unlockToken).toContain(PAYMENT_ID);
  });

  it('rejects CamPay webhook with invalid secret with 401', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/payments/webhooks/campay')
      .set('x-campay-webhook-secret', 'wrong-secret')
      .send({ reference: 'campay-ref-123', status: 'SUCCESSFUL' })
      .expect(401);
  });
});

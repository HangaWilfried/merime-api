import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DatabaseModule } from '../../database/database.module.js';
import { PrismaService } from '../../database/prisma.service.js';
import {
  AUTH_REPOSITORY,
  type AuthRepository,
  type AuthSession,
} from '../auth/auth.repository.js';
import { SESSION_COOKIE } from '../auth/auth.service.js';
import { DayOfWeekValue, ScheduleTypeValue } from '../pharmacies/dto/create-pharmacy.dto.js';
import { ReservationStatusValue } from '../pharmacies/dto/pharmacy-reservation.dto.js';
import { PatientModule } from './patient.module.js';
import { PATIENT_REPOSITORY, type PatientRepository } from './patient.repository.js';
import { PaymentsService } from '../payments/payments.service.js';

describe('PatientController', () => {
  let app: INestApplication<App>;
  let session: AuthSession | null;
  let patientRepository: PatientRepository;

  const PHARMACY_ID = '22222222-2222-4222-8222-222222222222';
  const ITEM_ID = '66666666-6666-4666-8666-666666666666';
  const RESERVATION_ID = '77777777-7777-4777-8777-777777777777';

  beforeEach(async () => {
    vi.stubEnv(
      'FRONTEND_SESSION_REDIRECT_URL',
      'http://localhost:5173/session/preparation',
    );
    session = {
      user: {
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Amina Ndiaye',
        phone: '+237689001234',
        platformRole: 'USER',
      },
      expiresAt: new Date(Date.now() + 3600_000),
    };

    const authRepository: AuthRepository = {
      findAccountByPhone: vi.fn(async () => null),
      createAccount: vi.fn(async () => ({
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Amina Ndiaye',
        phone: '+237689001234',
        passwordHash: 'hash',
        platformRole: 'USER' as const,
      })),
      createSession: vi.fn(async () => undefined),
      findSession: vi.fn(async () => session),
      deleteSession: vi.fn(async () => undefined),
    };

    patientRepository = {
      findActiveOffers: vi.fn(async () => [
        {
          inventoryItemId: ITEM_ID,
          pharmacyId: PHARMACY_ID,
          pharmacyName: "Pharmacie d'Akwa",
          city: 'Douala',
          neighborhood: 'Akwa',
          landmark: 'Face Total Akwa',
          counterPhone: '+237690000111',
          schedules: [
            {
              type: ScheduleTypeValue.GUARD,
              dayOfWeek: DayOfWeekValue.MONDAY,
              openTime: '00:00',
              closeTime: '23:59',
            },
          ],
          medicineId: '55555555-5555-4555-8555-555555555555',
          brandName: 'Doliprane 1000 mg',
          dci: 'Paracétamol',
          dosage: '1000 mg',
          form: 'Comprimé',
          laboratory: 'Sanofi',
          packaging: 'Boîte de 8 comprimés',
          requiresPrescription: false,
          priceFcfa: 1200,
          quantityAvailable: 14,
        },
      ]),
      findActivePharmacies: vi.fn(async () => []),
      findPublicPharmacyById: vi.fn(async () => null),
      createPatientReservation: vi.fn(async () => ({
        kind: 'ok' as const,
        reservation: {
          id: RESERVATION_ID,
          pharmacyId: PHARMACY_ID,
          pharmacyName: "Pharmacie d'Akwa",
          pharmacyCity: 'Douala',
          pharmacyNeighborhood: 'Akwa',
          pharmacyLandmark: 'Face Total Akwa',
          pharmacyCounterPhone: '+237690000111',
          inventoryItemId: ITEM_ID,
          medicineName: 'Doliprane 1000 mg',
          packaging: 'Boîte de 8 comprimés',
          requiresPrescription: false,
          pickupCode: '742-910',
          quantity: 1,
          unitPriceFcfa: 1200,
          totalPriceFcfa: 1200,
          status: ReservationStatusValue.PENDING,
          expiresAt: new Date('2026-12-31T23:59:00.000Z'),
          confirmedAt: null,
          dispensedAt: null,
          createdAt: new Date('2026-12-31T22:00:00.000Z'),
        },
      })),
      findPatientReservations: vi.fn(async () => []),
      findPatientReservationById: vi.fn(async () => null),
      cancelPatientReservation: vi.fn(async () => ({ kind: 'not-found' as const })),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [DatabaseModule, PatientModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ db: {} })
      .overrideProvider(AUTH_REPOSITORY)
      .useValue(authRepository)
      .overrideProvider(PATIENT_REPOSITORY)
      .useValue(patientRepository)
      .overrideProvider(PaymentsService)
      .useValue({
        verifyUnlockToken: vi.fn(async (token?: string) => token === 'valid-unlock-token'),
      })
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

  it('hides pharmacy list until unlocked and returns offers with valid unlockToken', async () => {
    const locked = await request(app.getHttpServer())
      .get('/api/v1/patient/medicines?q=Doliprane&city=Douala')
      .expect(200);

    expect(locked.body.unlocked).toBe(false);
    expect(locked.body.availableOffersCount).toBe(1);
    expect(locked.body.items).toEqual([]);

    const unlocked = await request(app.getHttpServer())
      .get('/api/v1/patient/medicines?q=Doliprane&city=Douala')
      .set('x-merime-unlock-token', 'valid-unlock-token')
      .expect(200);

    expect(unlocked.body.unlocked).toBe(true);
    expect(unlocked.body.items).toHaveLength(1);
    expect(unlocked.body.items[0].brandName).toBe('Doliprane 1000 mg');
    expect(unlocked.body.cities).toEqual(['Douala']);
  });

  it('rejects unauthenticated reservation creation with 401', async () => {
    session = null;
    await request(app.getHttpServer())
      .post('/api/v1/patient/reservations')
      .send({ pharmacyId: PHARMACY_ID, inventoryItemId: ITEM_ID, quantity: 1 })
      .expect(401);
  });

  it('creates a patient reservation when authenticated', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/patient/reservations')
      .set('Cookie', `${SESSION_COOKIE}=valid-session-token`)
      .send({ pharmacyId: PHARMACY_ID, inventoryItemId: ITEM_ID, quantity: 1 })
      .expect(201);

    expect(res.body.pickupCode).toBe('742-910');
    expect(res.body.status).toBe('PENDING');
  });
});

import { Injectable, OnModuleDestroy } from '@nestjs/common';
import 'dotenv/config';
import 'temporal-polyfill/global';
import postgres, { type PostgresClient } from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import contractJson from '../prisma/contract.json' with { type: 'json' };
import type { Contract } from '../prisma/contract.js';

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly db: PostgresClient<Contract>;

  constructor() {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL doit être défini pour connecter Merime à PostgreSQL.');
    }

    this.db = postgres({
      contract: contractFromJson<Contract>(contractJson),
      url: databaseUrl,
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.db.close();
  }
}

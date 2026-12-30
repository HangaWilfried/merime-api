import 'dotenv/config';
import * as argon2 from 'argon2';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import contractJson from '../src/prisma/contract.json' with { type: 'json' };

if (process.env.NODE_ENV === 'production') {
  throw new Error('Le seed des utilisateurs de test est interdit en production.');
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL doit être défini pour créer les utilisateurs de test.');
}

const databaseHost = new URL(databaseUrl).hostname;
if (!['localhost', '127.0.0.1'].includes(databaseHost)) {
  throw new Error('Le seed des utilisateurs de test est limité à une base locale.');
}

const seedUsers = [
  {
    name: 'Patient démo Merime',
    phone: '+237000000001',
    password: 'MerimeDemo2026!',
    platformRole: 'USER',
  },
  {
    name: 'Patient test Merime',
    phone: '+237000000002',
    password: 'MerimeTest2026!',
    platformRole: 'USER',
  },
  {
    name: 'Admin démo Merime',
    phone: '+237000000003',
    password: 'MerimeAdmin2026!',
    platformRole: 'ADMIN',
  },
];

const database = postgres({
  contract: contractFromJson(contractJson),
  url: databaseUrl,
});

try {
  for (const seedUser of seedUsers) {
    const existingUser = await database.orm.public.User.where({
      phone: seedUser.phone,
    }).first();

    if (existingUser) {
      console.info(`Compte de test déjà présent : ${seedUser.phone}`);
      continue;
    }

    await database.orm.public.User.create({
      name: seedUser.name,
      phone: seedUser.phone,
      passwordHash: await argon2.hash(seedUser.password),
      platformRole: seedUser.platformRole,
    });
    console.info(`Compte de test créé : ${seedUser.phone}`);
  }
} finally {
  await database.close();
}

# Backend Architecture

## Architecture cible

Merime utilise un **modular monolith NestJS** avec PostgreSQL.

```text
NestJS API
├── auth
├── users
├── pharmacies
├── medicines
├── inventory
├── reservations
├── payments
├── imports
├── onboarding
├── notifications
├── teams
├── admin
└── audit
```

Chaque module doit être indépendant, exportant uniquement les API nécessaires aux autres modules.

Les microservices ne sont pas autorisés pour le démarrage du projet. Une extraction externe doit être proposée uniquement lorsqu'un module a des contraintes de charge, de disponibilité ou de traitement distinctes.

## Stack

- NestJS
- TypeScript strict
- PostgreSQL
- Prisma
- Redis
- BullMQ
- Swagger/OpenAPI
- S3-compatible object storage
- Docker
- Vitest
- Supertest
- class-validator et class-transformer avec DTO NestJS

## Structure d'un module

```text
src/modules/inventory/
├── controllers/
├── dto/
├── entities/
├── repositories/
├── services/
├── mappers/
├── validators/
├── jobs/
├── import/
├── inventory.module.ts
└── inventory.spec.ts
```

## Responsabilités

### Controllers

- valider les paramètres HTTP;
- appeler les services;
- retourner les DTO HTTP;
- ne pas contenir de logique métier complexe;
- ne pas accéder directement à Prisma.

### Services

- appliquer les règles métier;
- coordonner les transactions;
- appeler les repositories;
- appliquer les autorisations métier;
- produire des erreurs applicatives structurées.

### Repositories

- encapsuler Prisma;
- définir les requêtes complexes;
- garantir les contraintes de propriété;
- ne pas contenir de règles métier destinées aux controllers.

### DTO

- définir les contrats d'entrée;
- valider les types;
- appliquer les contraintes primitives;
- ne pas exposer les entités Prisma directement.

### Mappers

- convertir les entités vers les réponses API;
- supprimer les champs privés;
- normaliser les formats;
- ne jamais mapper des erreurs sensibles vers le client.

## Séparation des processus

L'application doit prévoir deux processus:

```text
api: traite les requêtes HTTP
worker: traite les imports, notifications et jobs BullMQ
```

Ils doivent utiliser la même base de code mais démarrer avec des responsabilités et une configuration distinctes.

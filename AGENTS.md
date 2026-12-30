# Instructions Backend Merime

## Portée

Ces instructions s'appliquent au dépôt backend Merime.

## Documentation obligatoire

Avant toute modification, lire:

- `ai-context/README.md`
- `ai-context/project/backend-architecture.md`
- `ai-context/project/backend-overview.md`
- `ai-context/rules/backend/module-architecture.md`
- `ai-context/rules/backend/database.md`
- `ai-context/rules/backend/imports.md`
- `ai-context/rules/backend/reservations.md`
- `ai-context/rules/backend/payments.md`
- `ai-context/rules/backend/auth.md`
- `ai-context/rules/backend/security.md`
- `ai-context/rules/backend/testing.md`

## Stack obligatoire

- NestJS
- TypeScript strict
- PostgreSQL
- Prisma
- Redis
- BullMQ
- Swagger/OpenAPI
- Stockage objet S3-compatible
- Docker
- `class-validator` et `class-transformer` pour la validation des DTO NestJS
- Vitest pour les tests unitaires et E2E

## Règles absolues

- Modular monolith NestJS.
- Aucun `any`.
- Aucun controller ne contient de logique métier complexe.
- Aucun controller ne retourne une entité Prisma directement.
- Les opérations critiques utilisent des transactions.
- Les imports CSV/Excel utilisent un job asynchrone.
- Les webhooks de paiement sont vérifiés et idempotents.
- Les permissions vérifient l'accès à l'officine.
- Les endpoints sont documentés avec OpenAPI.
- Les entrées HTTP sont validées avec `ValidationPipe` et des DTO décorés.

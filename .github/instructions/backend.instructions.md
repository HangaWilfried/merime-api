---
description: Règles automatiques pour le backend NestJS, Prisma et PostgreSQL de Merime
applyTo: 'src/**/*.{ts,tsx}'
---

# Instructions Backend Merime

- Utiliser NestJS avec une architecture modular monolith.
- Utiliser TypeScript strict et ne jamais utiliser `any`.
- Utiliser PostgreSQL, Prisma, Redis et BullMQ.
- Ne jamais retourner une entité Prisma directement.
- Placer la logique métier dans les services.
- Utiliser des DTO validés pour les entrées.
- Utiliser des transactions pour les réservations, retraits, stocks, imports et paiements.
- Utiliser des workers BullMQ pour les imports CSV/Excel.
- Vérifier les autorisations par officine.
- Écrire les tests ciblés avant la livraison.

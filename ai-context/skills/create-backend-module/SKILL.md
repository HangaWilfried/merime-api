---
name: create-backend-module
description: Créer un module NestJS autonome et cohérent avec l'architecture backend Merime.
---

# Create Backend Module

## Procédure

1. Lire `project/backend-architecture.md`.
2. Identifier les opérations HTTP.
3. Identifier les entités Prisma.
4. Créer le module NestJS.
5. Ajouter les DTO.
6. Ajouter les services et repositories.
7. Ajouter les guards nécessaires.
8. Ajouter les mappers.
9. Ajouter les tests.
10. Documenter les endpoints.

## Structure

```text
src/modules/<module>/
├── controllers/
├── dto/
├── repositories/
├── services/
├── mappers/
├── <module>.module.ts
└── <module>.spec.ts
```

## Vérification

- aucune requête Prisma depuis le controller;
- aucun token ou donnée privée exposé;
- aucune logique métier dans le DTO;
- aucune dépendance circulaire;
- tests ciblés présents.

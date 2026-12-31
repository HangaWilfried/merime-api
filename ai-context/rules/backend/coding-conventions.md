# Backend Coding Conventions

## TypeScript

- strict mode obligatoire;
- ne jamais utiliser `any`;
- utiliser `unknown` pour les valeurs externes non validées;
- valider les entrées avant toute logique métier;
- utiliser des types discriminés pour les statuts;
- ne pas désactiver les règles noImplicitAny.

## NestJS

- utiliser les modules, controllers, providers, guards et pipes NestJS;
- utiliser `@Injectable()` pour les services;
- utiliser les exceptions HTTP uniquement aux frontières HTTP;
- préférer les erreurs métier personnalisées dans les services;
- ne pas lancer `UnauthorizedException` depuis une repository.

## Validation des entrées

- Utiliser `class-validator` avec `class-transformer` pour valider les DTO NestJS.
- Configurer un `ValidationPipe` global avec `transform`, `whitelist` et `forbidNonWhitelisted`.
- Déclarer explicitement les contraintes sur chaque champ de DTO.
- Utiliser `@ValidateNested()` et `@Type()` pour les objets imbriqués.
- Garder les validations HTTP et de forme dans les DTO; placer les règles métier dans les services.
- Renforcer les invariants avec des contraintes PostgreSQL, même si les DTO les vérifient déjà.
- Ne pas introduire Zod pour refaire les mêmes validations DTO; réserver une autre bibliothèque de schéma à un besoin d'intégration concret.
- Ne pas exposer les détails internes de validation ou les valeurs sensibles dans les réponses d'erreur.

## Imports

- utiliser l'alias `@/` si configuré;
- éviter les imports relatifs profonds;
- interdire les imports circulaires entre modules;
- exporter seulement les services réellement nécessaires aux autres modules.

## Contrats

- ne jamais retourner une entité Prisma directement;
- utiliser des DTO de réponse;
- ne jamais exposer les mots de passe, hash, tokens ou documents internes;
- documenter toutes les routes publiques avec Swagger;
- versionner les changements incompatibles.

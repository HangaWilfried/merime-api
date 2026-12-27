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

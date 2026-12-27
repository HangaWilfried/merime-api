# Workflow: Valider le backend

## Obligatoire

```bash
npm run type-check
npm run lint
npm run test
npm run test:e2e
npm run build
npm run prisma:validate
```

## Vérifications fonctionnelles

- une transaction critique est atomique;
- les imports sont idempotents;
- les stocks ne deviennent jamais négatifs;
- les webhooks sont idempotents;
- les rôles multi-officines sont respectés;
- les données privées ne sont pas exposées;
- les erreurs sont normalisées;
- les jobs échoués sont récupérables.

## Vérifications sécurité

- aucun secret dans le dépôt;
- aucune entité Prisma retournée directement;
- validation des DTO;
- permissions vérifiées;
- uploads limités;
- logging sans données sensibles;
- aucune donnée privée mise dans un cache public.

# Workflow: Ajouter une fonctionnalité backend

1. Identifier le module propriétaire.
2. Lire les règles backend applicables.
3. Vérifier les migrations Prisma nécessaires.
4. Définir les DTO d'entrée et de sortie.
5. Implémenter les règles métier dans les services.
6. Implémenter les repositories.
7. Ajouter les guards et validations.
8. Ajouter les erreurs structurées.
9. Ajouter les tests.
10. Mettre à jour Swagger/OpenAPI.
11. Exécuter les migrations en environnement local.

## Validation

```bash
npm run type-check
npm run lint
npm run test
npm run test:e2e
npm run build
```

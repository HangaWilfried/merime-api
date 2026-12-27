---
name: implement-import-job
description: Implémenter un import CSV/Excel avec preview, workers BullMQ et rapport.
---

# Implement Import Job

## Procédure

1. Lire `rules/backend/imports.md`.
2. Créer l'entité `ImportJob`.
3. Télécharger le fichier dans le stockage objet.
4. Créer le job BullMQ.
5. Ajouter l'analyse en lots.
6. Produire le preview.
7. Attendre la confirmation.
8. Exécuter les lignes valides.
9. Produire le rapport d'erreurs.
10. Mettre le job en état final.

## Garanties

- idempotence;
- preview avant écriture;
- transaction;
- annulation possible;
- reprise possible;
- audit;
- rapport téléchargeable;
- aucune lecture synchronement bloquante.

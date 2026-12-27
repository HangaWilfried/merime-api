# CSV and Excel Import Guidelines

## Objectif

Les imports doivent être:

- asynchrones;
- prévisualisables;
- validés;
- transactionnels;
- reprenables;
- auditables;
- idempotents.

## Formats acceptés

- CSV UTF-8;
- `.xlsx`;
- `.xls`, uniquement si explicitement nécessaire.

## Limites

- taille maximale configurable;
- nombre maximal de lignes configurable;
- une feuille Excel autorisée pour le modèle officiel;
- encodage et extensions vérifiés;
- nom de fichier normalisé;
- formulaires Excel désactivés;
- fichiers non traités directement depuis l'API HTTP.

## Colonnes officielles

Catalogue et stocks:

```text
Nom
DCI
Dosage
Prix (FCFA)
Quantité
Seuil
```

Référentiel admin:

```text
Nom commercial
DCI
Dosage
Forme
Ordonnance
Laboratoire
Conditionnement
```

## Flux

```text
Upload
  -> ImportJob CREATED
  -> Upload vers stockage objet
  -> Job QUEUED
  -> Worker analyse
  -> PREVIEW_READY
  -> utilisateur confirme
  -> EXECUTING
  -> COMPLETED ou FAILED
  -> rapport d'erreurs disponible
```

## États obligatoires

- `CREATED`
- `UPLOADED`
- `QUEUED`
- `ANALYZING`
- `PREVIEW_READY`
- `AWAITING_CONFIRMATION`
- `EXECUTING`
- `COMPLETED`
- `COMPLETED_WITH_ERRORS`
- `FAILED`
- `CANCELLED`

## Preview

Le preview doit contenir:

- nombre de lignes lues;
- nouveaux produits;
- mises à jour;
- lignes ignorées;
- lignes en erreur;
- numéro de ligne;
- valeur d'origine;
- erreur normalisée;
- action prévue.

## Erreurs de ligne

Chaque ligne invalide doit être enregistrée séparément.

Exemples:

- prix manquant;
- quantité négative;
- seuil négatif;
- dosage invalide;
- DCI absente;
- doublon potentiel;
- valeur non numérique.

Le frontend doit pouvoir télécharger un rapport CSV des erreurs.

## BullMQ

Utiliser un worker dédié.

Le worker doit:

- télécharger le fichier depuis le stockage objet;
- analyser les lignes par lots;
- ne pas charger tout le fichier en mémoire;
- mettre à jour l'avancement;
- générer le preview;
- enregistrer les lignes;
- appliquer uniquement les lignes validées;
- générer le rapport;
- mettre fin au job avec une erreur ou un succès structuré.

## Transactions

Les lignes validées doivent être appliquées par transaction ou en lots transactionnels.

Une nouvelle exécution du même job doit être sans effet grâce à:

- une clé d'idempotence;
- un verrou sur le job;
- une vérification du statut.

## Sécurité

- autoriser seulement le propriétaire de l'officine ou un administrateur;
- empêcher l'accès aux fichiers d'une autre officine;
- utiliser des URLs pré-signées temporaires;
- vérifier les types après téléchargement;
- désactiver les formules Excel;
- échapper les valeurs lors de l'export CSV;
- conserver les fichiers uniquement le temps nécessaire.

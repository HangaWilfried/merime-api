# Security Guidelines

## Validation

- valider chaque DTO;
- interdire les objets sans whitelist;
- supprimer les propriétés non déclarées;
- limiter les longueurs;
- valider les prix, quantités, identifiants et formats;
- utiliser `class-validator` avec `class-transformer` pour les DTO NestJS;
- configurer `ValidationPipe` avec `transform`, `whitelist` et `forbidNonWhitelisted`;
- ne pas compter uniquement sur la validation applicative: garder les contraintes métier critiques en base.

## Secrets

- aucun secret dans le dépôt;
- aucun secret dans les fichiers Docker commités;
- utiliser les variables d'environnement;
- fournir des exemples `.env.example`;
- ne jamais retourner les variables d'environnement;
- effectuer une rotation des secrets.

## Uploads

- taille maximale;
- nombre maximal de fichiers;
- type vérifié;
- nom normalisé;
- URL pré-signée;
- aucune exécution de fichier;
- documents sensibles protégés;
- antivirus ou scan optionnel.

## API

- rate limiting;
- CORS restrictif;
- HTTPS;
- headers sécurisés;
- pagination;
- timeout;
- journalisation sans données sensibles;
- identifiants de corrélation.

## Données sensibles

Ne jamais loguer:

- mot de passe;
- OTP;
- token;
- numéro de carte;
- secret de paiement;
- document d'agrément;
- donnée médicale inutilisée.

## Audit

Toutes les actions suivantes doivent être auditées:

- création et suppression de compte;
- invitation;
- modification de stock;
- import;
- validation de pharmacie;
- suspension;
- refus de dossier;
- retrait;
- modification administrative.

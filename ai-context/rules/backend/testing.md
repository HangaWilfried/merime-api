# Backend Testing

## Types

- unitaires pour les services;
- intégration pour Prisma et PostgreSQL;
- controllers avec Supertest;
- workers BullMQ;
- sécurité et autorisations;
- API contract;
- concurrence des stocks;
- idempotence des imports;
- idempotence des paiements.

## Tests obligatoires

### Inventaire

- quantité négative;
- seuil négatif;
- mise à jour concurrente;
- import valide;
- import avec erreurs;
- doublon catalogue;
- reprise d'import;
- rapport d'erreurs.

### Réservation

- stock suffisant;
- stock insuffisant;
- réservation concurrente;
- annulation;
- retrait;
- expiration après deux heures et libération du stock réservé;
- course entre l'expiration et la confirmation de remise;
- code expiré;
- code déjà utilisé.

### Paiement

- webhook valide;
- webhook invalide;
- webhook dupliqué;
- callback hors ordre;
- confirmation différée;
- remboursement.

### Sécurité

- accès à une autre officine;
- rôle insuffisant;
- utilisateur multi-officines;
- OTP invalide;
- fichier volumineux;
- fichier avec extension trompeuse.

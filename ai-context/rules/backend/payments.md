# Payment Guidelines

## Passerelles

MTN Mobile Money et Orange Money doivent être intégrées via leurs API officielles ou une passerelle locale qui les prend en charge.

## États

- `CREATED`
- `PENDING`
- `AUTHORIZED`
- `COMPLETED`
- `FAILED`
- `CANCELLED`
- `REFUNDED`

## Données obligatoires

- identifiant interne;
- identifiant externe;
- passerelle;
- montant;
- devise;
- statut;
- réservation liée;
- utilisateur;
- tentatives;
- horodatage;
- empreinte d'idempotence.

## Webhooks

Chaque webhook doit:

- être vérifié cryptographiquement si la passerelle le permet;
- être enregistré avant son traitement;
- être idempotent;
- être réessayé sans effets dupliqués;
- déclencher une transition d'état valide;
- produire un audit.

Ne jamais accepter un paiement sans vérifier le callback serveur.

## Frontend

Le frontend ne doit jamais confirmer un paiement uniquement à partir d'une réponse locale ou d'une redirection.

Le backend doit demander le statut à la passerelle ou attendre un webhook vérifié.

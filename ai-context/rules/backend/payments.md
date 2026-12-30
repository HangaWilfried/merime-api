# Payment Guidelines

## Paiement du MVP

- La maquette prévoit un paiement de 100 FCFA pour débloquer les résultats de recherche.
- Les moyens affichés sont MTN Mobile Money et Orange Money; le numéro de téléphone est demandé sur l'écran de paiement.
- Ce paiement n'est pas le règlement de la réservation de médicament.
- La confirmation de réservation indique un règlement au comptoir de la pharmacie.
- Le parcours de déblocage ne montre pas de connexion obligatoire: ne pas exiger de compte utilisateur ni créer un compte automatiquement pour payer.
- Ne pas ajouter d'autres frais, abonnements, remboursements ou étapes de paiement non présents dans les maquettes MVP.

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
- finalité du paiement;
- montant;
- devise;
- statut;
- contexte de déblocage des résultats;
- numéro payeur utilisé pour le Mobile Money;
- utilisateur facultatif si un compte est présent dans le parcours;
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

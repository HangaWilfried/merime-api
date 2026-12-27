# Reservation and Stock Rules

## Réservation

Une réservation doit être créée uniquement lorsque:

- le médicament est disponible;
- l'officine existe;
- l'offre appartient à l'officine;
- le stock est suffisant;
- l'utilisateur est autorisé;
- les données de prescription sont valides si nécessaires.

## Atomicité

Créer une réservation et décrémenter le stock dans la même transaction.

Un processus concurrent ne doit pas dépasser le stock disponible.

Mécanismes possibles:

- verrou pessimiste sur le stock;
- mise à jour conditionnelle atomique;
- vérification après verrou;
- journal de mouvement.

## Retrait

Le retrait doit:

- vérifier le code temporaire;
- vérifier son expiration;
- vérifier l'officine;
- vérifier l'utilisateur autorisé;
- décrémenter les réservations selon les règles;
- conserver un événement d'audit;
- empêcher une deuxième utilisation.

## Annulation

Une annulation doit:

- restaurer les quantités si applicable;
- vérifier l'état actuel;
- produire un mouvement de stock;
- empêcher les restaurations répétées;
- conserver l'historique.

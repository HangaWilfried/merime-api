# Backend Overview

## Rôle

Le backend Merime fournit une API sécurisée pour:

- les utilisateurs et rôles;
- les officines;
- les catalogues centralisés;
- les catalogues locaux;
- les stocks;
- les réservations;
- les retraits;
- les paiements Mobile Money;
- les imports CSV/Excel;
- les validations administratives;
- les équipes;
- les notifications;
- les audits.

## API

- REST
- versionnée sous `/api/v1`
- documentée avec Swagger/OpenAPI
- paginée
- stable côté contrats
- compatible avec les contrats frontend

## API publique

Limiter l'accès public aux opérations nécessaires:

- recherche de médicaments;
- recherche de pharmacies;
- pharmacies de garde;
- fiches publiques de pharmacie;
- inscription;
- connexion;
- récupération de mot de passe;
- création de réservation.

## API privée

Les endpoints suivants doivent exiger une authentification et des permissions:

- profil;
- réservations personnelles;
- codes de retrait;
- paiements;
- stocks;
- imports;
- équipes;
- dossiers d'agrément;
- administration;
- notifications privées.

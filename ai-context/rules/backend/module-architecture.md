# Module Architecture

## Modules obligatoires

Chaque domaine propriétaire doit posséder son module:

```text
auth
users
pharmacies
medicines
inventory
reservations
payments
imports
onboarding
notifications
teams
admin
audit
```

## Isolation

Un module ne doit pas:

- importer une table interne d'un autre module;
- effectuer des requêtes Prisma directement dans un module étranger;
- exposer sa structure interne;
- utiliser les controllers d'un autre module.

Un module peut exposer une interface de service dédiée.

## Transactions

Les opérations critiques doivent utiliser les transactions Prisma:

- réservation;
- retrait;
- mise à jour de stock;
- création d'import;
- application d'un import;
- confirmation de paiement;
- validation de pharmacie;
- suspension de pharmacie.

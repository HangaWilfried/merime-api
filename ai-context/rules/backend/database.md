# Database Guidelines

## PostgreSQL

PostgreSQL est la source de vérité.

Utiliser:

- contraintes d'unicité;
- clés étrangères;
- contraintes CHECK;
- transactions;
- index;
- PostGIS pour les coordonnées;
- verrouillage pessimiste sur les stocks critiques;
- recherche PostgreSQL textuelle au démarrage.

## Prisma

- une migration Prisma pour chaque changement de schéma;
- aucun changement manuel de base en production;
- nommage explicite des relations;
- index définis dans le schéma;
- identifiants UUID;
- dates UTC.

## Modèles métier principaux

### Médicaments

```text
Medicine
MedicineAlias
```

Le référentiel central contient:

- nom commercial;
- DCI;
- laboratoire;
- dosage;
- forme;
- conditionnement;
- ordonnance obligatoire;
- statut de publication.

### Officines

```text
Pharmacy
PharmacyMember
PharmacyDocument
PharmacySchedule
PharmacyRole
```

### Stocks

```text
PharmacyProduct
Inventory
StockMovement
```

Le catalogue central ne doit pas être modifié par une officine.

### Réservations

```text
Reservation
ReservationItem
PickupCode
ReservationStatusHistory
```

### Imports

```text
ImportJob
ImportRow
ImportReport
```

### Paiements

```text
Payment
PaymentAttempt
PaymentWebhookEvent
```

## Contraintes

- quantité supérieure ou égale à zéro;
- seuil supérieur ou égal à zéro;
- prix strictement positif;
- unicité par officine et produit;
- unicité DCI, dosage et forme dans le catalogue central;
- stock synchronisé avec les mouvements;
- une réservation ne peut pas dépasser le stock disponible.

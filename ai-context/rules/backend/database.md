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

- Prisma ORM 8; le contrat source est `prisma/schema.prisma`.
- Après un changement de schéma, émettre le contrat, planifier une migration, puis appliquer le plan:
  `npm run db:contract`, `npm run db:plan -- --name <change>`, `npm run db:migrate`.
- Vérifier l'état avec `npm run db:verify`.
- Ne pas modifier à la main le contrat généré sous `src/prisma/`.
- Aucun changement manuel de base en production.
- Nommage explicite des relations et index définis dans le schéma.
- Identifiants UUID et dates UTC.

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

Le stock doit distinguer quantité physique (`quantityOnHand`) et quantité réservée (`quantityReserved`). La quantité disponible à la réservation est calculée comme leur différence; elle ne doit pas être stockée séparément sans stratégie de cohérence explicite.

Exemple: pour `quantityOnHand = 10` et `quantityReserved = 2`, l'officine possède physiquement 10 unités, dont 2 sont promises à des patients; 8 unités restent disponibles à la réservation. Après la remise des 2 unités, le stock physique devient 8 et le stock réservé devient 0.

Ne pas présenter un nombre non qualifié comme « stock » lorsque l'écran doit distinguer les unités physiques des unités disponibles.

### Réservations

```text
Reservation
ReservationItem
PickupCode
ReservationStatusHistory
```

Une réservation doit conserver son échéance de retrait (`expiresAt`) et un état `EXPIRED`. Le job d'expiration libère la quantité réservée sans modifier la quantité physique.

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

- quantité physique supérieure ou égale à zéro;
- quantité réservée supérieure ou égale à zéro et inférieure ou égale à la quantité physique;
- quantité disponible calculée comme quantité physique moins quantité réservée;
- seuil supérieur ou égal à zéro;
- prix strictement positif;
- unicité par officine et produit;
- unicité DCI, dosage et forme dans le catalogue central;
- stock physique synchronisé avec les mouvements;
- une réservation ne peut pas dépasser le stock disponible.
- une réservation expirée ne peut pas être remise;
- l'expiration et la libération de stock réservé sont atomiques et idempotentes.

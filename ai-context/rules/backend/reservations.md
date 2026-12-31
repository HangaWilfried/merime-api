# Reservation and Stock Rules

## Réservation

Une réservation doit être créée uniquement lorsque:

- le patient est authentifié;
- le médicament est disponible;
- l'officine existe;
- l'offre appartient à l'officine;
- le stock est suffisant;
- les données de prescription sont valides si nécessaires.

La maquette de confirmation indique « À régler au comptoir ». Le règlement de la réservation ne passe donc pas par le paiement Mobile Money de 100 FCFA, qui sert uniquement à débloquer les résultats de recherche.

La réservation doit être rattachée au compte patient authentifié pour apparaître dans son historique. Le parcours invité est limité à la consultation et au déblocage des résultats; il ne permet pas de confirmer une réservation.

Ne pas ajouter d'OTP de réservation, de compte invité ou de lien magique de suivi au MVP.

## Atomicité

À la création d'une réservation, réserver atomiquement la quantité demandée sans décrémenter le stock physique.

- `quantityOnHand`: quantité physiquement présente dans l'officine;
- `quantityReserved`: quantité allouée aux réservations non remises;
- quantité disponible: `quantityOnHand - quantityReserved`.

Exemple: 10 unités physiques dont 2 réservées signifient 8 unités encore réservables. Les 10 unités restent physiquement dans l'officine jusqu'à la remise.

À la création de la réservation et du code de retrait, définir une échéance de deux heures. Ce délai commence avec la réservation; il s'agit du temps accordé au patient pour se présenter à la pharmacie, retirer le produit et payer au comptoir. Ce n'est pas la durée du pass payant qui débloque les résultats.

La création doit vérifier que la quantité disponible est suffisante, puis augmenter `quantityReserved` et créer la réservation dans la même transaction. Une réservation « À confirmer » compte donc déjà dans la quantité indisponible aux autres patients.

Quand l'officine marque une réservation « Indisponible », libérer sa quantité réservée atomiquement. Lors de « Confirmer la remise », avant l'échéance, diminuer `quantityOnHand` et `quantityReserved` dans la même transaction et enregistrer le mouvement de stock. Une remise ne peut être confirmée qu'une fois.

À l'échéance, si la remise n'a pas été confirmée, passer la réservation à l'état `EXPIRED` et libérer `quantityReserved` atomiquement. L'expiration ne doit jamais décrémenter `quantityOnHand`.

Le compte à rebours affiché dans l'écran de retrait représente cette échéance de deux heures. L'état nommé « Pass expiré » dans la maquette doit être traité comme une réservation expirée; il ne représente pas l'expiration du paiement de déblocage des résultats.

Un processus concurrent ne doit jamais pouvoir réserver plus que la quantité disponible.

Mécanismes possibles:

- verrou pessimiste sur le stock;
- mise à jour conditionnelle atomique;
- vérification après verrou;
- job d'expiration idempotent qui vérifie le statut et l'échéance en base.

## Retrait

Le retrait doit:

- vérifier le code temporaire;
- vérifier son expiration;
- vérifier l'officine;
- vérifier l'utilisateur autorisé;
- refuser la remise si la réservation est expirée;
- convertir la quantité réservée en sortie physique de stock;
- conserver un événement d'audit;
- empêcher une deuxième utilisation.

## Annulation

Une annulation doit:

- libérer la quantité réservée sans modifier le stock physique;
- ne libérer une quantité réservée qu'une fois;
- vérifier l'état actuel;
- produire l'événement de stock correspondant;
- empêcher les restaurations répétées;
- conserver l'historique.

# Authentication and Authorization

## Authentification

Choisir une solution entre:

- sessions sécurisées;
- cookies HTTPOnly;
- OAuth2/OIDC;
- JWT courte durée avec rafraîchissement sécurisé.

Ne pas stocker un token d'accès dans localStorage ou sessionStorage.

## Rôles

Les rôles principaux sont:

- `patient`
- `pharmacy_owner`
- `pharmacist`
- `pharmacy_employee`
- `admin`

Un utilisateur peut appartenir à plusieurs officines.

Ne pas utiliser uniquement un champ `role` global.

## Permissions

Une autorisation doit vérifier:

- l'utilisateur authentifié;
- la ressource;
- l'action;
- l'officine;
- le rôle dans cette officine;
- le statut de l'officine.

Exemple:

```text
peut_modifier_stock(user, pharmacy, inventoryItem)
```

## OTP

- TTL court;
- tentative maximale;
- invalidation après utilisation;
- limitation par utilisateur et adresse;
- pas de logging du code;
- audit des tentatives répétées.

## Guards

- `AuthenticationGuard`
- `RolesGuard`
- `PharmacyAccessGuard`
- `AdminGuard`
- `ResourceOwnershipGuard`

Ne jamais décider des rôles avec des claims frontend.

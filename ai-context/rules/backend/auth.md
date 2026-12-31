# Authentication and Authorization

## Périmètre MVP d'après les maquettes

- La recherche et la consultation des pharmacies sont des parcours publics.
- Le déblocage des résultats coûte 100 FCFA via MTN Mobile Money ou Orange Money; la maquette de paiement ne présente pas d'étape de connexion ou de création de compte. Ne pas imposer un compte pour ce paiement.
- L'authentification de compte suit les écrans fournis: téléphone et mot de passe pour la connexion; nom, téléphone, ville, quartier et mot de passe pour l'inscription.
- L'écran « Mes réservations — Non connecté » demande explicitement de se connecter ou de créer un compte pour consulter ses réservations.
- La création d'une réservation patient exige un compte authentifié; l'historique est rattaché à ce compte.
- L'écran de confirmation de réservation indique un paiement au comptoir. Ne pas ajouter de paiement Mobile Money à cette réservation.
- Les maquettes ne montrent ni compte invité, ni OTP à la réservation, ni lien magique de suivi. Ne pas ajouter ces parcours ou une entité de profil invité au MVP.
- Un visiteur peut parcourir la recherche et payer le déblocage des résultats sans créer de compte, mais il doit se connecter ou s'inscrire avant de confirmer une réservation.

## Authentification

- La connexion utilise le téléphone au format international E.164 et le mot de passe.
- Les sessions sont opaques, stockées en base sous forme de hash SHA-256 et transportées dans un cookie `HttpOnly`, `SameSite=Strict`, `Secure` en production.
- La durée de session MVP est de sept jours; la déconnexion révoque la session côté serveur.
- Le client web envoie les cookies avec `credentials: include`; l'API n'autorise que l'origine configurée dans `FRONTEND_ORIGIN`.
- Ne pas ajouter de fournisseur OAuth externe sans besoin produit confirmé.
- Ne pas stocker un token d'accès dans localStorage ou sessionStorage.
- Un paiement Mobile Money de déblocage de résultats peut être initié sans compte utilisateur; il ne doit pas créer implicitement un compte.

## Rôles

Les rôles principaux sont:

- `ADMIN` est un rôle global réservé à l'administration de la plateforme.
- `USER` est le compte normal par défaut; être pharmacien n'est pas un rôle global.
- Les accès aux officines appartiennent à une adhésion utilisateur-officine.
- Les permissions d'un gérant sont accordées par officine et peuvent varier entre ses officines.

Un utilisateur normal peut appartenir à plusieurs officines. Ne pas représenter un gérant comme un rôle global ni accorder des permissions d'officine à partir d'une déclaration frontend.

L'userinfo de session expose le rôle global et, lorsque le modèle d'adhésion sera en place, les officines et permissions accessibles à cet utilisateur.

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

## Profil du compte

- `GET /api/v1/users/me` et `PATCH /api/v1/users/me` exposent uniquement le profil de la session courante.
- Les champs modifiables sont le nom, le téléphone, l'e-mail, la ville et le quartier.
- Le rôle global est retourné en lecture seule et ne peut pas être modifié via le profil.
- Les photos de profil restent hors périmètre tant qu'un stockage de fichiers n'est pas configuré.

## OTP

- TTL court;
- tentative maximale;
- invalidation après utilisation;
- limitation par utilisateur et adresse;
- pas de logging du code;
- audit des tentatives répétées.
- Utiliser l'OTP uniquement dans les parcours de compte explicitement prévus par les maquettes, comme la vérification d'inscription ou la récupération du mot de passe.
- Ne pas ajouter d'OTP de paiement ou de réservation si la passerelle ou une future maquette ne le demande pas.

## Contrat API

- L'API publie le contrat OpenAPI sous `/api/v1/openapi.json`.
- Le frontend synchronise ce contrat puis génère ses opérations et types avec Hey API.
- Ne pas redéfinir manuellement les types de requête/réponse générés côté frontend.

## Guards

- `AuthenticationGuard`
- `RolesGuard`
- `PharmacyAccessGuard`
- `AdminGuard`
- `ResourceOwnershipGuard`

Ne jamais décider des rôles avec des claims frontend.

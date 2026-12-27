# Error Handling

## Format HTTP

Utiliser un format stable:

```json
{
  "code": "INVENTORY_QUANTITY_NEGATIVE",
  "message": "La quantité doit être supérieure ou égale à zéro",
  "details": {}
}
```

## Codes

- préfixer par le domaine;
- conserver un code stable;
- ne pas exposer les détails SQL;
- ne pas changer un code sans migration API;
- mapper les erreurs de base vers des erreurs métier.

Exemples:

```text
AUTH_OTP_EXPIRED
RESERVATION_STOCK_INSUFFICIENT
PAYMENT_WEBHOOK_INVALID
IMPORT_FILE_TOO_LARGE
IMPORT_ROW_INVALID
PHARMACY_PENDING_VERIFICATION
```

## HTTP

- `400`: entrée invalide;
- `401`: authentification absente ou invalide;
- `403`: accès interdit;
- `404`: ressource introuvable;
- `409`: conflit métier;
- `422`: règle métier non satisfaisante;
- `429`: quota dépassé;
- `500`: erreur interne sans détail sensible.

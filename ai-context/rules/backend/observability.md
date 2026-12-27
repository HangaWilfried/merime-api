# Observability

## Logging

- JSON structuré;
- niveau d'erreur;
- identifiant de corrélation;
- utilisateur interne;
- officine;
- identifiant de job;
- temps d'exécution.

Ne pas enregistrer les secrets ou données médicales inutiles.

## Metrics

Mesurer:

- latence API;
- taux d'erreur;
- jobs en attente;
- jobs échoués;
- durée d'import;
- réservations échouées;
- paiements en attente;
- webhook duplicés;
- utilisation Redis;
- utilisation PostgreSQL.

## Healthchecks

Fournir:

- `/health/live`
- `/health/ready`
- PostgreSQL;
- Redis;
- stockage objet;
- passerelles de paiement si disponibles.

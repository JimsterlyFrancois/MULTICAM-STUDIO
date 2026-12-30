# MULTICAM STUDIO

Application de régie multicaméra construite avec React, TanStack Start et Cloudflare.

## Infrastructure
- Workers : application et API.
- D1 : comptes, sessions, participants, signaux et métadonnées.
- R2 : médias et enregistrements distants.
- Durable Objects : coordination des salles.
- WebRTC : transport audio/vidéo entre appareils.

Créer une base D1 nommée `multicam-studio-db` et un bucket R2 nommé `multicam-studio-media`, puis remplacer l'identifiant D1 fictif dans `wrangler.jsonc`. Appliquer les migrations avec `npx wrangler d1 migrations apply multicam-studio-db --local`.

Les comptes Base44 ne sont pas transférables : chaque utilisateur doit créer un nouveau mot de passe. La récupération par e-mail nécessitera une liaison Email Workers et un expéditeur vérifié.

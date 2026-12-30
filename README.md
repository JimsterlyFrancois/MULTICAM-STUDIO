# MULTICAM STUDIO

Application de régie multicaméra construite avec React, TanStack Start et Cloudflare.

## Infrastructure
- Workers : application et API.
- D1 : comptes, sessions, participants, signaux et métadonnées.
- R2 : médias et enregistrements distants.
- Durable Objects : coordination des salles.
- WebRTC : transport audio/vidéo entre appareils.

La base D1 `multicam-studio-db` est créée dans le compte Cloudflare. Appliquer le schéma localement avec `npx wrangler d1 migrations apply multicam-studio-db --local`, puis à distance avec `npx wrangler d1 migrations apply multicam-studio-db --remote`. R2 n'est pas encore activé sur le compte : les enregistrements restent donc locaux jusqu'à l'activation de R2 et la création du bucket `multicam-studio-media`.

Les comptes Base44 ne sont pas transférables : chaque utilisateur doit créer un nouveau mot de passe. La récupération par e-mail nécessitera une liaison Email Workers et un expéditeur vérifié.

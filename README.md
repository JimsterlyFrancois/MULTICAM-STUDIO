# MULTICAM STUDIO

Application de régie multicaméra conçue selon un modèle **offline-first**.

## Cahier des charges corrigé

- Le lancement, la création d'une session, le jumelage local, la prévisualisation, le changement de caméra, l'enregistrement, la lecture et l'export doivent fonctionner sans accès Internet.
- Le PC Windows est la régie et l'hôte du réseau local. Il affiche un QR code et un code court ; les téléphones rejoignent la session via le même Wi-Fi ou le point d'accès du PC.
- Jusqu'à cinq téléphones peuvent fournir des sources caméra. Un téléphone supplémentaire peut servir de contrôleur/modérateur si cette fonction est activée.
- La caméra intégrée du PC est facultative, désactivée par défaut et ne doit jamais être demandée au démarrage. Le PC peut réaliser toute la production avec les seules caméras des téléphones.
- Les téléphones ne transmettent leur caméra et leur microphone qu'après autorisation explicite et action de démarrage.
- L'enregistrement principal est sauvegardé localement sur le PC. Les métadonnées, réglages, sessions et bibliothèque locale doivent rester accessibles hors ligne.
- Internet n'est requis que pour les fonctions qui en ont besoin : diffusion vers YouTube/Facebook/RTMP/RTMPS, synchronisation cloud et sauvegarde distante. Une perte d'Internet ne doit pas arrêter l'enregistrement local.
- Les échanges caméra-régie doivent utiliser un canal de signalisation sur le réseau local et WebRTC en pair-à-pair. Aucun serveur STUN/TURN Internet ne doit être requis pour le fonctionnement sur le même réseau.
- Le logiciel doit être distribué comme installateur Windows (.exe) et application Android (.apk), avec ses ressources essentielles embarquées. L'application ne doit pas dépendre d'une page web hébergée pour démarrer.

## Architecture cible

1. **Windows EXE** : interface de régie, service hôte LAN, découverte/adresse locale, QR code, stockage local des productions et serveur de signalisation.
2. **Android APK** : interface caméra native, permissions caméra/micro, jumelage par QR/code, transmission WebRTC locale et cache des réglages.
3. **Réseau local** : Wi-Fi existant ou point d'accès/hotspot. Le PC et les téléphones doivent être sur le même réseau. Aucun accès Internet nécessaire pour cette étape.
4. **Cloudflare** : couche cloud facultative pour synchronisation, comptes en ligne et sauvegardes distantes ; elle ne doit pas être un prérequis au démarrage ou au tournage local.
5. **Diffusion** : sortie RTMP/RTMPS vers les plateformes lorsque l'ordinateur dispose d'une connexion Internet. L'enregistrement local reste indépendant de cette connexion.

## Règles d'interface et de design

- Conserver strictement la palette, les variables CSS, les polices, les composants, les espacements et l'identité visuelle du projet Base44 exporté.
- Ne pas modifier les couleurs dans `src/index.css` ou `tailwind.config.js`.
- La caméra PC est signalée comme facultative et reste désactivée au premier lancement.
- Afficher clairement les états « Hors ligne », « Réseau local connecté » et « Internet disponible » sans confondre réseau local et Internet.

## État technique constaté dans l'export Base44

- La bibliothèque IndexedDB stocke actuellement les blobs vidéo, mais les sessions, participants, signaux et métadonnées passent encore par des appels serveur.
- Le signal WebRTC utilise actuellement une signalisation serveur et doit être remplacé par le serveur LAN pour le mode sans Internet. Le jumelage et la création de session Android dépendent donc encore du service en ligne.
- Le paquet Windows EXE est configuré par GitHub Actions. Le paquet Android dispose maintenant d'une configuration Capacitor et d'un workflow de génération APK ; le binaire doit encore être produit et testé sur appareil.
- La caméra locale du réalisateur était activée par défaut ; ce comportement est corrigé dans cette mise à jour.
- L'interface Android ouvre directement l'espace caméra et réduit la navigation à cet espace. Le bundle de l'application est embarqué dans l'APK ; l'écran de jumelage et les appels de session utilisent encore les API cloud. Le jumelage LAN sans Internet, le mode modérateur, l'accès média en arrière-plan et le vrai fonctionnement offline-first restent à implémenter/tester. L'APK de cette étape sert à valider l'installation et l'interface Android, pas encore à produire un direct local autonome.

## Infrastructure cloud déjà préparée

La base D1 `multicam-studio-db` existe dans le compte Cloudflare. Elle reste une ressource cloud optionnelle dans l'architecture cible. R2 n'est pas encore activé sur le compte.

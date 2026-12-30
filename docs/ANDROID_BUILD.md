# Build Android — MULTICAM STUDIO

## Ce que produit le workflow

Le workflow `.github/workflows/android-build.yml` génère un APK Android **debug** avec Capacitor 7, Node.js 22 et Java 21. Le bundle web est pré-rendu puis embarqué dans l'application : l'ouverture de l'interface ne dépend pas d'une page hébergée.

L'identifiant Android est `ht.multicam.studio`. L'application s'ouvre directement dans l'espace caméra et sa navigation Android est réduite à cet espace. Les couleurs et les styles partagés ne sont pas modifiés.

## Lancer le build

1. Ouvrir l'onglet [Actions](https://github.com/JimsterlyFrancois/MULTICAM-STUDIO/actions).
2. Sélectionner **MULTICAM STUDIO - Android APK**.
3. Cliquer sur **Run workflow** et choisir `migration/cloudflare-native`.
4. Attendre la réussite de toutes les étapes.
5. Ouvrir le run terminé, puis télécharger l'artefact **MULTICAM-STUDIO-Android-APK**.
6. Extraire le ZIP et installer `app-debug.apk` sur Android.

Le workflow se lance aussi automatiquement après les modifications des fichiers suivis sur la branche.

## Limites fonctionnelles à ce stade

- Le bundle d'interface est local et peut s'ouvrir sans télécharger une page web.
- Les appels d'authentification, de création/recherche de session et de signalisation WebRTC utilisent encore le backend Cloudflare.
- La caméra et le microphone sont déclarés dans le manifeste Android ; l'autorisation effective doit être vérifiée sur un vrai téléphone.
- Le jumelage direct PC-téléphone sur réseau local sans Internet n'est pas encore implémenté.
- Le mode modérateur Android n'est pas encore implémenté.
- Le direct RTMP/YouTube/Facebook dépendra d'Internet sur le PC.
- Cet APK debug n'est pas une version Play Store signée pour publication.

**Ne pas présenter ce build comme la version offline-first complète.** Il valide d'abord le packaging Android, l'ouverture locale et le test des autorisations sur appareil.

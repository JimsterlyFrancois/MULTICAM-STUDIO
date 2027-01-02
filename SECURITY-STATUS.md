# Avis de sécurité — MULTICAM STUDIO pour Windows

**Statut : NON APPROUVÉ POUR INSTALLATION OU DISTRIBUTION PUBLIQUE**

Au 31 décembre 2026, aucun installateur Windows signé et validé n’est encore disponible. Les anciens artefacts restent retirés et ne doivent pas être utilisés :

- Run 52995899663 — commit 633ab3c — artefact 18341729687
- Run 52995746398 — commit 70040dd — artefact 18343510288
- Run 52995562480 — commit 67c5f1e — artefact 18342163316
- Run 52995263915 — commit e96b6c9 — artefact 18342711175

L’installateur du run 52995899663 avait une signature Authenticode absente. Cela ne prouve pas une infection, mais ne permet pas de certifier son origine ni son intégrité. Aucun verdict antivirus complet indépendant n’a été établi pour cet ancien fichier.

## Mesures maintenant présentes sur migration/cloudflare-native

- Le paquet Windows embarque un service local pour les sessions, les participants, les données de production et la signalisation WebRTC. Il n’utilise plus une simple interface statique comme unique couche applicative.
- Les métadonnées locales et la clé de jumelage sont protégées avec Electron SafeStorage ; le lancement est refusé lorsque le stockage sécurisé n’est pas disponible.
- Le service local est limité à l’interface sur localhost et à une API LAN protégée par une clé secrète aléatoire propre à l’installation. Les requêtes sont également limitées aux adresses IPv4 privées ou à la boucle locale.
- Les téléphones Android peuvent saisir l’adresse IPv4 privée du PC et la clé de jumelage. Un endpoint de santé authentifié vérifie cette clé avant l’accès à une session. Les appareils doivent partager le même réseau local de confiance. Le transport utilise actuellement HTTP : la clé partagée peut être observée sur un réseau non fiable. Le pare-feu Windows doit autoriser uniquement les réseaux privés. Le jumelage QR n’est pas encore implémenté.
- Un bouton de mise à jour est ajouté. Windows vérifie la publication GitHub, vérifie SHA-256 puis lance le nouvel installateur ; Android ouvre la publication APK et requiert la confirmation d’installation du système.
- Les vidéos sont stockées dans la bibliothèque IndexedDB du profil local ; elles ne sont pas encore chiffrées par SafeStorage. Il faut protéger le compte Windows et activer le chiffrement du disque pour limiter l’accès aux fichiers du profil.
- Les routes locales n’activent pas le stockage cloud ; les données cloud restent une option distincte.
- Les dépendances sont verrouillées dans package-lock.json ; l’audit des dépendances est exécuté dans les workflows.
- Le workflow Windows de validation construit un paquet de test, lance Microsoft Defender et supprime le paquet sans publier d’artefact.
- Le build Windows de candidat produit un installateur non signé, scanné par Defender et conservé comme artefact de test uniquement. Le workflow de publication par tag refuse de publier sans certificat Authenticode valide (WINDOWS_CERTIFICATE_BASE64 / WINDOWS_CERTIFICATE_PASSWORD), audit et scan Defender.
- La publication Android de mise à jour exige un keystore stable protégé par secrets GitHub ; le build APK debug courant ne garantit pas une mise à jour en place entre runners CI différents.

## Limites qui empêchent encore la distribution comme version finale

- La connexion vidéo et audio WebRTC doit être testée sur de vrais appareils Windows et Android, sur le même Wi-Fi et avec plusieurs caméras.
- Le comportement de la caméra, du microphone, de l’enregistrement, de la lecture et de l’export doit être testé en conditions réelles.
- Le jumelage QR et le mode modérateur ne sont pas terminés.
- Le panneau RTMP actuel enregistre une URL et une clé, mais ne publie pas de flux. L’encodeur et les intégrations de diffusion YouTube/Facebook ne sont pas encore fournis.
- Aucune diffusion en direct distante n’a été validée.
- Un certificat Authenticode de confiance doit être configuré comme secrets GitHub Actions : WINDOWS_CERTIFICATE_BASE64 et WINDOWS_CERTIFICATE_PASSWORD. Un keystore Android stable doit aussi être configuré : ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS et ANDROID_KEY_PASSWORD. Ne jamais placer un certificat PFX, une clé privée, un keystore ou leurs mots de passe dans le dépôt ou une conversation.
- Les changements actuels restent sur la branche migration/cloudflare-native ; ils ne sont pas fusionnés dans main.

## Conclusion

Les contrôles et l’architecture locale ont été renforcés, mais cette branche n’est pas une version finale approuvée. Ne pas installer ni redistribuer les anciens fichiers EXE. La publication ne doit être activée qu’après les validations matérielles, la correction des fonctions restantes et une signature numérique vérifiable.
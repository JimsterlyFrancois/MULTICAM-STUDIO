# MULTICAM STUDIO

Application de régie multicaméra conçue selon un modèle **offline-first** : un PC Windows dirige la production et jusqu'à quatre téléphones Android peuvent fournir des caméras sur le même réseau local.

## Fonctionnement local actuellement intégré

- Le démarrage de la version Windows ne nécessite pas de compte utilisateur ni d’accès Internet.
- Le PC embarque une interface Electron et un service local pour les sessions, les participants, les commandes de régie et la signalisation WebRTC.
- Les sessions et métadonnées locales sont conservées dans le dossier privé de l’application et chiffrées avec le stockage sécurisé du système via Electron SafeStorage. Le démarrage échoue si ce chiffrement n'est pas disponible.
- La clé de jumelage LAN est propre à chaque installation et conservée chiffrée. Elle est affichée sur le PC et doit être gardée confidentielle.
- Le téléphone Android doit être sur le même réseau Wi-Fi que le PC. Le jumelage actuel se fait avec l’adresse IPv4 privée du PC, la clé privée et le code de session. Le transport local utilise actuellement HTTP : utiliser uniquement un Wi-Fi privé chiffré et de confiance, jamais un réseau public ou partagé avec des inconnus. Dans le pare-feu Windows, autoriser uniquement les réseaux privés, jamais les réseaux publics.
- Les flux caméra et microphone ne doivent commencer qu’après autorisation explicite dans Android.
- Les vidéos enregistrées sont conservées dans la bibliothèque locale IndexedDB du profil de l’application. Cette bibliothèque n’utilise pas actuellement le chiffrement SafeStorage du service local ; protéger l’accès au compte Windows et activer le chiffrement du disque reste donc important.
- Le mode local ne permet pas de créer un compte MULTICAM STUDIO. Les comptes et les services Cloudflare sont réservés au mode en ligne lorsqu’ils sont activés.

## Limites fonctionnelles à ne pas confondre avec les fonctions terminées

- Le jumelage par QR code n’est pas encore implémenté : l’adresse IP et la clé sont saisies manuellement.
- Le serveur LAN et la signalisation WebRTC sont intégrés dans le code, mais la connexion vidéo/audio entre PC et téléphones doit encore être validée physiquement sur Windows et Android, avec plusieurs appareils et différents routeurs/points d’accès.
- Aucun serveur STUN/TURN n’est configuré. Le fonctionnement visé est sur le même réseau local ; le passage entre réseaux différents n’est pas garanti.
- Le panneau RTMP permet actuellement d’enregistrer l’adresse du serveur et la clé de diffusion, mais il ne publie pas encore un flux. L’envoi réel vers YouTube, Facebook Live ou un autre service nécessite encore l’intégration d’un encodeur et des tests de diffusion.
- Les vidéos locales ne sont pas synchronisées automatiquement avec le cloud ; le transfert cloud reste une fonction distincte.
- Le mode modérateur sur téléphone supplémentaire et la gestion complète d’un direct à distance doivent encore être validés.

## Distribution et sécurité

- Le workflow Android utilise le fichier package-lock.json, installe les dépendances verrouillées et exécute l’audit npm avant le build.
- Le workflow Windows est volontairement bloqué tant que les contrôles de sécurité, l’analyse Microsoft Defender et une signature Authenticode valide ne sont pas satisfaits.
- Le certificat de signature Windows doit être fourni par l’intermédiaire des secrets GitHub Actions WINDOWS_CERTIFICATE_BASE64 et WINDOWS_CERTIFICATE_PASSWORD. Ne jamais envoyer le fichier PFX ou son mot de passe dans une conversation ou un commit.
- Aucun ancien installateur Windows non signé ne doit être installé ou redistribué.
- Les modifications actuelles sont sur la branche migration/cloudflare-native. Elles ne sont pas encore fusionnées dans main.

## Développer et générer

Version Node.js prise en charge : 22.x.

```bash
npm ci
npm run build
```

Build Android (APK de débogage) : workflow GitHub Actions MULTICAM STUDIO - Android APK.

Build Windows : workflow GitHub Actions MULTICAM STUDIO - Windows EXE, uniquement après configuration de l’approbation de publication et du certificat Authenticode.

## Cahier des charges

Conserver la palette, les polices, les composants et l’identité visuelle existante. La caméra intégrée du PC reste facultative et désactivée par défaut. Une perte d’Internet ne doit pas arrêter une production locale. La diffusion distante vers une plateforme doit être séparée de l’enregistrement local.
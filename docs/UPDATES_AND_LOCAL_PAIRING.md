# MULTICAM STUDIO — mises à jour et connexion locale

## Connexion Android ↔ Windows

Le PC Windows démarre le service local sur le port TCP 43117 et affiche ses adresses IPv4 privées ainsi que sa clé de liaison. Le téléphone et le PC doivent être sur le même Wi-Fi ou le même hotspot.

Sur Android, renseigner l'adresse locale du PC, la clé de liaison et le code de session. L'application valide d'abord le point de contrôle local /api/health avec la clé privée ; elle n'enregistre la connexion qu'après une réponse valide.

Le pare-feu Windows doit autoriser MULTICAM STUDIO sur les réseaux privés. Ne publiez jamais la clé de liaison. Le port 43117 ne doit pas être redirigé vers Internet.

## Bouton « Mise à jour »

Le bouton est disponible dans la barre de navigation.

- Windows : vérifie la dernière version stable GitHub, télécharge l'installateur depuis la publication officielle, vérifie son SHA-256, puis lance l'installation silencieuse. Le répertoire de données utilisateur Electron n'est pas supprimé.
- Android : vérifie la dernière publication et ouvre sa page lorsqu'un APK plus récent est disponible. Android demande de confirmer l'installation. Un APK installé hors Play Store ne peut pas être remplacé silencieusement.
- Web : ouvre la page de publication.

Les mises à jour Windows nécessitent une publication GitHub contenant l'installateur .exe et SHA256SUMS.txt. Les publications de tag sont construites par .github/workflows/publish-release.yml.

## Signature Android requise pour les mises à jour en place

Une mise à jour APK doit être signée avec le même certificat que l'APK déjà installé. Le build Android ordinaire de validation produit un APK debug ; il sert aux essais et ne garantit pas une mise à jour en place entre des runners CI différents.

Avant de publier une version stable, configurer dans GitHub → Settings → Secrets and variables → Actions les secrets suivants :

- ANDROID_KEYSTORE_BASE64 : keystore de publication encodé en Base64.
- ANDROID_KEYSTORE_PASSWORD : mot de passe du keystore.
- ANDROID_KEY_ALIAS : alias de la clé.
- ANDROID_KEY_PASSWORD : mot de passe de la clé.
- WINDOWS_CERTIFICATE_BASE64 : certificat de signature Authenticode PFX encodé en Base64.
- WINDOWS_CERTIFICATE_PASSWORD : mot de passe du certificat PFX.

Conserver une copie sécurisée du keystore et du certificat. Ne jamais les committer dans le dépôt ou les partager dans une conversation. Chaque APK suivant doit utiliser le même keystore ; chaque EXE publié doit avoir une signature Authenticode vérifiée. Le workflow de publication refuse de publier si les secrets Android ou Windows manquent.

Pour publier une version, mettre à jour version dans package.json, synchroniser la version dans package-lock.json, pousser les changements, puis créer un tag correspondant, par exemple v1.0.1. Le workflow crée la publication Windows et l'APK Android signé.

## Validation requise

La réussite d'un build ne prouve pas le fonctionnement physique du flux caméra. Avant une diffusion réelle, tester au minimum un PC Windows et un téléphone Android sur le même réseau : détection de l'adresse, validation de la clé, entrée dans une session, transmission vidéo, audio, commandes caméra et reconnexion après interruption Wi-Fi.

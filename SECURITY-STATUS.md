# Avis de sécurité — MULTICAM STUDIO pour Windows

**Statut : RETIRÉ — NE PAS INSTALLER NI DISTRIBUER**

Au 31 décembre 2026, aucun installateur Windows de ce dépôt n'est approuvé pour une utilisation publique.

Les artefacts Windows produits par les exécutions GitHub Actions antérieures à l'activation du contrôle de sécurité doivent être considérés comme non fiables, notamment :

- Run 52995899663 — commit 633ab3c — artefact 18341729687
- Run 52995746398 — commit 70040dd — artefact 18343510288
- Run 52995562480 — commit 67c5f1e — artefact 18342163316
- Run 52995263915 — commit e96b6c9 — artefact 18342711175

L'examen statique de l'installateur du run 52995899663 a confirmé qu'il s'agit d'un installateur NSIS non signé numériquement (absence de table de certificat Authenticode). Ce constat ne prouve pas la présence d'un logiciel malveillant, mais ne permet pas non plus de certifier le fichier. Aucun verdict antivirus indépendant complet n'a été obtenu.

Autres blocages identifiés dans le projet au moment de cette revue :

- aucun `package-lock.json` n'était présent ; les dépendances n'étaient donc pas verrouillées pour des builds reproductibles ;
- la version Windows embarquait les fichiers statiques de l'interface, mais pas le serveur API/D1 nécessaire aux sessions et à la persistance ;
- la route d'envoi de fichiers cloud acceptait auparavant des téléversements sans compte authentifié.

Mesures appliquées au dépôt :

- génération Windows automatique désactivée ;
- publication soumise à une approbation explicite ;
- les futures publications exigent un fichier de verrouillage, un audit des dépendances, un scan Microsoft Defender et une signature Authenticode valide ;
- les routes API de données et d'authentification rejettent les requêtes inter-origines ;
- les téléversements cloud sont réservés aux comptes authentifiés et aux fichiers MP4/WebM de 1 Go maximum ;
- le serveur local Electron n'accepte plus que GET/HEAD et les navigations externes de la fenêtre sont bloquées.

**Ne pas réutiliser un artefact Windows existant.** Une nouvelle version ne pourra être approuvée qu'après correction de l'architecture locale, tests sur une machine Windows isolée, analyse antivirus et signature numérique vérifiable.

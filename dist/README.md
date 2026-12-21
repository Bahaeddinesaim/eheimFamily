# EHEIM Family

Site statique de la communauté des étudiants et lauréats d’EHEIM Oujda, anciennement EHEI Oujda. Trois espaces : accueil, annuaire des clubs, préparation aux entretiens IT. Le module Entretiens conserve 3 514 questions réparties dans 36 sections, avec recherche, filtres, favoris, suivi et simulation.

Aucune dépendance JavaScript, aucun compte visiteur, aucun script de CDN. Utilisation immédiate sur le lien publié. Le chargement des fichiers JSON nécessite une URL HTTP(S) : l’ouverture directe en `file://` n’est plus le mode d’utilisation de cette version multi-pages.

## Structure

| Chemin | Rôle |
| --- | --- |
| `dist/index.html` | Accueil |
| `dist/clubs/index.html` | Annuaire des clubs |
| `dist/entretiens/index.html` | Préparation aux entretiens |
| `dist/shared.js` | Navigation commune, thème, données locales et transfert de progression |
| `dist/site.css` | Identité visuelle commune et responsive |
| `dist/entretiens/app.js`, `dist/entretiens/style.css` | Interface des entretiens |
| `public/data/clubs.json` | Source unique de l’annuaire des clubs |
| `public/clubs/` | Logos des clubs à ajouter ou remplacer |
| `dist/data/*.json` | Questions sources par technologie ; `clubs.json` est une copie générée distincte |
| `dist/entretiens/catalog.json` | Catalogue léger généré : sections, compteurs et identifiants |
| `dist/assets/` | Logo EHEIM Family, campus, favicon et image de partage |
| `scripts/build-site.py` | Validation, copie des fichiers publics et génération des métadonnées |
| `scripts/build-data.py` | Validation des questions et génération du catalogue |
| `scripts/package-source.py` | Archive source téléchargeable, sans identité d’hébergement |
| `vercel.json` | Build, routage et en-têtes de sécurité pour Vercel |
| `DEPLOIEMENT.md` | Déploiement Vercel, domaine et mises à jour |

## Travailler en local

Python 3 sert uniquement à construire et prévisualiser les sources, pas à consulter le site publié.

```sh
python3 scripts/build-site.py
python3 -m http.server 8000 --directory dist
```

Ouvrir `http://localhost:8000/`. Pour reconstruire l’archive source après modification :

```sh
python3 scripts/package-source.py
```

Ne pas modifier à la main le catalogue, les copies des fichiers publics ni le ZIP. Les chemins du site partent de la racine ; déployer à la racine d’un domaine ou d’un sous-domaine, pas dans un sous-répertoire GitHub Pages.

## Ajouter ou modifier un club

Éditer uniquement `public/data/clubs.json` pour les informations du club. Conserver un identifiant unique et stable. Chaque fiche possède un nom, une catégorie, une description, un compte Instagram, une URL Instagram et un chemin de logo ; un site web peut être fourni. Copier la structure d’une fiche existante, puis modifier ses valeurs. Utiliser des liens HTTPS. Les catégories de filtre sont déduites des données.

Pour le visuel, déposer le logo dans `public/clubs/`, puis indiquer son chemin `/public/clubs/nom-du-club.webp` dans la fiche. Le build copie ce dossier dans le site déployé. Une image absente ou illisible laisse place au monogramme du club, sans casser la fiche.

### Fichiers de logos attendus

| Club | Fichier à déposer ou remplacer |
| --- | --- |
| Beyond Engineering Club | `public/clubs/beyond-engineering.webp` |
| Club Sportif EHEIM | `public/clubs/club-sportif.webp` |
| CPM | `public/clubs/cpm.webp` |
| Nexus Club | `public/clubs/nexus.webp` |
| AI Club | `public/clubs/ai-club.webp` |
| Rotaract EHEIO | `public/clubs/rotaract.webp` |
| BDE EHEIM Leaders | `public/clubs/bde.webp` |
| Aura Events | `public/clubs/aura-events.webp` |

Les recadrages tirés des captures sont utilisables comme versions provisoires. Remplacer ces fichiers par les originaux haute définition si disponibles, en conservant les noms ci-dessus. Le repli typographique reste prévu même lorsqu’un logo est livré.

## Ajouter ou modifier une question

Éditer le fichier de la technologie concernée dans `dist/data/`. Ne pas éditer `clubs.json` ici. Une question possède :

- `id` : identifiant stable et unique dans toute la banque, par exemple `python-101` ;
- `level` : `Débutant`, `Intermédiaire` ou `Avancé` ;
- `question` et `answer` : texte brut ;
- `code` et `language` : facultatifs, pour un exemple copiable.

Conserver les identifiants des questions existantes : la progression du visiteur s’y rattache. Le contenu est affiché comme texte ; ne pas insérer de HTML dans les réponses. Après une modification, exécuter `python3 scripts/build-site.py` puis republier. Le module calcule ses compteurs depuis le catalogue généré.

## Ajouter une technologie

Créer `dist/data/ma-technologie.json` en copiant la structure d’un fichier existant : `id`, `title`, `category`, `questions`. Utiliser un identifiant simple ASCII, stable et identique au nom du fichier sans extension, puis ajouter des questions réelles. Le catalogue, les filtres et la navigation seront reconstruits automatiquement. Pour conserver la convention éditoriale de cette livraison, préparer 100 questions et répartir les niveaux en 34 / 33 / 33.

## Données du visiteur et vie privée

Le thème, les questions maîtrisées, les favoris, les filtres et les dernières sections visitées sont enregistrés dans le navigateur, sous la clé `eheim-family-v1`. L’ancienne progression `atelier-v1` peut être reprise par le site lors de la première utilisation. Aucun cookie de préférence n’est nécessaire.

Le panneau de données locales permet d’exporter un JSON, de l’importer sur un autre appareil et de réinitialiser la progression. L’import est contrôlé : taille limitée à 200 Kio, structure attendue, types et valeurs autorisées ; un fichier invalide est rejeté sans modification. Une exportation contient la progression et les préférences, pas un compte utilisateur.

Il n’y a ni authentification applicative, ni pixel publicitaire, ni analytique tierce, ni formulaire de collecte. Le site ne transmet pas la progression à un serveur. L’hébergeur peut toutefois traiter des journaux techniques de requêtes. Les liens Instagram/Nexus ouvrent un service externe avec sa propre politique de confidentialité. Effacer les données du navigateur supprime la progression locale ; changer de domaine, de navigateur ou d’appareil ne la transfère pas automatiquement. Exporter avant une migration de domaine.

## Sécurité et vérifications

`vercel.json` applique sur Vercel une CSP sans scripts ni styles inline autorisés, HSTS, `nosniff`, l’interdiction d’encadrement, une politique de référent et des restrictions d’API sensibles. Aucun secret n’est requis. Les fichiers CSS, JS et images sont servis localement. Les URL externes doivent rester en HTTPS et tous les liens ouvrant un nouvel onglet doivent conserver `rel="noopener noreferrer"`.

Les en-têtes de `vercel.json` ne s’appliquent pas automatiquement à un autre hébergeur : vérifier les réponses HTTP du déploiement réellement utilisé. Un hébergement de prévisualisation peut aussi ajouter ses propres scripts ou règles. Cette configuration réduit les risques ; elle ne constitue pas un audit de sécurité indépendant.

Avant publication : construire les données, vérifier l’absence d’erreurs de syntaxe JavaScript, puis tester navigation mobile, recherche, accordéons, simulation, favoris après rechargement et export/import avec un fichier valide puis invalide. Consulter le guide pour les commandes de contrôle des en-têtes et la page 404.

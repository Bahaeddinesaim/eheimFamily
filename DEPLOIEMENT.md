# Déployer EHEIM Family sur Vercel

Le projet est statique : aucune base de données, aucune clé API et aucun compte visiteur à configurer. Les offres d’hébergement sont soumises aux conditions et quotas de Vercel ; l’achat d’un domaine personnalisé est distinct de l’hébergement.

## 1. Préparer les sources

Décompresser l’archive `eheim-family-source.zip`. Le dossier racine doit contenir `vercel.json`, `README.md`, `scripts/`, `public/` et `dist/`. Ne pas importer uniquement le dossier `dist` : la configuration de sécurité et le script de build sont à la racine du projet.

Si vous modifiez les sources avant publication, construire puis vérifier localement :

```sh
python3 scripts/build-site.py
python3 -m http.server 8000 --directory dist
```

Ouvrir `http://localhost:8000/`, puis visiter `/clubs/`, `/entretiens/` et une adresse inexistante. Le serveur local Python utilise sa propre page d’erreur 404 ; la page `dist/404.html` est celle prévue pour le déploiement Vercel.

## 2. Créer le dépôt GitHub

Créer un dépôt GitHub vide, public ou privé, par exemple `eheim-family`. Pour un dépôt vide sans README initial :

```sh
git init
git add .
git commit -m "Site EHEIM Family"
git branch -M main
git remote add origin https://github.com/VOTRE_COMPTE/eheim-family.git
git push -u origin main
```

Remplacer `VOTRE_COMPTE` par le propriétaire réel du dépôt. L’authentification Git se fait avec les mécanismes GitHub habituels ; ne pas placer un jeton dans le code, les fichiers ou la commande de dépôt distant. Si le projet est déjà dans un dépôt, conserver ce dépôt et sa branche plutôt que relancer `git init`.

## 3. Importer dans Vercel

1. Se connecter à Vercel avec le compte destiné à gérer EHEIM Family.
2. Choisir **Add New → Project**, puis importer le dépôt GitHub `eheim-family` et autoriser l’accès au dépôt voulu.
3. Laisser **Root Directory** à la racine du dépôt.
4. Choisir **Framework Preset : Other**.
5. Vérifier les paramètres : **Build Command : `python3 scripts/build-site.py`**, **Output Directory : `dist`**. Le fichier `vercel.json` déclare déjà ces valeurs. Aucune commande d’installation ni dépendance npm n’est nécessaire.
6. Facultatif : ajouter une variable de build non secrète **`SITE_URL`**, contenant l’origine publique finale, sans slash final, pour les URL SEO, Open Graph, le sitemap et `robots.txt`. Ne pas inventer un nom de domaine non possédé. Une fois l’URL Vercel attribuée, renseigner cette variable avec cette origine puis redéployer, ou utiliser le domaine personnalisé lorsqu’il est prêt.
7. Cliquer sur **Deploy**. Ouvrir l’URL `vercel.app` seulement lorsque le déploiement est indiqué comme réussi.

La commande de build utilise la bibliothèque standard de Python. Elle produit les fichiers statiques ; aucune fonction Python ne s’exécute pour les visiteurs. Si un réglage manuel du tableau de bord contredit `vercel.json`, retirer le réglage contradictoire pour garder une configuration versionnée unique.

Le lien publié fourni avec la livraison peut être hébergé sur Sites. Cette publication et un projet Vercel sont deux déploiements distincts : le guide prépare le second, il ne signifie pas qu’un projet Vercel a déjà été créé dans votre compte.

## 4. Vérifier le déploiement

Vérifier les trois pages, les liens externes, la recherche des clubs, les filtres d’entretien, les blocs de code copiables, la simulation et les marqueurs après rechargement. Tester le menu au clavier et sur un petit écran.

Exporter une progression, la réimporter puis essayer un JSON invalide : un import refusé doit laisser les données existantes intactes. Ne pas importer des fichiers dont vous ne souhaitez pas conserver le contenu de progression.

Avec un terminal, contrôler les en-têtes réellement servis :

```sh
curl -I https://VOTRE_ORIGINE/
curl -I https://VOTRE_ORIGINE/clubs/
curl -I https://VOTRE_ORIGINE/entretiens/
curl -I https://VOTRE_ORIGINE/page-inexistante
```

Dans les réponses des pages, rechercher `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` et `Permissions-Policy`. La dernière URL doit retourner un statut HTTP `404`, avec la page personnalisée du site. Le navigateur doit charger les scripts/CSS locaux sans erreur CSP. Tester hors d’une barre d’outils de prévisualisation injectée par l’hébergeur si celle-ci interfère avec la politique stricte.

Les routes `/clubs` et `/entretiens` sont normalisées vers leur version avec slash final par `trailingSlash: true`. Aucun renvoi général de toutes les URL vers l’accueil n’est utilisé : les adresses inconnues doivent rester des 404.

## 5. Ajouter un domaine personnalisé

1. Posséder le domaine ou disposer d’un accès à ses réglages DNS.
2. Dans le projet Vercel, ouvrir **Settings → Domains**, puis ajouter le domaine exact. Ajouter aussi `www` si souhaité.
3. Copier les valeurs DNS affichées pour ce projet. Pour un domaine racine, Vercel indique généralement un enregistrement **A** ; pour un sous-domaine comme `www`, un **CNAME**. Utiliser les cibles précises fournies dans votre tableau de bord, pas une ancienne adresse IP ou une cible trouvée dans un tutoriel.
4. Chez le fournisseur DNS du domaine, créer ou modifier uniquement les enregistrements nécessaires. Si le domaine est déjà utilisé, conserver les enregistrements de messagerie (MX/TXT) et les autres services. Une méthode par serveurs de noms est possible, mais elle nécessite de reprendre les enregistrements utiles auprès du nouveau fournisseur DNS.
5. Si Vercel demande une preuve de propriété, ajouter le **TXT** qu’il fournit. Attendre que le statut du domaine et le certificat HTTPS soient valides.
6. Choisir une origine principale dans Vercel et configurer la redirection de l’autre variante (avec ou sans `www`) vers cette origine.
7. Définir `SITE_URL` sur cette origine HTTPS, sans slash final, pour l’environnement Production. Redéployer pour actualiser les métadonnées, les URL canoniques et le sitemap.
8. Exporter la progression avant de quitter l’ancienne origine puis l’importer sur la nouvelle : le stockage du navigateur est isolé par origine et ne migre pas par DNS.

Le délai DNS dépend du fournisseur et des caches. Contrôler le statut dans Vercel plutôt que multiplier les modifications. Aucun DNS ne doit être modifié avant d’avoir ajouté le domaine au projet et relevé les enregistrements recommandés.

## 6. Mettre le site à jour

Modifier `public/data/clubs.json`, les logos de `public/clubs/` ou les JSON des technologies de `dist/data/`. Pour la mise à jour des questions, conserver les identifiants existants. Puis :

```sh
python3 scripts/build-site.py
python3 scripts/package-source.py
git add .
git commit -m "Mise à jour EHEIM Family"
git push
```

La connexion Git de Vercel lance un nouveau déploiement. Attendre sa réussite avant de le considérer comme publié. Le ZIP contient les sources à la date de sa génération ; le recréer après modification garde le téléchargement cohérent avec le site.

Pour une correction urgente, utiliser un nouveau commit plutôt que modifier directement le dossier déployé. Pour revenir à une version connue, utiliser le mécanisme de rollback d’un déploiement réussi dans Vercel ou publier un commit de retour, puis vérifier l’URL de production.

## 7. Limites et réglages de sécurité

La CSP autorise uniquement les ressources du même site ; pas de CDN, de script inline, de cadre intégré ni de pixel externe. Si vous ajoutez une intégration, elle doit être examinée et sa nécessité documentée avant d’étendre la politique. Les pages Instagram restent des liens externes et non des contenus embarqués.

HSTS impose HTTPS aux navigateurs ayant reçu cet en-tête, y compris pour les sous-domaines de l’origine concernée. Tous les sous-domaines que vous exploitez doivent donc fonctionner en HTTPS. Les en-têtes configurés ici sont appliqués par Vercel et doivent être contrôlés sur cette origine ; ils ne protègent pas à eux seuls un autre hébergement.

Le site n’envoie pas la progression à un serveur et n’intègre pas de tracking. Les journaux techniques de l’hébergeur et les politiques des services externes restent distincts. Aucun cookie de préférence n’est nécessaire au fonctionnement actuel.

## Références officielles

Consultées pour cette configuration :

- Configuration de Vercel : https://vercel.com/docs/project-configuration/vercel-json
- Réglages de build : https://vercel.com/docs/builds/configure-a-build
- Image de build : https://vercel.com/docs/builds/build-image
- Ajout d’un domaine : https://vercel.com/docs/domains/working-with-domains/add-a-domain
- Gestion DNS : https://vercel.com/docs/domains/managing-dns-records

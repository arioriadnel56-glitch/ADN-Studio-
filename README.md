# ADN-Studio

Plateforme de livraison de photos pour studios photo. Vous uploadez les photos d'une séance, vous obtenez un lien unique, vous l'envoyez au client (WhatsApp, SMS, email...) — le client saisit son numéro de téléphone pour déverrouiller sa galerie et télécharge ses photos en pleine qualité, une par une ou toutes en un ZIP. Plus besoin d'envoyer des photos compressées par WhatsApp.

**Auteur :** ARIORI Adnel Adedeji Fulbert — arioriadnel56@gmail.com

---

## Fonctionnalités

**Côté studio (admin)**
- Connexion à l'espace studio avec un code d'accès universel unique
- Créer une galerie par séance : titre, nom du client, numéro de téléphone, expiration optionnelle (en jours)
- Glisser-déposer de photos en masse (compression automatique des miniatures, fichiers originaux conservés intacts)
- Copier le lien de la galerie en un clic, ou le partager directement par WhatsApp
- Tableau de bord : nombre de photos, nombre de vues, nombre de téléchargements, statut (active/vide/expirée)
- Supprimer des photos ou des galeries entières

**Côté client (public, sans compte à créer)**
- Ouvre le lien reçu du studio
- Saisit son numéro de téléphone pour déverrouiller la galerie (fonctionne avec ou sans le +229, espaces, zéro initial, etc.)
- Parcourt ses photos en grand format (aperçu plein écran)
- Télécharge une photo précise, ou toutes ses photos en un fichier ZIP

**Sécurité**
- Chaque galerie a un lien à token unique et imprévisible
- Le lien seul ne suffit pas : il faut aussi le bon numéro de téléphone
- Expiration optionnelle des galeries
- Code d'accès admin hashé (bcrypt), sessions signées par JWT

---

## Stack technique

- **Backend :** Node.js + Express, base de données SQLite via `better-sqlite3` (binaires précompilés, pas de compilation native requise — fiable sur Render, Railway, etc.)
- **Frontend :** React 18 + Vite + Tailwind CSS
- **Traitement d'images :** sharp (génération de miniatures WebP légères)
- **Téléchargement groupé :** archiver (ZIP généré à la volée, sans stockage intermédiaire)
- **Authentification :** JWT + bcrypt
- **Stockage :** un seul dossier `server/storage/` contient la base de données ET les photos — un seul disque à monter en production

---

## Installation en local

### Prérequis
- Node.js version 18 ou plus récente

### Windows (le plus simple)
1. Double-cliquez sur **`installer-windows.bat`**
2. Ouvrez `server\.env` et vérifiez/changez `ADMIN_ACCESS_CODE` et `JWT_SECRET`
3. Double-cliquez sur **`demarrer-windows.bat`**
4. Rendez-vous sur `http://localhost:4000/admin` (code d'accès par défaut : `2Adnel229`)

### macOS / Linux / ligne de commande
```bash
cp server/.env.example server/.env
# → ouvrez server/.env et changez ADMIN_ACCESS_CODE et JWT_SECRET

npm run build   # installe tout (serveur + client) et compile le frontend
npm start       # démarre le serveur sur http://localhost:4000
```

### Mode développement (avec rechargement à chaud)
```bash
npm run install:all
# Terminal 1
npm run dev:server
# Terminal 2
npm run dev:client
```
Le frontend de développement tourne sur `http://localhost:5173` et redirige automatiquement les appels `/api` vers le serveur sur le port 4000.

---

## Déployer sur GitHub + Render (méthode simple, recommandée)

### Étape 1 — Mettre le projet sur GitHub
```bash
cd adn-studio
git init
git add .
git commit -m "ADN-Studio v1"
```
Créez un nouveau dépôt (vide, sans README) sur github.com, puis :
```bash
git remote add origin https://github.com/VOTRE-COMPTE/adn-studio.git
git branch -M main
git push -u origin main
```

### Étape 2 — Déployer sur Render avec le Blueprint fourni
Ce projet contient un fichier **`render.yaml`** qui configure tout automatiquement (service web, disque persistant, variables d'environnement).

1. Allez sur [render.com](https://render.com) et connectez-vous
2. Cliquez sur **New +** → **Blueprint**
3. Connectez votre compte GitHub et sélectionnez le dépôt `adn-studio`
4. Render détecte `render.yaml` et propose automatiquement :
   - Le service web (Build Command `npm run build`, Start Command `npm start`)
   - Un disque persistant d'1 Go pour vos photos et votre base de données
   - Les variables d'environnement
5. Render vous demandera de renseigner une seule valeur manuellement :
   - **`ADMIN_ACCESS_CODE`** → votre code d'accès studio (ex. `2Adnel229`)
6. Cliquez sur **Apply** — Render construit et déploie automatiquement

Les liens de galeries (`.../g/xxxxx`) sont générés automatiquement avec la bonne adresse de votre site — pas besoin de configurer d'URL manuellement. Si un jour vous utilisez un nom de domaine personnalisé, vous pourrez optionnellement définir `PUBLIC_BASE_URL` dans **Environment** pour le forcer.

Notez que le disque persistant nécessite un plan payant (Starter, ~7 $/mois). Sur le plan gratuit, Render ne propose pas de disque : vos photos et votre base de données seraient effacées à chaque redéploiement ou redémarrage du service.

### Si vous préférez configurer manuellement (sans Blueprint)
1. **New +** → **Web Service** → sélectionnez votre dépôt
2. **Build Command :** `npm run build`
3. **Start Command :** `npm start`
4. **Environment → Add Environment Variable**, ajoutez :
   - `JWT_SECRET` (une longue chaîne aléatoire)
   - `ADMIN_NAME`
   - `ADMIN_ACCESS_CODE`
   - `STORAGE_DIR` = `/var/data/adn-studio` (seulement si vous ajoutez un disque, voir ci-dessous)
5. **Disks → Add Disk** (nécessite un plan payant) :
   - **Mount Path :** `/var/data/adn-studio`
   - **Size :** 1 Go (ou plus selon le volume de photos prévu)

### Pannes fréquentes à éviter
- **Le lien client ne fonctionne pas / pointe vers "localhost"** → assurez-vous d'avoir bien redéployé après une mise à jour du logiciel. Les liens sont maintenant générés automatiquement à partir de l'adresse réelle de votre site ; si `PUBLIC_BASE_URL` est resté défini avec une ancienne valeur (ex. `http://localhost:4000`) dans **Environment**, supprimez-le pour laisser la détection automatique fonctionner.
- **"Cannot find module 'express'" au démarrage** → le Build Command doit être `npm run build` (pas `npm install`), sinon les dépendances du serveur ne sont jamais installées.
- **Photos ou galeries qui disparaissent après un redéploiement** → il manque un disque persistant monté sur `STORAGE_DIR` (nécessite un plan payant sur Render).
- **Erreur de compilation native au build** → ne devrait plus arriver avec `better-sqlite3` (binaires précompilés), mais si ça arrive, vérifiez que `NODE_VERSION` est bien définie (voir `.node-version`, version `20.18.0`).

---

## Configuration (`server/.env`)

| Variable | Description | Défaut |
|---|---|---|
| `PORT` | Port d'écoute du serveur | `4000` |
| `JWT_SECRET` | Clé secrète pour signer les sessions — **à changer impérativement** | — |
| `ADMIN_NAME` | Nom affiché dans l'espace studio | `ARIORI Adnel` |
| `ADMIN_ACCESS_CODE` | Le code universel unique utilisé pour se connecter à l'espace studio | `2Adnel229` |
| `MAX_UPLOAD_MB` | Taille maximum par photo uploadée (Mo) | `25` |
| `DEFAULT_COUNTRY_CODE` | Indicatif pays de référence (Bénin) | `229` |
| `STORAGE_DIR` | Dossier de stockage (base + photos). Laissez vide en local. | `server/storage` |
| `PUBLIC_BASE_URL` | Optionnel — force une URL précise pour les liens (utile avec un domaine personnalisé). Laissez vide : elle est détectée automatiquement. | *(auto-détecté)* |

Le compte admin n'est créé automatiquement **que si aucun admin n'existe déjà** dans la base — modifier `.env` après coup ne changera pas un code déjà existant, car le hash est déjà enregistré. Pour changer le code d'accès plus tard, supprimez `server/storage/db/adn-studio.db` (⚠️ efface aussi vos galeries) ou demandez l'ajout d'une route dédiée de changement de code.

---

## Structure du projet

```
adn-studio/
├── render.yaml              Déploiement Render en un clic (Blueprint)
├── .node-version             Version de Node utilisée en production
├── server/                   Backend Express + API + SQLite
│   ├── src/
│   │   ├── index.js          Point d'entrée, sert aussi le frontend compilé
│   │   ├── config.js          Chemins de stockage centralisés (STORAGE_DIR)
│   │   ├── db.js              Schéma SQLite + création automatique de l'admin
│   │   ├── middleware/auth.js
│   │   ├── routes/auth.js            Connexion admin (code universel)
│   │   ├── routes/galleries.js       CRUD galeries + upload (admin)
│   │   ├── routes/public.js          Vérification téléphone + téléchargements (client)
│   │   └── utils/
│   ├── storage/               Base SQLite + photos + miniatures (créé au runtime)
│   └── .env.example
├── client/                    Frontend React + Vite + Tailwind
│   └── src/
│       ├── pages/Login.jsx           Connexion admin
│       ├── pages/Dashboard.jsx       Liste des galeries
│       ├── pages/GalleryDetail.jsx   Upload et gestion d'une galerie
│       └── pages/PublicGallery.jsx   Vue client (vérification + téléchargement)
├── installer-windows.bat     Installation en un clic (Windows)
├── demarrer-windows.bat      Démarrage en un clic (Windows)
└── package.json               Scripts racine (build installe TOUT : serveur + client)
```

---

## Notes

- Chaque galerie est identifiée par un token aléatoire de 10 caractères — les liens ne sont pas devinables.
- La vérification du numéro de téléphone compare les 8 derniers chiffres, ce qui tolère les formats `+229 XX XX XX XX`, `0022912345678`, `12345678`, etc.
- Le ZIP de toutes les photos est généré à la volée à chaque demande, sans occuper d'espace disque supplémentaire.
- Aucune donnée client n'est envoyée à un service tiers : tout reste sur votre propre serveur.
- L'envoi de photos est tolérant : si une photo a un format que le serveur ne sait pas optimiser (ex. certains .HEIC d'iPhone mal reconnus par le navigateur), elle est quand même conservée telle quelle plutôt que d'être perdue, et le reste du lot n'est jamais bloqué à cause d'un seul fichier problématique.

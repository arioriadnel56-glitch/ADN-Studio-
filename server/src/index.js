import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ensureAdminSeeded } from './db.js';
import authRoutes from './routes/auth.js';
import galleriesRoutes from './routes/galleries.js';
import publicRoutes from './routes/public.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

ensureAdminSeeded();

const app = express();
// Nécessaire derrière un proxy inverse (Render, Railway...) pour que le
// serveur détecte correctement "https" et génère des liens clients valides,
// plutôt que de toujours retomber sur "http".
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/admin/galleries', galleriesRoutes);
app.use('/api/public', publicRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'ADN-Studio' }));

// Sert le frontend React compilé (client/dist), pour un déploiement en un
// seul service sur Render/Railway. Les routes /g/:token et /admin sont
// gérées côté client (React Router), donc on renvoie index.html pour tout
// ce qui n'est pas une route /api.
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.send(
      'ADN-Studio API en ligne. Le frontend n\'est pas encore compilé (lancez "npm run build" à la racine).'
    );
  });
}

const PORT = process.env.PORT || 4000;

// Gestionnaire d'erreurs global : sans ça, une erreur (photo trop lourde,
// format vraiment illisible, etc.) provoquait une page d'erreur HTML brute
// que le frontend ne pouvait pas interpréter, et l'envoi de photos semblait
// échouer silencieusement. Ici, on renvoie toujours une réponse JSON claire.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error('[ADN-Studio] Erreur:', err.message);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: `Photo trop volumineuse (max ${process.env.MAX_UPLOAD_MB || 25} Mo par photo).` });
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ error: 'Trop de photos envoyées en une seule fois (max 100).' });
  }

  res.status(err.status || 500).json({ error: err.message || 'Une erreur est survenue.' });
});

app.listen(PORT, () => {
  console.log(`[ADN-Studio] Serveur démarré sur le port ${PORT}`);
});

import { Router } from 'express';
import path from 'node:path';
import archiver from 'archiver';
import { db } from '../db.js';
import { normalizePhone } from '../utils/phone.js';
import { signGalleryAccessToken } from '../utils/tokens.js';
import { requireGalleryAccess } from '../middleware/auth.js';
import { PHOTOS_DIR, THUMBS_DIR } from '../config.js';

const router = Router();

function getGalleryByToken(token) {
  return db.prepare('SELECT * FROM galleries WHERE token = ?').get(token);
}

function isExpired(gallery) {
  return gallery.expires_at ? new Date(gallery.expires_at) < new Date() : false;
}

// Étape 1 : le client saisit son numéro pour déverrouiller la galerie.
router.post('/galleries/:token/verify', (req, res) => {
  const gallery = getGalleryByToken(req.params.token);
  if (!gallery) return res.status(404).json({ error: "Ce lien n'existe pas ou n'est plus valide." });
  if (isExpired(gallery)) {
    return res.status(410).json({ error: 'Ce lien a expiré. Contactez le studio pour un nouveau lien.' });
  }

  const { phone } = req.body || {};
  if (!phone) return res.status(400).json({ error: 'Veuillez saisir votre numéro de téléphone.' });

  if (normalizePhone(phone) !== gallery.client_phone_normalized) {
    return res.status(403).json({ error: "Ce numéro ne correspond pas à cette galerie." });
  }

  db.prepare(
    "UPDATE galleries SET view_count = view_count + 1, last_accessed_at = datetime('now') WHERE id = ?"
  ).run(gallery.id);

  const accessToken = signGalleryAccessToken(gallery.id, gallery.token);
  res.json({ accessToken, title: gallery.title, clientName: gallery.client_name });
});

// Étape 2 : une fois vérifié, récupérer les infos + liste des photos.
router.get('/galleries/:token', requireGalleryAccess, (req, res) => {
  const gallery = getGalleryByToken(req.params.token);
  if (!gallery) return res.status(404).json({ error: 'Galerie introuvable.' });
  if (isExpired(gallery)) return res.status(410).json({ error: 'Ce lien a expiré.' });

  const photos = db
    .prepare('SELECT id, original_name, size_bytes, created_at FROM photos WHERE gallery_id = ? ORDER BY created_at ASC')
    .all(gallery.id);

  res.json({
    gallery: {
      title: gallery.title,
      clientName: gallery.client_name,
      createdAt: gallery.created_at,
      expiresAt: gallery.expires_at,
    },
    photos: photos.map((p) => ({
      id: p.id,
      originalName: p.original_name,
      sizeBytes: p.size_bytes,
      thumbUrl: `/api/public/galleries/${req.params.token}/photos/${p.id}/thumb`,
      downloadUrl: `/api/public/galleries/${req.params.token}/photos/${p.id}/download`,
    })),
  });
});

// Miniature (aperçu rapide dans la grille)
router.get('/galleries/:token/photos/:photoId/thumb', requireGalleryAccess, (req, res) => {
  const gallery = getGalleryByToken(req.params.token);
  if (!gallery) return res.status(404).end();
  const photo = db
    .prepare('SELECT * FROM photos WHERE id = ? AND gallery_id = ?')
    .get(req.params.photoId, gallery.id);
  if (!photo) return res.status(404).end();
  res.sendFile(path.join(THUMBS_DIR, photo.thumb_filename));
});

// Téléchargement d'une photo individuelle en pleine qualité
router.get('/galleries/:token/photos/:photoId/download', requireGalleryAccess, (req, res) => {
  const gallery = getGalleryByToken(req.params.token);
  if (!gallery) return res.status(404).end();
  const photo = db
    .prepare('SELECT * FROM photos WHERE id = ? AND gallery_id = ?')
    .get(req.params.photoId, gallery.id);
  if (!photo) return res.status(404).end();

  db.prepare(
    "INSERT INTO download_logs (gallery_id, photo_id, kind) VALUES (?, ?, 'single')"
  ).run(gallery.id, photo.id);

  res.download(path.join(PHOTOS_DIR, photo.filename), photo.original_name);
});

// Téléchargement de toutes les photos en un fichier ZIP
router.get('/galleries/:token/download-all', requireGalleryAccess, (req, res) => {
  const gallery = getGalleryByToken(req.params.token);
  if (!gallery) return res.status(404).end();
  const photos = db.prepare('SELECT * FROM photos WHERE gallery_id = ?').all(gallery.id);
  if (photos.length === 0) return res.status(404).json({ error: 'Aucune photo dans cette galerie.' });

  db.prepare("INSERT INTO download_logs (gallery_id, photo_id, kind) VALUES (?, NULL, 'zip_all')").run(gallery.id);

  const safeTitle = gallery.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  res.attachment(`${safeTitle || 'photos'}.zip`);

  const archive = archiver('zip', { zlib: { level: 6 } });
  archive.on('error', (err) => {
    console.error('Erreur ZIP', err);
    res.status(500).end();
  });
  archive.pipe(res);

  const usedNames = new Set();
  for (const photo of photos) {
    let name = photo.original_name;
    while (usedNames.has(name)) {
      name = `copie-${name}`;
    }
    usedNames.add(name);
    archive.file(path.join(PHOTOS_DIR, photo.filename), { name });
  }
  archive.finalize();
});

export default router;

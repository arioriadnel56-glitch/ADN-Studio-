import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';
import { nanoid } from 'nanoid';
import { db } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';
import { normalizePhone } from '../utils/phone.js';
import { PHOTOS_DIR, THUMBS_DIR } from '../config.js';

const maxUploadMb = Number(process.env.MAX_UPLOAD_MB || 25);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, PHOTOS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${nanoid(12)}${ext}`);
  },
});

const DANGEROUS_EXTENSIONS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.php', '.js', '.mjs', '.html', '.htm', '.msi', '.com', '.scr',
]);

const upload = multer({
  storage,
  limits: { fileSize: maxUploadMb * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    // On accepte volontairement (presque) tout ici : rejeter un seul
    // fichier dans multer bloque l'envoi de TOUT le lot de photos, ce qui
    // provoquait des échecs d'upload très déroutants (ex: une seule photo
    // iPhone au format HEIC mal détectée par le navigateur empêchait
    // l'ajout de toutes les autres photos). Les formats vraiment illisibles
    // sont gérés individuellement pendant le traitement, plus bas.
    const ext = path.extname(file.originalname).toLowerCase();
    if (DANGEROUS_EXTENSIONS.has(ext)) {
      return cb(Object.assign(new Error(`Type de fichier non autorisé : ${file.originalname}`), { status: 400 }));
    }
    cb(null, true);
  },
});

const router = Router();
router.use(requireAdmin);

// Devine l'adresse publique du site à partir de la requête elle-même
// (protocole + domaine réellement utilisé par le navigateur), plutôt que
// de dépendre uniquement de PUBLIC_BASE_URL qui, mal configurée ou oubliée,
// générait des liens pointant vers "localhost" — inutilisables pour vos
// clients. PUBLIC_BASE_URL reste prioritaire si elle est explicitement
// définie, pour les cas où le site est derrière un domaine personnalisé.
function detectBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) {
    return process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  }
  return `${req.protocol}://${req.get('host')}`;
}

function galleryPublicUrl(req, token) {
  return `${detectBaseUrl(req)}/g/${token}`;
}

function serializeGallery(req, g) {
  const photoCount = db.prepare('SELECT COUNT(*) AS c FROM photos WHERE gallery_id = ?').get(g.id).c;
  const downloadCount = db
    .prepare("SELECT COUNT(*) AS c FROM download_logs WHERE gallery_id = ? AND kind = 'zip_all'")
    .get(g.id).c;
  const isExpired = g.expires_at ? new Date(g.expires_at) < new Date() : false;
  return {
    id: g.id,
    token: g.token,
    title: g.title,
    clientName: g.client_name,
    clientPhone: g.client_phone,
    expiresAt: g.expires_at,
    isExpired,
    viewCount: g.view_count,
    lastAccessedAt: g.last_accessed_at,
    createdAt: g.created_at,
    photoCount,
    downloadCount,
    publicUrl: galleryPublicUrl(req, g.token),
  };
}

// Liste des galeries
router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM galleries ORDER BY created_at DESC').all();
  res.json({ galleries: rows.map((g) => serializeGallery(req, g)) });
});

// Créer une galerie
router.post('/', (req, res) => {
  const { title, clientName, clientPhone, expiresInDays } = req.body || {};
  if (!title || !clientName || !clientPhone) {
    return res.status(400).json({ error: 'Titre, nom du client et téléphone sont requis.' });
  }

  const token = nanoid(10);
  const normalized = normalizePhone(clientPhone);
  if (normalized.length < 6) {
    return res.status(400).json({ error: 'Numéro de téléphone invalide.' });
  }

  let expiresAt = null;
  if (expiresInDays) {
    const days = Number(expiresInDays);
    if (Number.isFinite(days) && days > 0) {
      const d = new Date();
      d.setDate(d.getDate() + days);
      expiresAt = d.toISOString();
    }
  }

  const info = db
    .prepare(
      `INSERT INTO galleries (token, title, client_name, client_phone, client_phone_normalized, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(token, title.trim(), clientName.trim(), clientPhone.trim(), normalized, expiresAt);

  const gallery = db.prepare('SELECT * FROM galleries WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ gallery: serializeGallery(req, gallery) });
});

// Détail d'une galerie + ses photos
router.get('/:id', (req, res) => {
  const gallery = db.prepare('SELECT * FROM galleries WHERE id = ?').get(req.params.id);
  if (!gallery) return res.status(404).json({ error: 'Galerie introuvable.' });
  const photos = db
    .prepare('SELECT id, filename, original_name, thumb_filename, size_bytes, created_at FROM photos WHERE gallery_id = ? ORDER BY created_at ASC')
    .all(gallery.id);
  res.json({
    gallery: serializeGallery(req, gallery),
    photos: photos.map((p) => ({
      id: p.id,
      originalName: p.original_name,
      sizeBytes: p.size_bytes,
      createdAt: p.created_at,
      thumbUrl: `/api/admin/galleries/${gallery.id}/photos/${p.id}/file?variant=thumb`,
      fileUrl: `/api/admin/galleries/${gallery.id}/photos/${p.id}/file?variant=full`,
    })),
  });
});

// Servir un fichier (photo ou miniature) côté admin, protégé par JWT admin
router.get('/:id/photos/:photoId/file', (req, res) => {
  const photo = db
    .prepare('SELECT * FROM photos WHERE id = ? AND gallery_id = ?')
    .get(req.params.photoId, req.params.id);
  if (!photo) return res.status(404).end();
  const variant = req.query.variant === 'thumb' ? 'thumb' : 'full';
  const dir = variant === 'thumb' ? THUMBS_DIR : PHOTOS_DIR;
  const filename = variant === 'thumb' ? photo.thumb_filename : photo.filename;
  res.sendFile(path.join(dir, filename));
});

// Upload de photos vers une galerie
router.post('/:id/photos', upload.array('photos', 100), async (req, res) => {
  const gallery = db.prepare('SELECT * FROM galleries WHERE id = ?').get(req.params.id);
  if (!gallery) return res.status(404).json({ error: 'Galerie introuvable.' });

  const files = req.files || [];
  if (files.length === 0) {
    return res.status(400).json({ error: 'Aucune photo reçue.' });
  }

  const insertPhoto = db.prepare(
    `INSERT INTO photos (gallery_id, filename, original_name, thumb_filename, size_bytes, width, height)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  const created = [];
  const failed = [];
  for (const file of files) {
    try {
      const thumbFilename = `thumb_${file.filename}.webp`;
      let width = null;
      let height = null;

      try {
        const meta = await sharp(file.path).metadata();
        width = meta.width || null;
        height = meta.height || null;
        await sharp(file.path)
          .resize({ width: 600, withoutEnlargement: true })
          .webp({ quality: 72 })
          .toFile(path.join(THUMBS_DIR, thumbFilename));
      } catch (thumbErr) {
        // sharp ne sait pas décoder ce format (HEIC/RAW non supportés par
        // exemple). On garde quand même la photo originale : on copie le
        // fichier tel quel comme "miniature" plutôt que de perdre la photo.
        console.warn(`Miniature impossible pour ${file.originalname}, on garde l'original tel quel.`, thumbErr.message);
        fs.copyFileSync(file.path, path.join(THUMBS_DIR, thumbFilename.replace('.webp', path.extname(file.originalname) || '.jpg')));
      }

      const finalThumbFilename = fs.existsSync(path.join(THUMBS_DIR, thumbFilename))
        ? thumbFilename
        : thumbFilename.replace('.webp', path.extname(file.originalname) || '.jpg');

      const info = insertPhoto.run(
        gallery.id,
        file.filename,
        file.originalname,
        finalThumbFilename,
        file.size,
        width,
        height
      );
      created.push(info.lastInsertRowid);
    } catch (err) {
      console.error('Erreur traitement photo', file.originalname, err);
      failed.push({ name: file.originalname, reason: 'Fichier illisible ou corrompu.' });
    }
  }

  res.status(201).json({ inserted: created.length, failed });
});

// Supprimer une photo
router.delete('/:id/photos/:photoId', (req, res) => {
  const photo = db
    .prepare('SELECT * FROM photos WHERE id = ? AND gallery_id = ?')
    .get(req.params.photoId, req.params.id);
  if (!photo) return res.status(404).json({ error: 'Photo introuvable.' });

  db.prepare('DELETE FROM photos WHERE id = ?').run(photo.id);
  for (const [dir, name] of [
    [PHOTOS_DIR, photo.filename],
    [THUMBS_DIR, photo.thumb_filename],
  ]) {
    const p = path.join(dir, name);
    fs.rm(p, { force: true }, () => {});
  }
  res.json({ ok: true });
});

// Modifier une galerie (titre, téléphone, expiration)
router.patch('/:id', (req, res) => {
  const gallery = db.prepare('SELECT * FROM galleries WHERE id = ?').get(req.params.id);
  if (!gallery) return res.status(404).json({ error: 'Galerie introuvable.' });

  const { title, clientName, clientPhone, expiresInDays } = req.body || {};
  const newTitle = title?.trim() || gallery.title;
  const newClientName = clientName?.trim() || gallery.client_name;
  const newClientPhone = clientPhone?.trim() || gallery.client_phone;
  const newNormalized = clientPhone ? normalizePhone(clientPhone) : gallery.client_phone_normalized;

  let expiresAt = gallery.expires_at;
  if (expiresInDays !== undefined) {
    if (!expiresInDays) {
      expiresAt = null;
    } else {
      const days = Number(expiresInDays);
      if (Number.isFinite(days) && days > 0) {
        const d = new Date();
        d.setDate(d.getDate() + days);
        expiresAt = d.toISOString();
      }
    }
  }

  db.prepare(
    `UPDATE galleries SET title = ?, client_name = ?, client_phone = ?, client_phone_normalized = ?, expires_at = ?
     WHERE id = ?`
  ).run(newTitle, newClientName, newClientPhone, newNormalized, expiresAt, gallery.id);

  const updated = db.prepare('SELECT * FROM galleries WHERE id = ?').get(gallery.id);
  res.json({ gallery: serializeGallery(req, updated) });
});

// Supprimer une galerie (et ses photos)
router.delete('/:id', (req, res) => {
  const gallery = db.prepare('SELECT * FROM galleries WHERE id = ?').get(req.params.id);
  if (!gallery) return res.status(404).json({ error: 'Galerie introuvable.' });

  const photos = db.prepare('SELECT * FROM photos WHERE gallery_id = ?').all(gallery.id);
  for (const photo of photos) {
    for (const [dir, name] of [
      [PHOTOS_DIR, photo.filename],
      [THUMBS_DIR, photo.thumb_filename],
    ]) {
      fs.rm(path.join(dir, name), { force: true }, () => {});
    }
  }
  db.prepare('DELETE FROM galleries WHERE id = ?').run(gallery.id);
  res.json({ ok: true });
});

export default router;

import { verifyAdminToken, verifyGalleryAccessToken } from '../utils/tokens.js';

export function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentification requise.' });
  }
  try {
    req.admin = verifyAdminToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Session expirée, veuillez vous reconnecter.' });
  }
}

// Vérifie le token d'accès galerie délivré après vérification du téléphone,
// et s'assure qu'il correspond bien au token de galerie demandé dans l'URL.
export function requireGalleryAccess(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Vérification requise.' });
  }
  try {
    const payload = verifyGalleryAccessToken(token);
    if (payload.token !== req.params.token) {
      return res.status(403).json({ error: 'Accès non autorisé à cette galerie.' });
    }
    req.galleryAccess = payload;
    next();
  } catch {
    return res.status(401).json({ error: 'Vérification expirée, veuillez ressaisir votre numéro.' });
  }
}

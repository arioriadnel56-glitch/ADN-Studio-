import jwt from 'jsonwebtoken';

const SECRET = () => process.env.JWT_SECRET || 'dev-secret-change-me';

export function signAdminToken(admin) {
  return jwt.sign(
    { sub: admin.id, role: 'admin' },
    SECRET(),
    { expiresIn: '7d' }
  );
}

export function verifyAdminToken(token) {
  return jwt.verify(token, SECRET());
}

// Token d'accès temporaire à une galerie, délivré après vérification du
// numéro de téléphone du client. Valable 6h pour laisser le temps de
// parcourir et télécharger les photos sans avoir à re-saisir le numéro.
export function signGalleryAccessToken(galleryId, galleryToken) {
  return jwt.sign(
    { sub: galleryId, token: galleryToken, role: 'client' },
    SECRET(),
    { expiresIn: '6h' }
  );
}

export function verifyGalleryAccessToken(token) {
  return jwt.verify(token, SECRET());
}

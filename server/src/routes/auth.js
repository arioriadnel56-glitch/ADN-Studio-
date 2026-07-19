import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { signAdminToken, verifyAdminToken } from '../utils/tokens.js';

const router = Router();

// Connexion avec le code d'accès universel de l'espace studio.
// Un seul compte admin existe ; on le récupère et on compare le code fourni
// à son hash. Volontairement pas d'email : un seul code à retenir.
router.post('/login', (req, res) => {
  const { code } = req.body || {};
  if (!code) {
    return res.status(400).json({ error: "Le code d'accès est requis." });
  }

  const admin = db.prepare('SELECT * FROM admins ORDER BY id ASC LIMIT 1').get();
  if (!admin || !bcrypt.compareSync(String(code), admin.access_code_hash)) {
    return res.status(401).json({ error: "Code d'accès incorrect." });
  }

  const token = signAdminToken(admin);
  res.json({ token, admin: { id: admin.id, name: admin.name } });
});

router.get('/me', (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Non authentifié.' });
  try {
    const payload = verifyAdminToken(token);
    const admin = db.prepare('SELECT id, name FROM admins WHERE id = ?').get(payload.sub);
    if (!admin) return res.status(401).json({ error: 'Compte introuvable.' });
    res.json({ admin });
  } catch {
    res.status(401).json({ error: 'Session expirée.' });
  }
});

export default router;

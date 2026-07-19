import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Un seul dossier de stockage persistant pour tout (base de données +
// photos + miniatures). Sur Render, il suffit de monter UN disque sur ce
// chemin (variable STORAGE_DIR) pour que rien ne soit perdu entre les
// redéploiements. En local, tout reste simplement dans server/storage/.
export const STORAGE_DIR = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : path.join(__dirname, '..', 'storage');

export const DB_DIR = path.join(STORAGE_DIR, 'db');
export const DB_PATH = path.join(DB_DIR, 'adn-studio.db');
export const PHOTOS_DIR = path.join(STORAGE_DIR, 'uploads', 'photos');
export const THUMBS_DIR = path.join(STORAGE_DIR, 'uploads', 'thumbs');

for (const dir of [DB_DIR, PHOTOS_DIR, THUMBS_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

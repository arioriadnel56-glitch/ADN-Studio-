import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';

function StatusBadge({ gallery }) {
  if (gallery.isExpired) {
    return (
      <span className="frame-number text-[11px] uppercase tracking-wider bg-fog/15 text-fog px-2 py-0.5 rounded-sm">
        Expirée
      </span>
    );
  }
  if (gallery.photoCount === 0) {
    return (
      <span className="frame-number text-[11px] uppercase tracking-wider bg-brass/15 text-brass px-2 py-0.5 rounded-sm">
        Vide
      </span>
    );
  }
  return (
    <span className="frame-number text-[11px] uppercase tracking-wider bg-safelight/15 text-safelight px-2 py-0.5 rounded-sm">
      Active
    </span>
  );
}

export default function Dashboard() {
  const { admin, token, logout } = useAuth();
  const navigate = useNavigate();
  const [galleries, setGalleries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', clientName: '', clientPhone: '', expiresInDays: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  async function loadGalleries() {
    setLoading(true);
    try {
      const { galleries } = await api.listGalleries(token);
      setGalleries(galleries);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGalleries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { gallery } = await api.createGallery(token, form);
      setForm({ title: '', clientName: '', clientPhone: '', expiresInDays: '' });
      setShowForm(false);
      // On emmène directement l'utilisateur sur l'écran d'ajout de photos
      // de la galerie qu'il vient de créer, plutôt que de le laisser
      // deviner où cliquer ensuite.
      navigate(`/admin/galleries/${gallery.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(gallery) {
    if (!confirm(`Supprimer définitivement la galerie "${gallery.title}" et toutes ses photos ?`)) return;
    try {
      await api.deleteGallery(token, gallery.id);
      loadGalleries();
    } catch (err) {
      setError(err.message);
    }
  }

  function copyLink(gallery) {
    navigator.clipboard.writeText(gallery.publicUrl);
    setCopiedId(gallery.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  function whatsappShareUrl(gallery) {
    const msg = `Bonjour ${gallery.clientName}, voici le lien pour télécharger vos photos "${gallery.title}" : ${gallery.publicUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  return (
    <div className="min-h-screen bg-paper font-sans">
      <header className="border-b border-paperdim bg-white">
        <div className="max-w-5xl mx-auto px-6 py-5 flex items-center justify-between">
          <div>
            <p className="frame-number text-[11px] text-brass tracking-[0.2em] uppercase">Espace studio</p>
            <h1 className="font-display text-2xl text-ink">ADN-Studio</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-fog hidden sm:block">{admin?.name}</span>
            <button onClick={logout} className="text-sm text-ink border border-paperdim rounded-sm px-3 py-1.5 hover:bg-paper transition-colors">
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="font-display text-xl text-ink">Galeries</h2>
            <p className="text-sm text-fog mt-0.5">{galleries.length} séance{galleries.length !== 1 ? 's' : ''} au total</p>
          </div>
          <button
            onClick={() => setShowForm((s) => !s)}
            className="bg-safelight text-white font-semibold px-4 py-2.5 rounded-sm hover:bg-safelightbright transition-colors"
          >
            + Nouvelle galerie
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleCreate} className="bg-white border border-paperdim rounded-sm shadow-frame p-6 mb-8 space-y-4">
            <h3 className="font-display text-lg text-ink mb-1">Créer une galerie</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-ink mb-1.5">Titre de la séance</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Mariage Koffi & Aïcha"
                  className="w-full border border-paperdim rounded-sm px-3 py-2 bg-paper focus:bg-white transition-colors"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-ink mb-1.5">Nom du client</label>
                <input
                  required
                  value={form.clientName}
                  onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                  placeholder="Koffi Adjovi"
                  className="w-full border border-paperdim rounded-sm px-3 py-2 bg-paper focus:bg-white transition-colors"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-ink mb-1.5">Téléphone du client</label>
                <input
                  required
                  value={form.clientPhone}
                  onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
                  placeholder="+229 XX XX XX XX"
                  className="w-full border border-paperdim rounded-sm px-3 py-2 bg-paper focus:bg-white transition-colors"
                />
                <p className="text-xs text-fog mt-1">Le client devra saisir ce numéro pour accéder à ses photos.</p>
              </div>
              <div>
                <label className="block text-sm font-semibold text-ink mb-1.5">Expiration du lien (optionnel)</label>
                <input
                  type="number"
                  min="1"
                  value={form.expiresInDays}
                  onChange={(e) => setForm({ ...form, expiresInDays: e.target.value })}
                  placeholder="Nombre de jours, ex: 30"
                  className="w-full border border-paperdim rounded-sm px-3 py-2 bg-paper focus:bg-white transition-colors"
                />
              </div>
            </div>

            {error && <p className="text-safelight text-sm">{error}</p>}

            <div className="flex gap-3 pt-1">
              <button
                type="submit"
                disabled={saving}
                className="bg-ink text-paper font-semibold px-4 py-2.5 rounded-sm hover:bg-inkraise transition-colors disabled:opacity-60"
              >
                {saving ? 'Création…' : 'Créer la galerie'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2.5 rounded-sm text-ink border border-paperdim hover:bg-paper transition-colors"
              >
                Annuler
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="text-fog">Chargement des galeries…</p>
        ) : galleries.length === 0 ? (
          <div className="text-center py-16 bg-white border border-dashed border-paperdim rounded-sm">
            <p className="font-display text-lg text-ink mb-1">Aucune galerie pour le moment</p>
            <p className="text-fog text-sm">Créez votre première galerie pour livrer des photos à un client.</p>
          </div>
        ) : (
          <div className="bg-white border border-paperdim rounded-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-paperdim text-left text-fog frame-number text-[11px] uppercase tracking-wider">
                  <th className="px-4 py-3 font-medium">Séance</th>
                  <th className="px-4 py-3 font-medium">Client</th>
                  <th className="px-4 py-3 font-medium">Photos</th>
                  <th className="px-4 py-3 font-medium">Téléchargements</th>
                  <th className="px-4 py-3 font-medium">Statut</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {galleries.map((g) => (
                  <tr key={g.id} className="border-b border-paperdim last:border-0 hover:bg-paper/50">
                    <td className="px-4 py-3">
                      <Link to={`/admin/galleries/${g.id}`} className="font-semibold text-ink hover:text-safelight transition-colors">
                        {g.title}
                      </Link>
                      <div className="text-xs text-fog">Cliquez pour ouvrir →</div>
                    </td>
                    <td className="px-4 py-3 text-ink">
                      {g.clientName}
                      <div className="text-xs text-fog">{g.clientPhone}</div>
                    </td>
                    <td className="px-4 py-3 text-ink">{g.photoCount}</td>
                    <td className="px-4 py-3 text-ink">{g.downloadCount}</td>
                    <td className="px-4 py-3"><StatusBadge gallery={g} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end items-center gap-2">
                        <Link
                          to={`/admin/galleries/${g.id}`}
                          className="text-xs bg-safelight text-white font-semibold rounded-sm px-2.5 py-1.5 hover:bg-safelightbright transition-colors whitespace-nowrap"
                        >
                          Ajouter des photos
                        </Link>
                        <button
                          onClick={() => copyLink(g)}
                          className="text-xs border border-paperdim rounded-sm px-2.5 py-1.5 hover:bg-paper transition-colors text-ink"
                          title={g.publicUrl}
                        >
                          {copiedId === g.id ? 'Copié ✓' : 'Copier le lien'}
                        </button>
                        <a
                          href={whatsappShareUrl(g)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs border border-paperdim rounded-sm px-2.5 py-1.5 hover:bg-paper transition-colors text-ink"
                        >
                          WhatsApp
                        </a>
                        <button
                          onClick={() => handleDelete(g)}
                          className="text-xs text-safelight border border-safelight/30 rounded-sm px-2.5 py-1.5 hover:bg-safelight/10 transition-colors"
                        >
                          Supprimer
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';

function VerifyScreen({ onVerified }) {
  const { token: galleryToken } = useParams();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.verifyGallery(galleryToken, phone);
      onVerified(data.accessToken);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-ink flex items-center justify-center px-4 relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-40 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at 50% 35%, rgba(196,61,46,0.35), transparent 60%)',
        }}
      />
      <div className="relative w-full max-w-sm text-center">
        <p className="frame-number text-safelightbright text-xs tracking-[0.3em] uppercase mb-3">
          Vos photos vous attendent
        </p>
        <h1 className="font-display text-4xl text-paper mb-2">ADN-Studio</h1>
        <p className="text-fog text-sm mb-10">
          Saisissez le numéro de téléphone communiqué au studio pour révéler votre galerie.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="tel"
            required
            autoFocus
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+229 XX XX XX XX"
            className="w-full bg-inkraise border border-brass/30 text-paper placeholder:text-fog rounded-sm px-4 py-3.5 text-center text-lg tracking-wide focus:border-safelight transition-colors"
          />

          {error && (
            <p className="text-safelightbright text-sm bg-safelight/10 border border-safelight/30 rounded-sm px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-safelight text-paper font-semibold py-3.5 rounded-sm hover:bg-safelightbright transition-colors disabled:opacity-60"
          >
            {loading ? 'Vérification…' : 'Révéler mes photos'}
          </button>
        </form>
      </div>
    </div>
  );
}

function GalleryScreen({ accessToken }) {
  const { token: galleryToken } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);

  useState(() => {
    api
      .getPublicGallery(galleryToken, accessToken)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function downloadOne(photo) {
    // Le token d'accès doit être passé en header (pas en query), donc on
    // récupère le fichier via fetch puis on déclenche le téléchargement.
    fetch(photo.downloadUrl, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((res) => res.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = photo.originalName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      });
  }

  async function downloadAll() {
    setDownloadingAll(true);
    try {
      const res = await fetch(`/api/public/galleries/${galleryToken}/download-all`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error('Le téléchargement a échoué.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${data.gallery.title || 'photos'}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloadingAll(false);
    }
  }

  if (loading) {
    return <div className="min-h-screen bg-ink flex items-center justify-center text-paper">Développement en cours…</div>;
  }
  if (error) {
    return (
      <div className="min-h-screen bg-ink flex items-center justify-center text-center px-6">
        <p className="text-safelightbright">{error}</p>
      </div>
    );
  }

  const { gallery, photos } = data;

  return (
    <div className="min-h-screen bg-ink pb-16">
      <header className="filmstrip-edge bg-inkraise py-8 px-6 text-center mb-8">
        <p className="frame-number text-safelightbright text-xs tracking-[0.3em] uppercase mb-2">
          {gallery.clientName}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl text-paper mb-1">{gallery.title}</h1>
        <p className="text-fog text-sm frame-number">{photos.length} photo{photos.length !== 1 ? 's' : ''}</p>
      </header>

      <div className="max-w-5xl mx-auto px-4">
        <div className="flex justify-end mb-6">
          <button
            onClick={downloadAll}
            disabled={downloadingAll || photos.length === 0}
            className="bg-safelight text-paper font-semibold px-5 py-2.5 rounded-sm hover:bg-safelightbright transition-colors disabled:opacity-60"
          >
            {downloadingAll ? 'Préparation du ZIP…' : 'Télécharger toutes les photos'}
          </button>
        </div>

        {photos.length === 0 ? (
          <p className="text-fog text-center py-16">Aucune photo n'a encore été ajoutée à cette galerie.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {photos.map((p, idx) => (
              <div key={p.id} className="group relative bg-inkraise border border-brass/15 rounded-sm overflow-hidden">
                <button onClick={() => setLightboxIdx(idx)} className="block w-full">
                  <img src={p.thumbUrl} alt={p.originalName} className="w-full aspect-square object-cover" loading="lazy" />
                </button>
                <div className="absolute top-1.5 left-1.5 frame-number text-[10px] bg-ink/70 text-brass px-1.5 py-0.5 rounded-sm">
                  N°{String(idx + 1).padStart(3, '0')}
                </div>
                <button
                  onClick={() => downloadOne(p)}
                  className="absolute bottom-1.5 right-1.5 bg-safelight text-paper text-xs px-2.5 py-1.5 rounded-sm opacity-0 group-hover:opacity-100 transition-opacity hover:bg-safelightbright"
                >
                  Télécharger
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {lightboxIdx !== null && photos[lightboxIdx] && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center px-4"
          onClick={() => setLightboxIdx(null)}
        >
          <img
            src={photos[lightboxIdx].thumbUrl}
            alt={photos[lightboxIdx].originalName}
            className="max-h-[85vh] max-w-full object-contain"
          />
          <button
            onClick={(e) => { e.stopPropagation(); downloadOne(photos[lightboxIdx]); }}
            className="absolute bottom-8 bg-safelight text-paper font-semibold px-5 py-2.5 rounded-sm hover:bg-safelightbright transition-colors"
          >
            Télécharger cette photo
          </button>
          <button
            onClick={() => setLightboxIdx(null)}
            className="absolute top-6 right-6 text-paper text-2xl leading-none"
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}

export default function PublicGallery() {
  const [accessToken, setAccessToken] = useState(null);

  if (!accessToken) {
    return <VerifyScreen onVerified={setAccessToken} />;
  }
  return <GalleryScreen accessToken={accessToken} />;
}

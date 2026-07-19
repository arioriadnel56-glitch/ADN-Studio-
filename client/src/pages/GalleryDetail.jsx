import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';

export default function GalleryDetail() {
  const { id } = useParams();
  const { token } = useAuth();
  const [gallery, setGallery] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadSummary, setUploadSummary] = useState(null);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  async function load() {
    setLoading(true);
    try {
      const data = await api.getGallery(token, id);
      setGallery(data.gallery);
      setPhotos(data.photos);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleFiles(fileList) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploading(true);
    setError('');
    setUploadSummary(null);
    setProgress(0);

    const formData = new FormData();
    files.forEach((f) => formData.append('photos', f));

    try {
      const result = await api.uploadPhotos(token, id, formData);
      setUploadSummary(result);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      setProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function handleDeletePhoto(photoId) {
    if (!confirm('Supprimer cette photo ?')) return;
    try {
      await api.deletePhoto(token, id, photoId);
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    } catch (err) {
      setError(err.message);
    }
  }

  function copyLink() {
    navigator.clipboard.writeText(gallery.publicUrl);
  }

  if (loading) {
    return <div className="min-h-screen bg-paper flex items-center justify-center text-fog font-sans">Chargement…</div>;
  }

  if (!gallery) {
    return <div className="min-h-screen bg-paper flex items-center justify-center text-fog font-sans">Galerie introuvable.</div>;
  }

  return (
    <div className="min-h-screen bg-paper font-sans">
      <header className="border-b border-paperdim bg-white">
        <div className="max-w-5xl mx-auto px-6 py-5">
          <Link to="/admin" className="text-sm text-fog hover:text-ink transition-colors">← Retour aux galeries</Link>
          <div className="flex items-center justify-between mt-2">
            <div>
              <h1 className="font-display text-2xl text-ink">{gallery.title}</h1>
              <p className="text-sm text-fog mt-0.5">{gallery.clientName} · {gallery.clientPhone}</p>
            </div>
            <button
              onClick={copyLink}
              className="bg-ink text-paper font-semibold px-4 py-2.5 rounded-sm hover:bg-inkraise transition-colors text-sm"
            >
              Copier le lien client
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="grid sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white border border-paperdim rounded-sm p-4">
            <p className="frame-number text-[11px] text-fog uppercase tracking-wider">Photos</p>
            <p className="font-display text-2xl text-ink mt-1">{photos.length}</p>
          </div>
          <div className="bg-white border border-paperdim rounded-sm p-4">
            <p className="frame-number text-[11px] text-fog uppercase tracking-wider">Vues du lien</p>
            <p className="font-display text-2xl text-ink mt-1">{gallery.viewCount}</p>
          </div>
          <div className="bg-white border border-paperdim rounded-sm p-4">
            <p className="frame-number text-[11px] text-fog uppercase tracking-wider">Téléchargements (tout)</p>
            <p className="font-display text-2xl text-ink mt-1">{gallery.downloadCount}</p>
          </div>
        </div>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`border-2 border-dashed rounded-sm p-10 text-center mb-8 transition-colors ${
            dragOver ? 'border-safelight bg-safelight/5' : 'border-paperdim bg-white'
          }`}
        >
          {uploading ? (
            <p className="text-ink font-semibold">Envoi et traitement des photos en cours…</p>
          ) : (
            <>
              <p className="font-display text-lg text-ink mb-1">Glissez vos photos ici</p>
              <p className="text-fog text-sm mb-4">ou</p>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="bg-safelight text-white font-semibold px-5 py-2.5 rounded-sm hover:bg-safelightbright transition-colors"
              >
                Choisir des photos
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.heic,.heif"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
              <p className="text-fog text-xs mt-4">
                Vos photos sont conservées en qualité originale intacte. Seul un petit aperçu est généré pour un affichage rapide ; le fichier téléchargé par le client est identique à celui que vous envoyez ici.
              </p>
            </>
          )}
        </div>

        {error && <p className="text-safelight text-sm mb-4">{error}</p>}

        {uploadSummary && (
          <div className="mb-6 text-sm">
            {uploadSummary.inserted > 0 && (
              <p className="text-ink bg-safelight/10 border border-safelight/20 rounded-sm px-3 py-2 mb-2">
                {uploadSummary.inserted} photo{uploadSummary.inserted !== 1 ? 's' : ''} ajoutée{uploadSummary.inserted !== 1 ? 's' : ''} avec succès.
              </p>
            )}
            {uploadSummary.failed?.length > 0 && (
              <div className="text-safelight bg-safelight/5 border border-safelight/20 rounded-sm px-3 py-2">
                <p className="font-semibold mb-1">{uploadSummary.failed.length} fichier{uploadSummary.failed.length !== 1 ? 's' : ''} non ajouté{uploadSummary.failed.length !== 1 ? 's' : ''} :</p>
                <ul className="list-disc list-inside">
                  {uploadSummary.failed.map((f, i) => (
                    <li key={i}>{f.name} — {f.reason}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {photos.length === 0 ? (
          <p className="text-fog text-center py-10">Aucune photo dans cette galerie pour le moment.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {photos.map((p, idx) => (
              <div key={p.id} className="group relative bg-white border border-paperdim rounded-sm overflow-hidden">
                <img src={p.thumbUrl} alt={p.originalName} className="w-full aspect-square object-cover" loading="lazy" />
                <div className="absolute top-1.5 left-1.5 frame-number text-[10px] bg-ink/70 text-paper px-1.5 py-0.5 rounded-sm">
                  N°{String(idx + 1).padStart(3, '0')}
                </div>
                <button
                  onClick={() => handleDeletePhoto(p.id)}
                  className="absolute top-1.5 right-1.5 bg-ink/70 text-paper text-xs px-2 py-1 rounded-sm opacity-0 group-hover:opacity-100 transition-opacity hover:bg-safelight"
                >
                  Suppr.
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

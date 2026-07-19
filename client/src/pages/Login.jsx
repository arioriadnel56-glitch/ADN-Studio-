import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../App.jsx';

export default function Login() {
  const { login, token } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (token) {
    navigate('/admin', { replace: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { token: newToken, admin } = await api.login(code);
      login(newToken, admin);
      navigate('/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper flex items-center justify-center px-4 font-sans">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <p className="frame-number text-xs text-brass tracking-[0.2em] uppercase mb-2">Espace studio</p>
          <h1 className="font-display text-4xl text-ink">ADN-Studio</h1>
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-paperdim rounded-sm shadow-frame p-8 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Code d'accès</label>
            <input
              type="password"
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full border border-paperdim rounded-sm px-3 py-2.5 text-ink bg-paper focus:bg-white transition-colors tracking-wide text-center text-lg"
              placeholder="••••••••••"
            />
          </div>

          {error && (
            <p className="text-safelight text-sm bg-safelight/10 border border-safelight/30 rounded-sm px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-ink text-paper font-semibold py-2.5 rounded-sm hover:bg-inkraise transition-colors disabled:opacity-60"
          >
            {loading ? 'Connexion…' : 'Entrer'}
          </button>
        </form>

        <p className="text-center text-fog text-xs mt-6">
          ADN-Studio — livraison de photos, sans WhatsApp
        </p>
      </div>
    </div>
  );
}

import { Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect, createContext, useContext } from 'react';
import { api } from './api.js';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import GalleryDetail from './pages/GalleryDetail.jsx';
import PublicGallery from './pages/PublicGallery.jsx';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('adn_admin_token'));
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!token) {
      setChecking(false);
      return;
    }
    api
      .me(token)
      .then(({ admin }) => setAdmin(admin))
      .catch(() => {
        setToken(null);
        localStorage.removeItem('adn_admin_token');
      })
      .finally(() => setChecking(false));
  }, [token]);

  function login(newToken, adminData) {
    localStorage.setItem('adn_admin_token', newToken);
    setToken(newToken);
    setAdmin(adminData);
  }

  function logout() {
    localStorage.removeItem('adn_admin_token');
    setToken(null);
    setAdmin(null);
  }

  return (
    <AuthContext.Provider value={{ token, admin, login, logout, checking }}>
      {children}
    </AuthContext.Provider>
  );
}

function RequireAuth({ children }) {
  const { token, checking } = useAuth();
  if (checking) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center text-ink font-sans">
        Chargement…
      </div>
    );
  }
  if (!token) return <Navigate to="/admin/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="/admin/login" element={<Login />} />
        <Route
          path="/admin"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/galleries/:id"
          element={
            <RequireAuth>
              <GalleryDetail />
            </RequireAuth>
          }
        />
        <Route path="/g/:token" element={<PublicGallery />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

const BASE = '/api';

async function request(path, { method = 'GET', body, token, isForm } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new Error(data?.error || `Erreur (${res.status})`);
  }
  return data;
}

export const api = {
  login: (code) => request('/auth/login', { method: 'POST', body: { code } }),
  me: (token) => request('/auth/me', { token }),

  listGalleries: (token) => request('/admin/galleries', { token }),
  createGallery: (token, payload) => request('/admin/galleries', { method: 'POST', body: payload, token }),
  getGallery: (token, id) => request(`/admin/galleries/${id}`, { token }),
  updateGallery: (token, id, payload) => request(`/admin/galleries/${id}`, { method: 'PATCH', body: payload, token }),
  deleteGallery: (token, id) => request(`/admin/galleries/${id}`, { method: 'DELETE', token }),
  uploadPhotos: (token, id, formData) =>
    request(`/admin/galleries/${id}/photos`, { method: 'POST', body: formData, token, isForm: true }),
  deletePhoto: (token, id, photoId) =>
    request(`/admin/galleries/${id}/photos/${photoId}`, { method: 'DELETE', token }),

  verifyGallery: (galleryToken, phone) =>
    request(`/public/galleries/${galleryToken}/verify`, { method: 'POST', body: { phone } }),
  getPublicGallery: (galleryToken, accessToken) =>
    request(`/public/galleries/${galleryToken}`, { token: accessToken }),
};

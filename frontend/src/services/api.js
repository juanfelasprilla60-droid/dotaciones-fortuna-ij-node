const API_URL = (
    import.meta.env?.VITE_API_URL ||
    'http://localhost:3000/api'
).replace(/\/+$/, '');

const TOKEN_KEY = 'fortuna_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

const PUBLIC_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password'];

async function request(endpoint, options = {}) {
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const headers = new Headers(options.headers);
    headers.set('Accept', 'application/json');

    if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
    }

    const token = getToken();
    if (token && !PUBLIC_ENDPOINTS.includes(path)) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    let response;
    try {
        response = await fetch(`${API_URL}${path}`, { ...options, headers });
    } catch {
        throw new Error('No fue posible conectar con el servidor.');
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        if (response.status === 401 && token && !PUBLIC_ENDPOINTS.includes(path)) {
            clearToken();
            window.dispatchEvent(new Event('fortuna-session-expired'));
        }
        const error = new Error(data?.msg || data?.message || `Error HTTP ${response.status}`);
        error.status = response.status;
        error.errors = data?.errors;
        throw error;
    }

    return data;
}

export const api = {
    get: (endpoint) => request(endpoint, { method: 'GET' }),
    post: (endpoint, body) => request(endpoint, { method: 'POST', body: JSON.stringify(body ?? {}) }),
    put: (endpoint, body) => request(endpoint, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
    patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body: JSON.stringify(body ?? {}) }),
    delete: (endpoint) => request(endpoint, { method: 'DELETE' })
};

export default api;

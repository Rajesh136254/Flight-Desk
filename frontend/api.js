const apiOrigin = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') ?? '';
export function apiUrl(path) {
    const route = path.startsWith('/api/') ? path.slice(4) : path === '/api' ? '' : path;
    return `${apiOrigin}/api${route.startsWith('/') ? route : `/${route}`}`;
}

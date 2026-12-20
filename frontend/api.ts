const apiOrigin = (import.meta as ImportMeta & {env: {VITE_API_URL?: string}}).env.VITE_API_URL?.replace(/\/+$/, '') ?? '';

export function apiUrl(path: string) {
  const route = path.startsWith('/api/') ? path.slice(4) : path === '/api' ? '' : path;
  return `${apiOrigin}/api${route.startsWith('/') ? route : `/${route}`}`;
}
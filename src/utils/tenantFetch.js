// Adds the logged-in tenant to every data request, so the server uses that tenant's own database.
// Owner sessions (no tenantId) send no header and use the owner database.
import { getSuperuserCreds } from './superuserAuth';

const SESSION_KEY = 'easyflow.session';

export function installTenantFetch() {
  if (window.__easyflowTenantFetch) return;
  window.__easyflowTenantFetch = true;
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    // /api/tenant/reset (tenant admin "start new business") also needs the tenant header.
    const isData = url.startsWith('/api/collections/') || url === '/api/tenant/reset';
    // AI chat / AI-OCR: every tenant calls the same n8n webhook (set on the server); these headers
    // tell the server and the webhook which tenant and user the request came from.
    const isAi = url.startsWith('/api/ai-');
    if (isData || isAi) {
      let session = null;
      try {
        session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      } catch {
        session = null;
      }
      const tenantId = session?.tenantId || null;
      const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
      if (tenantId && !headers.has('X-Tenant-Id')) headers.set('X-Tenant-Id', tenantId);
      // Email settings are saved only with the superuser's credentials (see superuserAuth.js).
      if (url === '/api/collections/companySettings' && (init.method || 'GET').toUpperCase() === 'PUT') {
        const su = getSuperuserCreds();
        if (su) {
          headers.set('X-Superuser-Username', su.username);
          headers.set('X-Superuser-Password', su.password);
        }
      }
      if (isAi && session?.username && !headers.has('X-Username')) headers.set('X-Username', session.username);
      init = { ...init, headers };
    }
    return nativeFetch(input, init);
  };
}

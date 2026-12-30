import { readQueryParameter } from './drf/negotiation.js';
import { buildOrigin } from './drf/origin.js';
import type { Endpoint } from './endpoint.js';
import { PATHS } from './entities/paths.js';

const ROOT = '/api/';

/** Raiz da API: lista o endereço de cada cadastro. */
export const ROOT_ENDPOINT: Endpoint = {
  path: ROOT,
  access: 'authenticated',
  actions: {
    /** Monta os endereços, que repetem o `?format=` recebido, como no Django. */
    GET: async (request) => {
      const format = readQueryParameter(request, 'format');
      const suffix = format === null ? '' : `?format=${format}`;
      const links = Object.values(PATHS).map((path) => (
        [path.slice(ROOT.length, -1), `${buildOrigin(request)}${path}${suffix}`]
      ));
      return { status: 200, body: Object.fromEntries(links) };
    },
  },
};

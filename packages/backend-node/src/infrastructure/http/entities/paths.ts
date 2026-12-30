import type { EntityName } from '../../../domain/core/entity.js';

/** Endereço de cada cadastro, na ordem em que a raiz da API os lista. */
export const PATHS: Readonly<Record<EntityName, string>> = {
  collaborator: '/api/collaborators/',
  machine: '/api/machines/',
  software: '/api/software/',
  email: '/api/emails/',
  cellphone: '/api/cellphones/',
  wifi: '/api/wifi/',
  antiVirus: '/api/antivirus/',
  server: '/api/servers/',
  serverAccess: '/api/server-access/',
  serverErpAccess: '/api/erp-access/',
  dataDestroyed: '/api/data-destroyed/',
  penDrive: '/api/pen-drives/',
};

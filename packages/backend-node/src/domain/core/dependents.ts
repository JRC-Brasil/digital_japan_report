import type { BooleanField, EntityDefinition, IntegerField, ReferenceField, TextField, TimestampField } from './entity.js';

const MONTHS = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];

const YES: BooleanField = { type: 'boolean', default: true };
const NO: BooleanField = { type: 'boolean', default: false };
const INTEGER: IntegerField = { type: 'integer' };
const INSTANT: TimestampField = { type: 'timestamp' };
const OPTIONAL_INSTANT: TimestampField = { type: 'timestamp', default: null };
const COLLABORATOR: ReferenceField = { type: 'reference', to: 'collaborator' };
const MACHINE: ReferenceField = { type: 'reference', to: 'machine' };

/**
 * Descreve um texto obrigatório.
 *
 * @param maxLength - Quantidade máxima de caracteres.
 * @returns Campo de texto.
 */
function text(maxLength: number): TextField {
  return { type: 'text', maxLength };
}

/**
 * Descreve um texto que pode faltar ou ficar vazio.
 *
 * @param maxLength - Quantidade máxima de caracteres.
 * @returns Campo de texto.
 */
function optionalText(maxLength: number): TextField {
  return { type: 'text', maxLength, default: '' };
}

/**
 * Cria campos booleanos desmarcados por padrão.
 *
 * @param names - Nomes dos campos.
 * @returns Campos por nome.
 */
function flags(names: readonly string[]): Record<string, BooleanField> {
  return Object.fromEntries(names.map((name) => [name, NO]));
}

/** Contas de e-mail corporativas. */
const EMAIL: EntityDefinition = {
  name: 'email',
  fields: {
    email: text(255), remark: optionalText(255), emailCreation: INSTANT, until: OPTIONAL_INSTANT, collaborator: COLLABORATOR,
  },
  filters: ['collaborator'],
  search: ['email'],
  defaultSort: 'email',
};

/** Celulares corporativos. */
const CELLPHONE: EntityDefinition = {
  name: 'cellphone',
  fields: {
    model: text(255), operacionalSystem: text(100), phoneNumber: text(20), status: YES, approved: NO, havePassword: NO,
    firstSinc: optionalText(255), deviceId: optionalText(255), collaborator: COLLABORATOR,
  },
  filters: ['collaborator', 'status'],
  search: ['phoneNumber'],
  defaultSort: 'model',
};

/** Uso mensal das redes Wi-Fi. */
const WIFI: EntityDefinition = {
  name: 'wifi',
  fields: { wifiName: text(100), protection: text(100), ...flags(MONTHS), year: INTEGER, collaborator: COLLABORATOR },
  filters: ['collaborator', 'year'],
  search: ['wifiName'],
  defaultSort: 'year',
};

/** Atualização e verificação mensal do antivírus. */
const ANTIVIRUS: EntityDefinition = {
  name: 'antiVirus',
  fields: {
    ...flags(MONTHS.map((month) => `${month}Updated`)), ...flags(MONTHS.map((month) => `${month}Check`)),
    year: INTEGER, machine: MACHINE,
  },
  filters: ['machine', 'year'],
  search: [],
  defaultSort: 'year',
};

/** Servidores e seus backups. */
const SERVER: EntityDefinition = {
  name: 'server',
  fields: { haveBackup: NO, backupDate: OPTIONAL_INSTANT, machine: MACHINE },
  filters: ['machine', 'haveBackup'],
  search: [],
  defaultSort: 'backupDate',
};

/** Níveis de acesso ao servidor de arquivos. */
const SERVER_ACCESS: EntityDefinition = {
  name: 'serverAccess',
  fields: { ...flags(['level01', 'level02', 'level03', 'level04', 'level05', 'level06']), collaborator: COLLABORATOR },
  filters: ['collaborator'],
  search: [],
  defaultSort: null,
};

/** Módulos do ERP liberados. */
const SERVER_ERP_ACCESS: EntityDefinition = {
  name: 'serverErpAccess',
  fields: { ...flags(['purchase', 'sale', 'productionControl', 'service']), collaborator: COLLABORATOR },
  filters: ['collaborator'],
  search: [],
  defaultSort: null,
};

/** Destruição de dados de máquinas descartadas. */
const DATA_DESTROYED: EntityDefinition = {
  name: 'dataDestroyed',
  fields: { whenDataIsDestroyed: INSTANT, iCanDestroyData: NO, machine: MACHINE },
  filters: ['machine'],
  search: [],
  defaultSort: 'whenDataIsDestroyed',
};

/** Verificação de pen drives. */
const PEN_DRIVE: EntityDefinition = {
  name: 'penDrive',
  fields: { checkedDate: INSTANT, haveVirus: NO, collaborator: COLLABORATOR },
  filters: ['collaborator', 'haveVirus'],
  search: [],
  defaultSort: 'checkedDate',
};

/** Os nove cadastros dependentes. */
export const DEPENDENT_ENTITIES: readonly EntityDefinition[] = [
  EMAIL, CELLPHONE, WIFI, ANTIVIRUS, SERVER, SERVER_ACCESS, SERVER_ERP_ACCESS, DATA_DESTROYED, PEN_DRIVE,
];

import type { DateField, EntityDefinition, IntegerField, TextField } from './entity.js';
import { NO, optionalText, text, YES } from './fields.js';

const DATE: DateField = { type: 'date' };
const OPTIONAL_DATE: DateField = { type: 'date', default: null };

/**
 * Descreve um texto obrigatório que não se repete entre registros ativos.
 *
 * @param maxLength - Quantidade máxima de caracteres.
 * @returns Campo de texto.
 */
function uniqueText(maxLength: number): TextField {
  return { type: 'text', maxLength, unique: true };
}

/**
 * Descreve um inteiro que pode faltar.
 *
 * @param value - Valor padrão.
 * @returns Campo inteiro.
 */
function quantity(value: number): IntegerField {
  return { type: 'integer', default: value };
}

/** Pessoas que trabalham ou trabalharam na empresa. */
export const COLLABORATOR: EntityDefinition = {
  name: 'collaborator',
  fields: {
    fullName: uniqueText(255), domainUser: uniqueText(255), status: YES, permAcessInternet: NO, dateHired: DATE,
    fired: NO, dateFired: OPTIONAL_DATE, acessWifi: NO, adminPrivilege: NO, office: text(100),
  },
  filters: ['status', 'fired', 'office', 'adminPrivilege'],
  search: ['fullName', 'domainUser'],
  sort: ['fullName', 'dateHired'],
  defaultSort: 'fullName',
};

/** Computadores e notebooks. */
export const MACHINE: EntityDefinition = {
  name: 'machine',
  fields: {
    hostname: optionalText(255), model: text(255), type: text(50),
    serviceTag: uniqueText(100), operacionalSystem: text(100), ramMemory: text(50), diskMemory: text(50),
    ip: uniqueText(45), macAddress: uniqueText(17), administrator: text(255), codJdb: text(50), datePurchase: DATE,
    quantity: quantity(1), cryptoDisk: NO, cryptoUsb: NO, cryptoMemoryCard: NO, soldOut: NO, dateSoldOut: OPTIONAL_DATE,
  },
  filters: ['type', 'soldOut', 'cryptoDisk'],
  search: ['hostname', 'model', 'serviceTag', 'ip'],
  sort: ['model', 'datePurchase'],
  defaultSort: 'model',
};

/** Licenças de software. */
export const SOFTWARE: EntityDefinition = {
  name: 'software',
  fields: {
    softwareName: { type: 'text', maxLength: 255, default: null }, key: text(255), quantity: quantity(0),
    typeLicence: text(50), quantityPurchase: quantity(0), lastPurchaseDate: DATE, onUse: quantity(0),
    departament: text(100), observation: { type: 'text', default: '' }, expiresAt: OPTIONAL_DATE,
  },
  filters: ['typeLicence', 'departament'],
  search: ['softwareName', 'key'],
  sort: ['softwareName'],
  defaultSort: 'softwareName',
};

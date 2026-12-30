import { request } from 'node:http';
import type { Identity, Scenario } from './scenarios.js';

/** Resposta observável de um cenário, já sem valores que mudam a cada execução. */
export interface Observation {
  readonly name: string;
  readonly request: string;
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: unknown;
}

interface RawResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly text: string;
}

const COMMON_USER = { username: 'comum', password: 'senha-longa-1' };
const VOLATILE_HEADERS = new Set(['date', 'server', 'content-length', 'connection', 'keep-alive']);
const AUDIT_KEYS = new Set(['created_at', 'updated_at', 'deleted_at', 'last_generated']);
const JWT_PATTERN = /eyJ[\w-]+\.[\w-]+\.[\w-]+/g;

/**
 * Envia uma requisição HTTP sem seguir redirecionamentos.
 *
 * Usa `node:http` porque `fetch` não permite trocar o header Host.
 *
 * @param baseUrl - Endereço do backend.
 * @param method - Verbo HTTP.
 * @param path - Caminho com query string.
 * @param headers - Headers da requisição.
 * @param body - Corpo já serializado.
 * @returns Status, headers e corpo em texto.
 */
function send(
  baseUrl: string,
  method: string,
  path: string,
  headers: Record<string, string>,
  body?: string,
): Promise<RawResponse> {
  return new Promise((resolve, reject) => {
    const length = body === undefined ? {} : { 'Content-Length': String(Buffer.byteLength(body)) };
    const call = request(new URL(path, baseUrl), { method, headers: { ...headers, ...length } }, (response) => {
      let text = '';
      response.setEncoding('utf8');
      response.on('data', (chunk: string) => { text += chunk; });
      response.on('error', reject);
      response.on('end', () => {
        const entries = Object.entries(response.headers).map(([key, value]) => [key, String(value)]);
        const portableText = text.replaceAll(baseUrl, '<base>');
        resolve({ status: response.statusCode ?? 0, headers: Object.fromEntries(entries), text: portableText });
      });
    });
    call.on('error', reject);
    call.end(body);
  });
}

/**
 * Troca os valores voláteis do corpo por marcadores estáveis.
 *
 * Timestamps de auditoria mantêm o formato (separadores e fuso), com os
 * dígitos trocados por `d`; tokens JWT viram `<jwt>`.
 *
 * @param key - Chave do valor no objeto JSON.
 * @param value - Valor encontrado.
 * @returns Valor estável.
 */
function stabilize(key: string, value: unknown): unknown {
  if (typeof value !== 'string') return value;
  if (AUDIT_KEYS.has(key)) return value.replace(/\d(?=.*[-+]\d\d:\d\d$|.*Z$)/g, 'd');
  return value.replace(JWT_PATTERN, '<jwt>');
}

/**
 * Interpreta o corpo da resposta.
 *
 * @param response - Resposta HTTP crua.
 * @returns JSON estabilizado, `null` se vazio, ou apenas o tipo quando não é JSON.
 */
function readBody(response: RawResponse): unknown {
  if (response.text === '') return null;
  const contentType = response.headers['content-type'] ?? 'desconhecido';
  if (!contentType.startsWith('application/json')) return `<${contentType}>`;
  return JSON.parse(response.text, stabilize) as unknown;
}

/** Executa cenários em sequência, guardando tokens e ids criados. */
export class ScenarioRunner {
  private readonly tokens = new Map<Identity, string>();
  private readonly variables = new Map<string, string>();

  /**
   * @param baseUrl - Endereço do backend observado.
   */
  constructor(private readonly baseUrl: string) {}

  /** Autentica o admin, cria um usuário comum e o autentica. */
  async prepare(): Promise<void> {
    this.tokens.set('invalid', 'invalido');
    this.tokens.set('admin', await this.login('admin', 'admin123'));
    const created = await this.post('/api/auth/register/', COMMON_USER, this.tokens.get('admin'));
    if (created.status !== 201) {
      throw new Error(`Registro do usuário comum devolveu ${created.status}; esperado 201 em banco recém-semeado.`);
    }
    this.tokens.set('common', await this.login(COMMON_USER.username, COMMON_USER.password));
  }

  /**
   * Executa um cenário.
   *
   * @param scenario - Cenário a executar.
   * @returns Observação estável da resposta.
   */
  async run(scenario: Scenario): Promise<Observation> {
    const path = this.fill(scenario.path);
    const response = await send(this.baseUrl, scenario.method, path, this.buildHeaders(scenario), this.buildBody(scenario));
    this.remember(scenario, response);
    const headers = Object.entries(response.headers).filter(([name]) => !VOLATILE_HEADERS.has(name));
    return {
      name: scenario.name,
      request: `${scenario.method} ${scenario.path}`,
      status: response.status,
      headers: Object.fromEntries(headers.sort()),
      body: readBody(response),
    };
  }

  /**
   * Envia um POST JSON.
   *
   * @param path - Caminho da API.
   * @param body - Corpo da requisição.
   * @param token - Access token opcional.
   * @returns Resposta crua.
   */
  private post(path: string, body: unknown, token?: string): Promise<RawResponse> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    return send(this.baseUrl, 'POST', path, headers, JSON.stringify(body));
  }

  /**
   * Faz login.
   *
   * @param username - Usuário de teste.
   * @param password - Senha de teste.
   * @returns Access token.
   * @throws Error quando o login não devolve 200.
   */
  private async login(username: string, password: string): Promise<string> {
    const response = await this.post('/api/auth/login/', { username, password });
    if (response.status !== 200) throw new Error(`Login de "${username}" devolveu ${response.status}; esperado 200.`);
    return (JSON.parse(response.text) as { access: string }).access;
  }

  /**
   * Monta os headers do cenário.
   *
   * @param scenario - Cenário em execução.
   * @returns Headers com identidade e tipo de conteúdo.
   */
  private buildHeaders(scenario: Scenario): Record<string, string> {
    const token = this.tokens.get(scenario.identity ?? 'anonymous');
    const custom = Object.entries(scenario.headers ?? {}).map(([name, value]) => [name, this.fill(value)]);
    const hasBody = scenario.body !== undefined || scenario.rawBody !== undefined;
    return {
      Accept: 'application/json',
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(Object.fromEntries(custom) as Record<string, string>),
    };
  }

  /**
   * Serializa o corpo do cenário.
   *
   * @param scenario - Cenário em execução.
   * @returns Corpo em texto, ou `undefined` quando não há corpo.
   */
  private buildBody(scenario: Scenario): string | undefined {
    if (scenario.rawBody !== undefined) return scenario.rawBody;
    return scenario.body === undefined ? undefined : this.fill(JSON.stringify(scenario.body));
  }

  /**
   * Troca marcadores como `{refresh}` pelos valores guardados.
   *
   * @param text - Texto com marcadores.
   * @returns Texto preenchido.
   */
  private fill(text: string): string {
    return text.replace(/\{(refresh|access|collaborator|machine|created)\}/g, (marker, name: string) => {
      const value = this.variables.get(name);
      if (value === undefined) throw new Error(`Marcador ${marker} usado antes de existir um valor.`);
      return value;
    });
  }

  /**
   * Guarda o refresh token e os ids que os próximos cenários usam.
   *
   * @param scenario - Cenário executado.
   * @param response - Resposta recebida.
   */
  private remember(scenario: Scenario, response: RawResponse): void {
    if (scenario.keepRefresh) {
      const tokens = JSON.parse(response.text) as { refresh: string; access: string };
      this.variables.set('refresh', tokens.refresh);
      this.variables.set('access', tokens.access);
    }
    const resource = /^\/api\/(collaborator|machine)s\/$/.exec(scenario.path)?.[1];
    if (scenario.method !== 'POST' || response.status !== 201) return;
    const id = String((JSON.parse(response.text) as { id: number }).id);
    this.variables.set('created', id);
    if (resource) this.variables.set(resource, id);
  }
}

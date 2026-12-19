export const API_BASE = '/api/v1';

export interface LoginData {
  access_token: string;
  user: { id: number; username: string; email: string; display_name: string | null };
}

const key = 'anxin-business-login';
export function readLogin(): LoginData | null {
  try { return JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { return null; }
}
export function saveLogin(login: LoginData | null) {
  if (login) sessionStorage.setItem(key, JSON.stringify(login));
  else sessionStorage.removeItem(key);
  window.dispatchEvent(new Event('business-auth'));
}
export class BusinessError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
type Verb = 'GET' | 'POST' | 'PUT' | 'PATCH';

async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    const detail = Array.isArray(data?.detail) ? data.detail.map((v: {msg: string}) => v.msg).join('，') : data?.detail;
    throw new BusinessError(res.status, data?.message || detail || '服务暂时不可用，请重试');
  }
  return data;
}
let refreshing: Promise<LoginData> | undefined;
export function refreshLogin() {
  if (!refreshing) {
    refreshing = business<LoginData>('/auth/refresh', 'POST').then(login => { saveLogin(login); return login; })
      .catch(error => { if (error instanceof BusinessError && [400,401,404].includes(error.status)) saveLogin(null); throw error; })
      .finally(() => { refreshing = undefined; });
  }
  return refreshing;
}
export async function fetchWithLogin(path: string, init: RequestInit = {}): Promise<Response> {
  const login = readLogin();
  if (!login) throw new BusinessError(401, '请先登录');

  function send(token: string) {
    const headers = new Headers(init.headers);
    headers.set('Authorization', 'Bearer ' + token);
    return fetch(API_BASE + path, {...init, headers, credentials: 'include'});
  }

  const response = await send(login.access_token);
  if (response.status !== 401) return response;

  const fresh = await refreshLogin();
  return send(fresh.access_token);
}

export async function business<T>(path: string, method: Verb = 'GET', body?: unknown, privateApi = false): Promise<T> {
  const init: RequestInit = {method, credentials: 'include'};
  if (body !== undefined) {
    init.headers = {'Content-Type': 'application/json'};
    init.body = JSON.stringify(body);
  }
  const response = await (privateApi ? fetchWithLogin(path, init) : fetch(API_BASE + path, init));
  return readJson<T>(response);
}
export const money = (value: string | number | null | undefined) =>
  value == null ? '—' : '¥' + Number(value).toLocaleString('zh-CN', {
    minimumFractionDigits: Number(value) % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  });
export const dateText = (v?: string | null) => v ? new Date(v).toLocaleDateString('zh-CN') : '—';
export function errorText(e: unknown) { return e instanceof Error ? e.message : '请求失败，请重试'; }

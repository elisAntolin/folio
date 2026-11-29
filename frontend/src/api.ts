import type { DocumentContent } from "./components/BlockEditor/BlockEditor";

type Session = { accessToken: string; email: string; id: string };
export type Permission = "OWNER" | "EDITOR" | "VIEWER";
export type PageSummary = {
  id: string;
  categoryId: string | null;
  parentId: string | null;
  rootId: string;
  rootTitle: string;
  rootCreatedAt: string;
  lastEditedAt: string;
  recent: boolean;
  title: string;
  coverImageUrl: string | null;
  permission: Permission;
  favorite: boolean;
};
export type PageContent = { content: DocumentContent; version: number };
export type Member = { userId: string; email: string; permission: Permission };

let session: Session | null = null;
let refreshing: Promise<Session | null> | undefined;

export function reportApiError(error: unknown) {
  console.error(error);
  const message = error instanceof TypeError
    ? "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."
    : error instanceof Error ? error.message : "Não foi possível concluir a solicitação.";
  window.dispatchEvent(new CustomEvent("folio-api-error", { detail: message }));
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function check(response: Response) {
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    const messages: Record<number, string> = {
      400: "Dados inválidos. Confira as informações enviadas.",
      401: "Sua sessão expirou. Entre novamente.",
      403: "Você não tem permissão para realizar esta ação.",
      404: "Página não encontrada ou você não tem acesso a ela.",
      409: "A operação entrou em conflito com uma alteração existente.",
      410: "Este link expirou ou foi revogado.",
      429: "Muitas solicitações. Tente novamente mais tarde.",
    };
    const message = typeof error?.message === "string" && error.message
      ? error.message
      : messages[response.status] ?? (response.status >= 500
        ? "Ocorreu um erro no servidor. Tente novamente."
        : `Não foi possível concluir a solicitação (${response.status}).`);
    throw new ApiError(response.status, message);
  }
  return response;
}

function browserAuth(path: string, body?: object, sessionId?: string) {
  const headers = new Headers({ "X-Folio-CSRF": "1" });
  if (sessionId) headers.set("X-Folio-Session", sessionId);
  if (body) headers.set("Content-Type", "application/json");
  const send = () => fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers,
      body: body && JSON.stringify(body),
  });
  return navigator.locks ? navigator.locks.request("folio-session", send) : send();
}

export function restoreSession(expired?: Session) {
  if (session && session !== expired) return Promise.resolve(session);
  if (!refreshing) {
    refreshing = (async () => {
      const response = await browserAuth("/api/tokens/refresh", undefined, expired?.id);
      session = response.status === 401 || response.status === 409
        ? null
        : await (await check(response)).json() as Session;
      return session;
    })().finally(() => { refreshing = undefined; });
  }
  return refreshing;
}

export async function signIn(mode: "login" | "signup", input: object) {
  await refreshing?.catch(() => undefined);
  const endpoint = mode === "login" ? "login" : "register";
  session = await (await check(await browserAuth(`/api/users/${endpoint}`, input))).json() as Session;
}

export async function signOut() {
  const current = await (refreshing ?? restoreSession());
  if (current) await check(await browserAuth("/api/tokens/logout", undefined, current.id));
  session = null;
}

export function getSessionEmail() {
  return session?.email ?? "";
}

export async function api<T = void>(path: string, method = "GET", body?: object): Promise<T> {
  function send(current: Session) {
    const headers = new Headers({ Authorization: `Bearer ${current.accessToken}` });
    if (body) headers.set("Content-Type", "application/json");
    return fetch(`/api${path}`, { method, headers, body: body && JSON.stringify(body) });
  }

  const current = await restoreSession();
  if (!current) throw new Error("Entre para acessar o Folio.");
  let response = await send(current);
  if (response.status === 401) {
    const renewed = await restoreSession(current);
    if (renewed === null) {
      window.location.assign("/login");
      throw new ApiError(401, "Sua sessão expirou. Entre novamente.");
    }
    else response = await send(renewed);
  }
  await check(response);
  const type = response.headers.get("content-type");
  if (type?.includes("application/json")) return response.json() as Promise<T>;
  if (type?.startsWith("text/plain")) return await response.text() as T;
  return undefined as T;
}

export async function listPages(path = "/pages") {
  const pages: PageSummary[] = [];
  const size = 100;
  for (let page = 0; ; page += 1) {
    const batch = await api<PageSummary[]>(`${path}?page=${page}&size=${size}`);
    pages.push(...batch);
    if (batch.length < size) return pages;
  }
}

export function pageCoverImage(coverImageUrl: string | null, defaultImage: string) {
  if (!coverImageUrl || coverImageUrl === "/folio-cover.jpg") return defaultImage;
  if (!/^#[0-9a-f]{6}$/i.test(coverImageUrl)) return coverImageUrl;
  const image = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="${coverImageUrl}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(image)}`;
}

export function inviteMember(pageId: string, email: string, permission: string) {
  return api(`/pages/${pageId}/permissions`, "POST", {
    email,
    permission: permission === "editor" ? "EDITOR" : "VIEWER",
  });
}

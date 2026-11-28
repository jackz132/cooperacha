// Solo servidor: almacenamiento clave-valor.
//
// - En Vercel (o donde existan las variables de Upstash Redis) usa Redis por su
//   API REST, con fetch, sin dependencias.
// - En tu computadora, sin esas variables, guarda todo en .data/almacen.json.
//
// Variables que se aceptan (las crea la integración de Upstash en Vercel):
//   KV_REST_API_URL + KV_REST_API_TOKEN, UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN,
//   o cualquier <PREFIJO>_REST_API_URL + <PREFIJO>_REST_API_TOKEN
import "server-only";
import fs from "node:fs";
import path from "node:path";

// Si la integración se conectó con otro prefijo (p. ej. STORAGE_REST_API_URL),
// se busca cualquier par <PREFIJO>_REST_API_URL / <PREFIJO>_REST_API_TOKEN.
function credencialesRedis(): { url?: string; token?: string } {
  const e = process.env;
  if (e.KV_REST_API_URL && e.KV_REST_API_TOKEN) return { url: e.KV_REST_API_URL, token: e.KV_REST_API_TOKEN };
  if (e.UPSTASH_REDIS_REST_URL && e.UPSTASH_REDIS_REST_TOKEN) return { url: e.UPSTASH_REDIS_REST_URL, token: e.UPSTASH_REDIS_REST_TOKEN };
  for (const k of Object.keys(e)) {
    const m = k.match(/^(.+)_REST_API_URL$/);
    if (m && e[`${m[1]}_REST_API_TOKEN`]) return { url: e[k], token: e[`${m[1]}_REST_API_TOKEN`] };
  }
  return {};
}
const { url: URL_REDIS, token: TOKEN_REDIS } = credencialesRedis();
export const usaRedis = Boolean(URL_REDIS && TOKEN_REDIS);

async function redis<T>(...args: (string | number)[]): Promise<T> {
  const r = await fetch(URL_REDIS!, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN_REDIS}`, "content-type": "application/json" },
    body: JSON.stringify(args.map(String)),
    cache: "no-store",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(`Redis: ${d.error ?? r.status}`);
  return d.result as T;
}

// ---- Respaldo local (archivo) ----
type Entrada = { v?: string; h?: Record<string, string>; expira?: number };
const ARCHIVO = path.join(process.cwd(), ".data", "almacen.json");
const g = globalThis as unknown as { __almacen?: Map<string, Entrada> };

function local(): Map<string, Entrada> {
  if (g.__almacen) return g.__almacen;
  let m = new Map<string, Entrada>();
  try {
    m = new Map(Object.entries(JSON.parse(fs.readFileSync(ARCHIVO, "utf8"))));
  } catch {
    // Primera vez: trae las cooperachas guardadas por versiones anteriores.
    try {
      const viejas = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".data", "cooperachas.json"), "utf8"));
      for (const [id, c] of Object.entries(viejas)) m.set(`coop:${id}`, { v: JSON.stringify(c) });
    } catch {}
  }
  return (g.__almacen = m);
}

function guardarLocal() {
  try {
    fs.mkdirSync(path.dirname(ARCHIVO), { recursive: true });
    fs.writeFileSync(ARCHIVO, JSON.stringify(Object.fromEntries(local())));
  } catch (e) {
    console.error("No se pudo guardar .data/almacen.json:", e);
  }
}

function vivo(clave: string): Entrada | undefined {
  const e = local().get(clave);
  if (e?.expira && e.expira < Date.now()) {
    local().delete(clave);
    return undefined;
  }
  return e;
}

// ---- API común ----

export async function kvGet(clave: string): Promise<string | null> {
  if (usaRedis) return redis<string | null>("GET", clave);
  return vivo(clave)?.v ?? null;
}

// ex = segundos de vida; nx = solo si no existe. Devuelve si se guardó.
export async function kvSet(clave: string, valor: string, op: { ex?: number; nx?: boolean } = {}): Promise<boolean> {
  if (usaRedis) {
    const args: (string | number)[] = ["SET", clave, valor];
    if (op.ex) args.push("EX", op.ex);
    if (op.nx) args.push("NX");
    return (await redis<string | null>(...args)) === "OK";
  }
  if (op.nx && vivo(clave)) return false;
  local().set(clave, { v: valor, expira: op.ex ? Date.now() + op.ex * 1000 : undefined });
  guardarLocal();
  return true;
}

export async function kvDel(clave: string): Promise<void> {
  if (usaRedis) {
    await redis("DEL", clave);
    return;
  }
  local().delete(clave);
  guardarLocal();
}

export async function kvHset(clave: string, campo: string, valor: string): Promise<void> {
  if (usaRedis) {
    await redis("HSET", clave, campo, valor);
    return;
  }
  const e = vivo(clave) ?? {};
  e.h = { ...(e.h ?? {}), [campo]: valor };
  local().set(clave, e);
  guardarLocal();
}

export async function kvHgetall(clave: string): Promise<Record<string, string>> {
  if (usaRedis) {
    const plano = (await redis<string[] | null>("HGETALL", clave)) ?? [];
    const out: Record<string, string> = {};
    for (let i = 0; i < plano.length; i += 2) out[plano[i]] = plano[i + 1];
    return out;
  }
  return { ...(vivo(clave)?.h ?? {}) };
}

// Candado sencillo: una sola operación a la vez sobre `clave`, aunque haya
// varios servidores (Vercel). Reintenta unos segundos antes de rendirse.
export async function conCandado<T>(clave: string, fn: () => Promise<T>): Promise<T> {
  const llave = `candado:${clave}`;
  for (let i = 0; i < 40; i++) {
    if (await kvSet(llave, "1", { ex: 60, nx: true })) {
      try {
        return await fn();
      } finally {
        await kvDel(llave).catch(() => {});
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Hay otra operación en curso, intenta de nuevo en unos segundos");
}

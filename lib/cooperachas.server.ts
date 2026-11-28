// Solo servidor: cooperachas (regalos grupales).
// Se guardan en .data/cooperachas.json para que sobrevivan reinicios: una
// cooperacha puede durar días mientras el grupo junta el dinero.
// El servidor solo conoce la llave PÚBLICA de la tarjeta; el secreto vive
// en el teléfono de quien organiza.
import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

export type Aporte = { nombre: string; monto: number; mensaje?: string; firma: string; fecha: number };

export type Cooperacha = {
  id: string;
  para: string;
  organizador: string;
  mensaje?: string;
  meta: number;
  tarjeta: string; // llave pública
  creada: number;
  aportes: Aporte[];
};

const ARCHIVO = path.join(process.cwd(), ".data", "cooperachas.json");
const g = globalThis as unknown as { __cooperachas?: Map<string, Cooperacha> };
const todas: Map<string, Cooperacha> = (g.__cooperachas ??= cargar());

function cargar(): Map<string, Cooperacha> {
  try {
    return new Map(Object.entries(JSON.parse(fs.readFileSync(ARCHIVO, "utf8"))));
  } catch {
    return new Map();
  }
}

function guardar() {
  fs.mkdirSync(path.dirname(ARCHIVO), { recursive: true });
  fs.writeFileSync(ARCHIVO, JSON.stringify(Object.fromEntries(todas)));
}

export const total = (c: Cooperacha) => Math.round(c.aportes.reduce((a, x) => a + x.monto, 0) * 100) / 100;
export const falta = (c: Cooperacha) => Math.max(0, Math.round((c.meta - total(c)) * 100) / 100);

export function crearCooperacha(d: Omit<Cooperacha, "id" | "creada" | "aportes">): Cooperacha {
  const c: Cooperacha = { ...d, id: randomBytes(6).toString("base64url"), creada: Date.now(), aportes: [] };
  todas.set(c.id, c);
  guardar();
  return c;
}

export function obtenerCooperacha(id: string) {
  return todas.get(id);
}

export function agregarAporte(id: string, a: Aporte) {
  const c = todas.get(id);
  if (!c) return;
  c.aportes.push(a);
  guardar();
}

export function cooperachaPublica(c: Cooperacha) {
  return { ...c, total: total(c), falta: falta(c), completa: falta(c) === 0 };
}

// Un aporte a la vez por cooperacha, para no pasarnos de la meta si dos
// personas aportan al mismo tiempo.
const colas = new Map<string, Promise<unknown>>();
export function enCola<T>(id: string, fn: () => Promise<T>): Promise<T> {
  const previo = colas.get(id) ?? Promise.resolve();
  const siguiente = previo.catch(() => {}).then(fn);
  colas.set(id, siguiente);
  return siguiente;
}

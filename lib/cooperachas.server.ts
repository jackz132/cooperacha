// Solo servidor: cooperachas (regalos grupales), en Redis o en archivo local.
// El servidor solo conoce la llave PÚBLICA de la tarjeta; el secreto vive
// en el teléfono de quien organiza.
import "server-only";
import { randomBytes } from "node:crypto";
import { conCandado, kvGet, kvSet } from "./almacen.server";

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

export const total = (c: Cooperacha) => Math.round(c.aportes.reduce((a, x) => a + x.monto, 0) * 100) / 100;
export const falta = (c: Cooperacha) => Math.max(0, Math.round((c.meta - total(c)) * 100) / 100);

async function guardar(c: Cooperacha) {
  await kvSet(`coop:${c.id}`, JSON.stringify(c));
}

export async function crearCooperacha(d: Omit<Cooperacha, "id" | "creada" | "aportes">): Promise<Cooperacha> {
  const c: Cooperacha = { ...d, id: randomBytes(6).toString("base64url"), creada: Date.now(), aportes: [] };
  await guardar(c);
  return c;
}

export async function obtenerCooperacha(id: string): Promise<Cooperacha | undefined> {
  const t = await kvGet(`coop:${id}`);
  return t ? JSON.parse(t) : undefined;
}

export async function agregarAporte(c: Cooperacha, a: Aporte) {
  c.aportes.push(a);
  await guardar(c);
}

export function cooperachaPublica(c: Cooperacha) {
  return { ...c, total: total(c), falta: falta(c), completa: falta(c) === 0 };
}

// Un aporte a la vez por cooperacha (aunque haya varios servidores), para no
// pasarnos de la meta si dos personas aportan al mismo tiempo.
export const enCola = <T,>(id: string, fn: () => Promise<T>) => conCandado(`coop:${id}`, fn);

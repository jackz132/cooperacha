// Solo servidor: cobros en caja (Redis en Vercel, archivo local en tu compu).
// Un cobro vive 10 minutos; su código de 4 dígitos solo se reserva mientras
// está pendiente.
import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { kvGet, kvSet } from "./almacen.server";

export type EstadoCobro = "pendiente" | "procesando" | "pagado" | "expirado";

export type Cobro = {
  id: string;
  codigo: string; // 4 dígitos que el cliente puede teclear
  monto: number; // pesos
  estado: EstadoCobro;
  creado: number;
  // Transacción que el servidor preparó (para verificar que la firmada es la misma)
  mensajePreparado?: string;
  ultimoBloqueValido?: number;
  tarjeta?: string;
  firma?: string;
};

const EXPIRA_S = 10 * 60;
const GUARDAR_S = 24 * 60 * 60; // el registro del cobro se conserva un día

function vigente(c: Cobro): Cobro {
  if (c.estado === "pendiente" && Date.now() - c.creado > EXPIRA_S * 1000) c.estado = "expirado";
  return c;
}

export async function guardarCobro(c: Cobro) {
  await kvSet(`cobro:${c.id}`, JSON.stringify(c), { ex: GUARDAR_S });
}

export async function crearCobro(monto: number): Promise<Cobro> {
  const id = randomUUID();
  for (let i = 0; i < 30; i++) {
    const codigo = String(randomInt(1000, 10000));
    if (await kvSet(`codigo:${codigo}`, id, { ex: EXPIRA_S, nx: true })) {
      const c: Cobro = { id, codigo, monto, estado: "pendiente", creado: Date.now() };
      await guardarCobro(c);
      return c;
    }
  }
  throw new Error("No hay códigos libres, intenta de nuevo");
}

export async function obtenerCobro(id: string): Promise<Cobro | undefined> {
  const t = await kvGet(`cobro:${id}`);
  return t ? vigente(JSON.parse(t)) : undefined;
}

export async function buscarPorCodigo(codigo: string): Promise<Cobro | undefined> {
  const id = await kvGet(`codigo:${codigo}`);
  if (!id) return undefined;
  const c = await obtenerCobro(id);
  return c?.estado === "pendiente" ? c : undefined;
}

// Lo que se puede mostrar a cualquiera.
export function cobroPublico(c: Cobro) {
  return { id: c.id, codigo: c.codigo, monto: c.monto, estado: c.estado, tarjeta: c.tarjeta, firma: c.firma };
}

export function mensajeEstado(c: Cobro): string {
  switch (c.estado) {
    case "pagado": return "Este cobro ya fue pagado";
    case "procesando": return "Este cobro se está pagando en este momento";
    case "expirado": return "Este cobro expiró; pide uno nuevo en caja";
    default: return "";
  }
}

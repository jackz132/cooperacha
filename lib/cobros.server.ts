// Solo servidor: cobros en caja, guardados en memoria.
// Para el hackathon basta; si reinicias `npm run dev` se pierden los cobros
// pendientes (las tarjetas y saldos NO, esos viven en Solana).
import "server-only";
import { randomInt, randomUUID } from "node:crypto";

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

const EXPIRA_MS = 10 * 60 * 1000;

// globalThis sobrevive a la recarga en caliente de `next dev`.
const g = globalThis as unknown as { __cobros?: Map<string, Cobro> };
const cobros: Map<string, Cobro> = (g.__cobros ??= new Map());

function vigente(c: Cobro): Cobro {
  if (c.estado === "pendiente" && Date.now() - c.creado > EXPIRA_MS) c.estado = "expirado";
  return c;
}

export function crearCobro(monto: number): Cobro {
  const ocupados = new Set(
    [...cobros.values()]
      .map(vigente)
      .filter((c) => c.estado === "pendiente" || c.estado === "procesando")
      .map((c) => c.codigo)
  );
  let codigo: string;
  do codigo = String(randomInt(1000, 10000));
  while (ocupados.has(codigo));

  const c: Cobro = { id: randomUUID(), codigo, monto, estado: "pendiente", creado: Date.now() };
  cobros.set(c.id, c);
  return c;
}

export function obtenerCobro(id: string): Cobro | undefined {
  const c = cobros.get(id);
  return c ? vigente(c) : undefined;
}

export function buscarPorCodigo(codigo: string): Cobro | undefined {
  return [...cobros.values()].map(vigente).find((c) => c.codigo === codigo && c.estado === "pendiente");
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

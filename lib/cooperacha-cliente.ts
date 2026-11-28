// Cliente: tipos y utilidades de la cooperacha.
// El secreto de la tarjeta del regalo se guarda en el teléfono de quien
// organiza (localStorage), nunca en la URL que se comparte con el grupo.

export type AportePublico = { nombre: string; monto: number; mensaje?: string; firma: string; fecha: number };
export type CooperachaPublica = {
  id: string;
  para: string;
  organizador: string;
  mensaje?: string;
  meta: number;
  tarjeta: string;
  total: number;
  falta: number;
  completa: boolean;
  aportes: AportePublico[];
};

export async function obtenerCooperacha(id: string): Promise<CooperachaPublica> {
  const r = await fetch(`/api/cooperachas/${id}`, { cache: "no-store" });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d.cooperacha;
}

const CLAVE = "cooperacha_organizo";

export function guardarComoOrganizador(id: string, hashTarjeta: string) {
  try {
    const m = JSON.parse(localStorage.getItem(CLAVE) ?? "{}");
    m[id] = hashTarjeta;
    localStorage.setItem(CLAVE, JSON.stringify(m));
  } catch {}
}

export function hashDeOrganizador(id: string): string | null {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? "{}")[id] ?? null;
  } catch {
    return null;
  }
}

export function listaNombres(nombres: string[]): string {
  const unicos = [...new Set(nombres)];
  if (unicos.length <= 1) return unicos.join("");
  return `${unicos.slice(0, -1).join(", ")} y ${unicos.at(-1)}`;
}

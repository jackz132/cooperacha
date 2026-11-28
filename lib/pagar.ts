// Cliente: pagar un cobro con una tarjeta y recordar tarjetas en el teléfono.

import { Keypair, Transaction } from "@solana/web3.js";
import { leerEnlace, type DatosTarjeta } from "./enlace";

export type CobroPublico = {
  id: string;
  codigo: string;
  monto: number;
  estado: "pendiente" | "procesando" | "pagado" | "expirado";
  tarjeta?: string;
  firma?: string;
};

const deBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aBase64 = (u: Uint8Array) => {
  let s = "";
  u.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
};

async function postJson(url: string, body: unknown) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? `Error ${r.status}`);
  return d;
}

export async function buscarCobro(codigo: string): Promise<CobroPublico> {
  const r = await fetch(`/api/cobros?codigo=${encodeURIComponent(codigo)}`);
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d.cobro;
}

export async function obtenerCobro(id: string): Promise<CobroPublico> {
  const r = await fetch(`/api/cobros/${id}`, { cache: "no-store" });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d.cobro;
}

export async function consultarSaldo(tarjeta: string): Promise<number> {
  const r = await fetch(`/api/saldo?tarjeta=${tarjeta}`, { cache: "no-store" });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error);
  return d.saldo;
}

// 1) el servidor arma la quema y firma como quien paga la comisión,
// 2) la tarjeta firma aquí, en el teléfono,
// 3) el servidor verifica y la envía a Solana.
export async function pagarCobro(cobroId: string, llave: Keypair): Promise<CobroPublico> {
  const { tx } = await postJson(`/api/cobros/${cobroId}/preparar`, { tarjeta: llave.publicKey.toBase58() });
  const t = Transaction.from(deBase64(tx));
  t.partialSign(llave);
  const { cobro } = await postJson(`/api/cobros/${cobroId}/pagar`, { tx: aBase64(t.serialize()) });
  return cobro;
}

// ---- Tarjetas guardadas en este teléfono (localStorage) ----
// Se guarda el mismo contenido del link, así que es igual de sensible que el link.

const CLAVE = "cooperacha_tarjetas";

export function guardarTarjeta(hash: string) {
  try {
    const d = leerEnlace(hash);
    if (!d) return;
    const lista: string[] = JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
    const pk = d.llave.publicKey.toBase58();
    const sinRepetir = lista.filter((h) => leerEnlace(h)?.llave.publicKey.toBase58() !== pk);
    localStorage.setItem(CLAVE, JSON.stringify([hash.replace(/^#/, ""), ...sinRepetir].slice(0, 20)));
  } catch {
    /* sin almacenamiento disponible: no pasa nada */
  }
}

export function tarjetasGuardadas(): { hash: string; datos: DatosTarjeta }[] {
  try {
    const lista: string[] = JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
    return lista.flatMap((hash) => {
      const datos = leerEnlace(hash);
      return datos ? [{ hash, datos }] : [];
    });
  } catch {
    return [];
  }
}

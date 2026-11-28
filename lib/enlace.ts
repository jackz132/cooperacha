// Codifica y decodifica la tarjeta dentro del link.
//
// Todo va en el fragmento (#...) de la URL: el navegador NUNCA lo manda al
// servidor, así que la llave secreta de la tarjeta solo la conoce quien
// tiene el link. Funciona como dinero en efectivo: quien tenga el link,
// puede gastar el saldo.

import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";

export type DatosTarjeta = {
  llave: Keypair;
  para?: string;
  mensaje?: string;
  coop?: string; // id de la cooperacha, si fue un regalo grupal
};

export function hashTarjeta(d: DatosTarjeta): string {
  const params = new URLSearchParams();
  params.set("k", bs58.encode(d.llave.secretKey));
  if (d.para) params.set("para", d.para);
  if (d.mensaje) params.set("msg", d.mensaje);
  if (d.coop) params.set("coop", d.coop);
  return params.toString();
}

export function crearEnlace(base: string, d: DatosTarjeta): string {
  return `${base}/t#${hashTarjeta(d)}`;
}

export function leerEnlace(hash: string): DatosTarjeta | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const k = params.get("k");
  if (!k) return null;
  try {
    const llave = Keypair.fromSecretKey(bs58.decode(k));
    return {
      llave,
      para: params.get("para") ?? undefined,
      mensaje: params.get("msg") ?? undefined,
      coop: params.get("coop") ?? undefined,
    };
  } catch {
    return null;
  }
}

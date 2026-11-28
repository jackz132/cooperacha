// Solo servidor: carga la llave del negocio (autoridad del mint y quien paga
// las comisiones). Nunca importes este archivo desde un componente cliente.
import "server-only";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import bs58 from "bs58";
import { MINT, RPC_URL } from "./config";

export function conexion() {
  return new Connection(process.env.RPC_URL ?? RPC_URL, "confirmed");
}

export function llaveNegocio(): Keypair {
  const s = process.env.NEGOCIO_SECRET;
  if (!s) throw new Error("Falta NEGOCIO_SECRET en .env.local (corre npm run crear-negocio)");
  return Keypair.fromSecretKey(bs58.decode(s));
}

export function mintNegocio(): PublicKey {
  if (!MINT) throw new Error("Falta NEXT_PUBLIC_MINT en .env.local (corre npm run crear-negocio)");
  return new PublicKey(MINT);
}

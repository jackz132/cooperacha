// Solo servidor: emitir saldo del negocio a una tarjeta (mintTo).
import "server-only";
import { PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { conexion, llaveNegocio, mintNegocio } from "./negocio.server";
import { registrarMovimiento } from "./panel.server";
import { DECIMALES } from "./config";

export async function emitirSaldo(dueno: PublicKey, monto: number) {
  const conn = conexion();
  const negocio = llaveNegocio();
  const mint = mintNegocio();
  const cuenta = await getOrCreateAssociatedTokenAccount(conn, negocio, mint, dueno);
  const unidades = BigInt(Math.round(monto * 10 ** DECIMALES));
  const firma = await mintTo(conn, negocio, mint, cuenta.address, negocio, unidades);
  await registrarMovimiento(firma, "venta", monto, cuenta.address.toBase58());
  return { firma, cuenta: cuenta.address.toBase58() };
}

// GET /api/saldo?tarjeta=<llave pública> — saldo de una tarjeta.
// Lo consulta el servidor para que funcione aunque el navegador no pueda
// llegar al RPC (red local, celular en la misma Wi-Fi, etc.).
// Solo recibe la llave PÚBLICA de la tarjeta, nunca el secreto.

import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { conexion, mintNegocio } from "@/lib/negocio.server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const tarjeta = new URL(req.url).searchParams.get("tarjeta");
  let dueno: PublicKey;
  try {
    dueno = new PublicKey(String(tarjeta));
  } catch {
    return NextResponse.json({ error: "Llave de tarjeta inválida" }, { status: 400 });
  }

  const cuenta = getAssociatedTokenAddressSync(mintNegocio(), dueno);
  try {
    const b = await conexion().getTokenAccountBalance(cuenta);
    return NextResponse.json({ saldo: b.value.uiAmount ?? 0, cuenta: cuenta.toBase58(), existe: true });
  } catch {
    // La cuenta aún no existe (tarjeta sin emitir o recién emitida).
    return NextResponse.json({ saldo: 0, cuenta: cuenta.toBase58(), existe: false });
  }
}

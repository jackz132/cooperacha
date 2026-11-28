// GET /api/estado — diagnóstico rápido (sin secretos): qué almacenamiento y
// qué red usa este despliegue, y si la llave del negocio tiene SOL.

import { NextResponse } from "next/server";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { usaRedis, kvGet, kvSet } from "@/lib/almacen.server";
import { conexion, llaveNegocio, mintNegocio } from "@/lib/negocio.server";
import { NEGOCIO_NOMBRE, RPC_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const estado: Record<string, unknown> = {
    negocio: NEGOCIO_NOMBRE,
    red: RPC_URL,
    almacen: usaRedis ? "redis" : "archivo local (no persiste en Vercel)",
  };
  try {
    const prueba = String(Date.now());
    await kvSet("estado:prueba", prueba, { ex: 60 });
    estado.almacenFunciona = (await kvGet("estado:prueba")) === prueba;
  } catch (e) {
    estado.almacenFunciona = false;
    estado.errorAlmacen = e instanceof Error ? e.message : String(e);
  }
  try {
    estado.mint = mintNegocio().toBase58();
    const sol = await conexion().getBalance(llaveNegocio().publicKey);
    estado.solDelNegocio = sol / LAMPORTS_PER_SOL;
  } catch (e) {
    estado.errorSolana = e instanceof Error ? e.message : String(e);
  }
  return NextResponse.json(estado);
}

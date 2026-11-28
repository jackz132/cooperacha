// POST /api/cooperachas — crear un regalo grupal.
// { para, organizador, mensaje?, meta, tarjeta: <llave pública> }

import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { cooperachaPublica, crearCooperacha } from "@/lib/cooperachas.server";

export const dynamic = "force-dynamic";

const texto = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const para = texto(b.para, 40);
  const organizador = texto(b.organizador, 40);
  const mensaje = texto(b.mensaje, 200) || undefined;
  const meta = Math.round(Number(b.meta) * 100) / 100;

  if (!para || !organizador) return NextResponse.json({ error: "Faltan los nombres" }, { status: 400 });
  if (!Number.isFinite(meta) || meta < 50 || meta > 20_000) {
    return NextResponse.json({ error: "La meta debe estar entre $50 y $20,000" }, { status: 400 });
  }
  let tarjeta: string;
  try {
    tarjeta = new PublicKey(String(b.tarjeta)).toBase58();
  } catch {
    return NextResponse.json({ error: "Llave de tarjeta inválida" }, { status: 400 });
  }

  const c = await crearCooperacha({ para, organizador, mensaje, meta, tarjeta });
  return NextResponse.json({ cooperacha: cooperachaPublica(c) });
}

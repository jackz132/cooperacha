// POST /api/panel { pin } — resumen del negocio (POST para no poner el PIN en la URL).

import { NextResponse } from "next/server";
import { pinValido } from "@/lib/pin.server";
import { resumenNegocio } from "@/lib/panel.server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!pinValido(body.pin)) return NextResponse.json({ error: "PIN incorrecto" }, { status: 401 });
  try {
    return NextResponse.json(await resumenNegocio());
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: `No se pudo leer Solana: ${e instanceof Error ? e.message : e}` }, { status: 500 });
  }
}

// POST /api/cobros           — la caja crea un cobro (requiere PIN)
// GET  /api/cobros?codigo=…  — el cliente busca un cobro por su código

import { NextResponse } from "next/server";
import { buscarPorCodigo, cobroPublico, crearCobro } from "@/lib/cobros.server";
import { pinValido } from "@/lib/pin.server";

export const dynamic = "force-dynamic";
const MONTO_MAX = 10_000;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!pinValido(body.pin)) return NextResponse.json({ error: "PIN incorrecto" }, { status: 401 });

  const monto = Math.round(Number(body.monto) * 100) / 100;
  if (!Number.isFinite(monto) || monto <= 0 || monto > MONTO_MAX) {
    return NextResponse.json({ error: `El monto debe estar entre 0.01 y ${MONTO_MAX}` }, { status: 400 });
  }
  return NextResponse.json({ cobro: cobroPublico(await crearCobro(monto)) });
}

export async function GET(req: Request) {
  const codigo = new URL(req.url).searchParams.get("codigo")?.trim() ?? "";
  if (!/^\d{4}$/.test(codigo)) return NextResponse.json({ error: "El código son 4 dígitos" }, { status: 400 });

  const c = await buscarPorCodigo(codigo);
  if (!c) return NextResponse.json({ error: "No hay un cobro pendiente con ese código" }, { status: 404 });
  return NextResponse.json({ cobro: cobroPublico(c) });
}

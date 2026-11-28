// GET /api/cobros/:id — estado de un cobro (la caja lo consulta cada 2 s).

import { NextResponse } from "next/server";
import { cobroPublico, obtenerCobro } from "@/lib/cobros.server";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await obtenerCobro(id);
  if (!c) return NextResponse.json({ error: "Cobro no encontrado" }, { status: 404 });
  return NextResponse.json({ cobro: cobroPublico(c) });
}

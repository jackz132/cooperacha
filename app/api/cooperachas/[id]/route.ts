// GET /api/cooperachas/:id — progreso y aportes (público, sin secretos).

import { NextResponse } from "next/server";
import { cooperachaPublica, obtenerCooperacha } from "@/lib/cooperachas.server";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await obtenerCooperacha(id);
  if (!c) return NextResponse.json({ error: "No encontramos esta cooperacha" }, { status: 404 });
  return NextResponse.json({ cooperacha: cooperachaPublica(c) });
}

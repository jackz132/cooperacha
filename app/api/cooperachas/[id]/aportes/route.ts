// POST /api/cooperachas/:id/aportes { nombre, monto, mensaje? }
//
// DEMO: el pago es SIMULADO. En producción, aquí se confirma el pago real
// (tarjeta bancaria, SPEI o Solana Pay en USDC) y solo entonces se emite.
// Cada aporte se emite al instante a la tarjeta del regalo en Solana, así
// que cada uno es verificable en el Explorer.

import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import {
  agregarAporte, cooperachaPublica, enCola, falta, obtenerCooperacha,
} from "@/lib/cooperachas.server";
import { emitirSaldo } from "@/lib/emitir.server";
import { formatoPesos } from "@/lib/config";

export const dynamic = "force-dynamic";

const MINIMO = 10;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const nombre = String(b.nombre ?? "").trim().slice(0, 40);
  const mensaje = String(b.mensaje ?? "").trim().slice(0, 140) || undefined;
  const monto = Math.round(Number(b.monto) * 100) / 100;

  if (!nombre) return NextResponse.json({ error: "Escribe tu nombre" }, { status: 400 });
  if (!Number.isFinite(monto) || monto < MINIMO) {
    return NextResponse.json({ error: `El aporte mínimo es ${formatoPesos(MINIMO)}` }, { status: 400 });
  }

  return enCola(id, async () => {
    // (si otra persona está aportando al mismo tiempo, espera su turno)
    const c = await obtenerCooperacha(id);
    if (!c) return NextResponse.json({ error: "No encontramos esta cooperacha" }, { status: 404 });

    const restante = falta(c);
    if (restante === 0) return NextResponse.json({ error: "¡Ya se alcanzó la meta!" }, { status: 409 });
    if (monto > restante) {
      return NextResponse.json({ error: `Solo faltan ${formatoPesos(restante)} para la meta` }, { status: 400 });
    }

    try {
      const { firma } = await emitirSaldo(new PublicKey(c.tarjeta), monto);
      await agregarAporte(c, { nombre, monto, mensaje, firma, fecha: Date.now() });
      return NextResponse.json({ cooperacha: cooperachaPublica(c), firma });
    } catch (e) {
      console.error(e);
      return NextResponse.json({ error: `No se pudo registrar el aporte: ${e instanceof Error ? e.message : e}` }, { status: 500 });
    }
  }).catch((e) => NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 503 }));
}

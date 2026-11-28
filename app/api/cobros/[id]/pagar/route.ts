// POST /api/cobros/:id/pagar  { tx: <transacción firmada por la tarjeta, base64> }
//
// Verifica que sea EXACTAMENTE la transacción que preparamos y que las firmas
// sean válidas, la envía a Solana y marca el cobro como pagado.

import { NextResponse } from "next/server";
import { PublicKey, Transaction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { conexion, mintNegocio } from "@/lib/negocio.server";
import { registrarMovimiento } from "@/lib/panel.server";
import { cobroPublico, guardarCobro, mensajeEstado, obtenerCobro } from "@/lib/cobros.server";
import { conCandado } from "@/lib/almacen.server";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  return conCandado(`cobro:${id}`, async () => {
    const c = await obtenerCobro(id);
    if (!c) return NextResponse.json({ error: "Cobro no encontrado" }, { status: 404 });
    if (c.estado !== "pendiente") return NextResponse.json({ error: mensajeEstado(c) }, { status: 409 });
    if (!c.mensajePreparado || !c.ultimoBloqueValido || !c.tarjeta) {
      return NextResponse.json({ error: "Primero hay que preparar el pago" }, { status: 409 });
    }

    let tx: Transaction;
    try {
      tx = Transaction.from(Buffer.from(String(body.tx), "base64"));
    } catch {
      return NextResponse.json({ error: "Transacción inválida" }, { status: 400 });
    }
    if (tx.serializeMessage().toString("base64") !== c.mensajePreparado) {
      return NextResponse.json({ error: "La transacción no coincide con el cobro" }, { status: 400 });
    }
    if (!tx.verifySignatures()) {
      return NextResponse.json({ error: "Falta la firma de la tarjeta o es inválida" }, { status: 400 });
    }

    c.estado = "procesando";
    await guardarCobro(c);
    try {
      const conn = conexion();
      const firma = await conn.sendRawTransaction(tx.serialize());
      const r = await conn.confirmTransaction(
        { signature: firma, blockhash: tx.recentBlockhash!, lastValidBlockHeight: c.ultimoBloqueValido },
        "confirmed"
      );
      if (r.value.err) throw new Error(JSON.stringify(r.value.err));

      c.estado = "pagado";
      c.firma = firma;
      await guardarCobro(c);
      const cuenta = getAssociatedTokenAddressSync(mintNegocio(), new PublicKey(c.tarjeta));
      await registrarMovimiento(firma, "canje", c.monto, cuenta.toBase58());
      return NextResponse.json({ cobro: cobroPublico(c) });
    } catch (e) {
      console.error(e);
      // Se puede reintentar: hay que volver a preparar (blockhash nuevo).
      c.estado = "pendiente";
      c.mensajePreparado = undefined;
      await guardarCobro(c);
      return NextResponse.json({ error: `El pago no se completó: ${e instanceof Error ? e.message : e}` }, { status: 500 });
    }
  }).catch((e) => NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 503 }));
}

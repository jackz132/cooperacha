// POST /api/cobros/:id/preparar  { tarjeta: <llave pública> }
//
// Arma la transacción de canje: QUEMA el monto del cobro de la cuenta de la
// tarjeta. El negocio paga la comisión (fee payer) y firma su parte aquí; la
// tarjeta firma la suya en el teléfono del cliente. Sin la firma de la
// tarjeta, nadie puede gastar su saldo.

import { NextResponse } from "next/server";
import { PublicKey, Transaction } from "@solana/web3.js";
import { createBurnCheckedInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { conexion, llaveNegocio, mintNegocio } from "@/lib/negocio.server";
import { guardarCobro, mensajeEstado, obtenerCobro } from "@/lib/cobros.server";
import { DECIMALES, formatoPesos } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await obtenerCobro(id);
  if (!c) return NextResponse.json({ error: "Cobro no encontrado" }, { status: 404 });
  if (c.estado !== "pendiente") return NextResponse.json({ error: mensajeEstado(c) }, { status: 409 });

  const body = await req.json().catch(() => ({}));
  let dueno: PublicKey;
  try {
    dueno = new PublicKey(String(body.tarjeta));
  } catch {
    return NextResponse.json({ error: "Llave de tarjeta inválida" }, { status: 400 });
  }

  try {
    const conn = conexion();
    const negocio = llaveNegocio();
    const mint = mintNegocio();
    const cuenta = getAssociatedTokenAddressSync(mint, dueno);

    let saldo = 0n;
    try {
      saldo = BigInt((await conn.getTokenAccountBalance(cuenta)).value.amount);
    } catch {
      /* la cuenta no existe: saldo 0 */
    }
    const unidades = BigInt(Math.round(c.monto * 10 ** DECIMALES));
    if (saldo < unidades) {
      const tiene = Number(saldo) / 10 ** DECIMALES;
      return NextResponse.json(
        { error: `Saldo insuficiente: la tarjeta tiene ${formatoPesos(tiene)} y el cobro es de ${formatoPesos(c.monto)}` },
        { status: 400 }
      );
    }

    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
    const tx = new Transaction({ feePayer: negocio.publicKey, blockhash, lastValidBlockHeight }).add(
      createBurnCheckedInstruction(cuenta, mint, dueno, unidades, DECIMALES)
    );
    tx.partialSign(negocio);

    c.mensajePreparado = tx.serializeMessage().toString("base64");
    c.ultimoBloqueValido = lastValidBlockHeight;
    c.tarjeta = dueno.toBase58();
    await guardarCobro(c);

    return NextResponse.json({ tx: tx.serialize({ requireAllSignatures: false }).toString("base64") });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: `No se pudo preparar el pago: ${e instanceof Error ? e.message : e}` }, { status: 500 });
  }
}

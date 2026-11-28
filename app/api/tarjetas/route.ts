// POST /api/tarjetas — el negocio emite saldo a una tarjeta nueva.
//
// El navegador genera la llave de la tarjeta y aquí solo llega su llave
// PÚBLICA: el servidor nunca ve el secreto del link.
// El negocio paga la cuenta de token (rent) y las comisiones.

import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { conexion, llaveNegocio, mintNegocio } from "@/lib/negocio.server";
import { DECIMALES } from "@/lib/config";
import { registrarMovimiento } from "@/lib/panel.server";

const MONTO_MAX = 10_000; // pesos, para evitar errores de dedo en la demo

export async function POST(req: Request) {
  let body: { pin?: string; tarjeta?: string; monto?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  // Protección mínima para el hackathon: solo la caja del negocio emite.
  // (Más adelante esto se reemplaza por "se emite al confirmarse el pago").
  if (!process.env.ADMIN_PIN || body.pin !== process.env.ADMIN_PIN) {
    return NextResponse.json({ error: "PIN incorrecto" }, { status: 401 });
  }

  const monto = Number(body.monto);
  if (!Number.isFinite(monto) || monto <= 0 || monto > MONTO_MAX) {
    return NextResponse.json({ error: `El monto debe estar entre 1 y ${MONTO_MAX}` }, { status: 400 });
  }

  let duenoTarjeta: PublicKey;
  try {
    duenoTarjeta = new PublicKey(String(body.tarjeta));
  } catch {
    return NextResponse.json({ error: "Llave de tarjeta inválida" }, { status: 400 });
  }

  try {
    const conn = conexion();
    const negocio = llaveNegocio();
    const mint = mintNegocio();

    const cuenta = await getOrCreateAssociatedTokenAccount(conn, negocio, mint, duenoTarjeta);
    const unidades = BigInt(Math.round(monto * 10 ** DECIMALES));
    const firma = await mintTo(conn, negocio, mint, cuenta.address, negocio, unidades);
    await registrarMovimiento(firma, "venta", monto, cuenta.address.toBase58());

    return NextResponse.json({ firma, cuenta: cuenta.address.toBase58() });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: `No se pudo emitir en Solana: ${msg}` }, { status: 500 });
  }
}

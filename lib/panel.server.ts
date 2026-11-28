// Solo servidor: resumen del negocio.
//   pendiente = supply actual del token (siempre exacto, se lee de Solana)
//   vendido   = suma de emisiones (mintTo); canjeado = suma de quemas en caja (burn)
//
// Los movimientos se leen del historial de Solana y además se registran en el
// momento en que ocurren (registrarMovimiento), en Redis o en el archivo local.
// Así el panel cuadra aunque una red local de pruebas borre historial viejo.
import "server-only";
import { type ParsedInstruction } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { conexion, mintNegocio } from "./negocio.server";
import { kvHgetall, kvHset } from "./almacen.server";
import { DECIMALES } from "./config";

type Tipo = "venta" | "canje";
type Mov = { tipo: Tipo; monto: number; cuenta: string };
type Registro = { movs: Mov[]; fecha: number | null };
export type Movimiento = Mov & { firma: string; fecha: number | null };

const claveMovs = () => `movs:${mintNegocio().toBase58()}`;

// Llamar justo después de confirmar una emisión o un canje.
export async function registrarMovimiento(firma: string, tipo: Tipo, monto: number, cuenta: string) {
  try {
    const r: Registro = { movs: [{ tipo, monto, cuenta }], fecha: Math.floor(Date.now() / 1000) };
    await kvHset(claveMovs(), firma, JSON.stringify(r));
  } catch (e) {
    // El movimiento ya está en Solana; si falla el registro, el panel lo leerá de ahí.
    console.error("No se pudo registrar el movimiento:", e);
  }
}

function leerMovimientos(instrucciones: ParsedInstruction[], mint: string): Mov[] {
  const out: Mov[] = [];
  for (const ix of instrucciones) {
    if (!("parsed" in ix) || !ix.programId.equals(TOKEN_PROGRAM_ID)) continue;
    const { type, info } = ix.parsed as { type: string; info: Record<string, any> };
    if (info?.mint !== mint) continue;
    const monto = Number(info.tokenAmount?.amount ?? info.amount) / 10 ** DECIMALES;
    if (type === "mintTo" || type === "mintToChecked") out.push({ tipo: "venta", monto, cuenta: info.account });
    if (type === "burn" || type === "burnChecked") out.push({ tipo: "canje", monto, cuenta: info.account });
  }
  return out;
}

export async function resumenNegocio() {
  const conn = conexion();
  const mint = mintNegocio();
  const mintStr = mint.toBase58();
  const clave = claveMovs();

  const registros = new Map<string, Registro>(
    Object.entries(await kvHgetall(clave)).map(([f, v]) => [f, JSON.parse(v) as Registro])
  );

  // 1) Completar con lo que haya en el historial de Solana.
  const firmas = (await conn.getSignaturesForAddress(mint, { limit: 1000 }, "confirmed")).filter((s) => !s.err);
  const faltan = firmas.map((s) => s.signature).filter((f) => !registros.has(f));
  for (let i = 0; i < faltan.length; i += 20) {
    const lote = faltan.slice(i, i + 20);
    const txs = await conn.getParsedTransactions(lote, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
    await Promise.all(
      txs.map(async (tx, j) => {
        if (!tx) return;
        const r: Registro = {
          movs: leerMovimientos(tx.transaction.message.instructions as ParsedInstruction[], mintStr),
          fecha: tx.blockTime ?? null,
        };
        registros.set(lote[j], r);
        await kvHset(clave, lote[j], JSON.stringify(r)).catch(() => {});
      })
    );
  }

  // 2) Todos los movimientos conocidos, del más reciente al más antiguo.
  const movimientos: Movimiento[] = [...registros.entries()]
    .flatMap(([firma, r]) => r.movs.map((m) => ({ ...m, firma, fecha: r.fecha })))
    .sort((a, b) => (b.fecha ?? 0) - (a.fecha ?? 0));

  const suma = (t: Tipo) => movimientos.filter((m) => m.tipo === t).reduce((a, m) => a + m.monto, 0);
  const pendiente = (await conn.getTokenSupply(mint)).value.uiAmount ?? 0;

  const cuentas = await conn.getParsedProgramAccounts(TOKEN_PROGRAM_ID, {
    filters: [{ dataSize: 165 }, { memcmp: { offset: 0, bytes: mintStr } }],
  });
  const conSaldo = cuentas.filter((c) => {
    const d = c.account.data;
    return "parsed" in d && Number(d.parsed.info.tokenAmount.amount) > 0;
  }).length;

  const vendido = suma("venta");
  const canjeado = suma("canje");
  // Si falta historial viejo, lo vendido registrado no alcanza a explicar el saldo pendiente.
  const historialIncompleto = Math.abs(vendido - canjeado - pendiente) > 0.005;

  return {
    mint: mintStr,
    vendido,
    canjeado,
    pendiente,
    tarjetasEmitidas: movimientos.filter((m) => m.tipo === "venta").length,
    tarjetasConSaldo: conSaldo,
    canjes: movimientos.filter((m) => m.tipo === "canje").length,
    historialIncompleto,
    movimientos: movimientos.slice(0, 25),
  };
}

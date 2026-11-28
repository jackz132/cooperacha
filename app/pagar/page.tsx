"use client";

// A esta página llega el cliente al escanear el QR de la caja con la cámara.
// Usa las tarjetas que ya abrió en este teléfono (guardadas al abrir el link).

import { useEffect, useState } from "react";
import { NEGOCIO_NOMBRE, explorerUrl, formatoPesos } from "@/lib/config";
import {
  consultarSaldo, obtenerCobro, pagarCobro, tarjetasGuardadas, type CobroPublico,
} from "@/lib/pagar";
import type { DatosTarjeta } from "@/lib/enlace";

type Opcion = { datos: DatosTarjeta; saldo: number | null };

export default function Pagar() {
  const [cobro, setCobro] = useState<CobroPublico | null>(null);
  const [opciones, setOpciones] = useState<Opcion[]>([]);
  const [error, setError] = useState("");
  const [pagando, setPagando] = useState<string | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("c");
    if (!id) {
      setError("Este QR no trae un cobro. Pide en caja que lo generen de nuevo.");
      return;
    }
    obtenerCobro(id).then(setCobro).catch((e) => setError(e.message));

    const guardadas = tarjetasGuardadas().map(({ datos }) => ({ datos, saldo: null as number | null }));
    setOpciones(guardadas);
    guardadas.forEach(({ datos }, i) =>
      consultarSaldo(datos.llave.publicKey.toBase58())
        .then((saldo) => setOpciones((prev) => prev.map((o, j) => (j === i ? { ...o, saldo } : o))))
        .catch(() => {})
    );
  }, []);

  async function pagar(o: Opcion) {
    if (!cobro) return;
    const pk = o.datos.llave.publicKey.toBase58();
    setPagando(pk);
    setError("");
    try {
      setCobro(await pagarCobro(cobro.id, o.datos.llave));
      const saldo = await consultarSaldo(pk);
      setOpciones((prev) => prev.map((x) => (x.datos.llave.publicKey.toBase58() === pk ? { ...x, saldo } : x)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPagando(null);
    }
  }

  return (
    <>
      <h1>Pagar en {NEGOCIO_NOMBRE}</h1>
      {cobro && (
        <p className="sub">
          Cobro de <b>{formatoPesos(cobro.monto)}</b> · código {cobro.codigo}
        </p>
      )}

      {cobro?.estado === "pagado" && (
        <div className="caja">
          <p className="ok">✅ ¡Pagado! {formatoPesos(cobro.monto)}</p>
          {cobro.firma && (
            <a className="chico" href={explorerUrl("tx", cobro.firma)} target="_blank" rel="noreferrer">Ver en Solana</a>
          )}
        </div>
      )}

      {cobro?.estado === "pendiente" && (
        <div className="caja">
          {opciones.length === 0 && (
            <p style={{ margin: 0 }}>
              No hay tarjetas en este teléfono. Abre primero el link de tu tarjeta (el de WhatsApp) y vuelve a
              escanear el QR, o escribe el código {cobro.codigo} desde tu tarjeta.
            </p>
          )}
          {opciones.map((o) => {
            const pk = o.datos.llave.publicKey.toBase58();
            const alcanza = o.saldo !== null && o.saldo >= cobro.monto;
            return (
              <div key={pk} className="fila" style={{ alignItems: "center" }}>
                <div>
                  <b>{o.datos.para ? `Tarjeta de ${o.datos.para}` : "Tarjeta de regalo"}</b>
                  <div className="chico">Saldo: {o.saldo === null ? "…" : formatoPesos(o.saldo)}</div>
                </div>
                <button onClick={() => pagar(o)} disabled={!alcanza || pagando !== null}>
                  {pagando === pk ? "Pagando…" : alcanza ? "Pagar con esta" : "No alcanza"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {cobro && cobro.estado !== "pendiente" && cobro.estado !== "pagado" && (
        <p className="error">Este cobro ya no está disponible ({cobro.estado}). Pide uno nuevo en caja.</p>
      )}
      {error && <p className="error">{error}</p>}
    </>
  );
}

"use client";

// Panel del negocio: cifras leídas directamente de Solana.

import { useCallback, useEffect, useState } from "react";
import NavCaja from "../NavCaja";
import { NEGOCIO_NOMBRE, explorerUrl, formatoPesos } from "@/lib/config";

type Resumen = {
  mint: string;
  vendido: number;
  canjeado: number;
  pendiente: number;
  tarjetasEmitidas: number;
  tarjetasConSaldo: number | null;
  canjes: number;
  historialIncompleto: boolean;
  movimientos: { firma: string; fecha: number | null; tipo: "venta" | "canje"; monto: number }[];
};

const CLAVE_PIN = "cooperacha_pin";

function fecha(s: number | null) {
  if (!s) return "";
  return new Date(s * 1000).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function Panel() {
  const [pin, setPin] = useState("");
  const [datos, setDatos] = useState<Resumen | null>(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async (p: string) => {
    setCargando(true);
    try {
      const r = await fetch("/api/panel", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin: p }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setDatos(d);
      setError("");
      try { sessionStorage.setItem(CLAVE_PIN, p); } catch {}
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      if (String(e).includes("PIN")) { setDatos(null); try { sessionStorage.removeItem(CLAVE_PIN); } catch {} }
    } finally {
      setCargando(false);
    }
  }, []);

  // Si ya pusiste el PIN en esta pestaña, entra directo y se actualiza solo.
  useEffect(() => {
    let p = "";
    try { p = sessionStorage.getItem(CLAVE_PIN) ?? ""; } catch {}
    if (p) { setPin(p); cargar(p); }
  }, [cargar]);
  useEffect(() => {
    if (!datos) return;
    const t = setInterval(() => cargar(pin), 15_000);
    return () => clearInterval(t);
  }, [datos, pin, cargar]);

  const pctCanjeado = datos && datos.vendido > 0 ? Math.min(100, Math.round((datos.canjeado / datos.vendido) * 100)) : 0;

  return (
    <>
      <h1>Cooperacha</h1>
      <p className="sub">Panel de <b>{NEGOCIO_NOMBRE}</b></p>
      <NavCaja activa="panel" />

      {!datos && (
        <form onSubmit={(e) => { e.preventDefault(); cargar(pin); }}>
          <label>
            PIN de caja
            <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} required />
          </label>
          <button disabled={cargando}>{cargando ? "Leyendo Solana…" : "Ver panel"}</button>
          {error && <p className="error">{error}</p>}
        </form>
      )}

      {datos && (
        <>
          <div className="tiles">
            <div className="tile">
              <div className="tile-etiqueta">Vendido en tarjetas</div>
              <div className="tile-valor">{formatoPesos(datos.vendido)}</div>
              <div className="chico">{datos.tarjetasEmitidas} tarjetas emitidas</div>
            </div>
            <div className="tile destacado">
              <div className="tile-etiqueta">Por canjear</div>
              <div className="tile-valor">{formatoPesos(datos.pendiente)}</div>
              {datos.tarjetasConSaldo !== null && <div className="chico">{datos.tarjetasConSaldo} tarjetas con saldo</div>}
            </div>
            <div className="tile">
              <div className="tile-etiqueta">Canjeado</div>
              <div className="tile-valor">{formatoPesos(datos.canjeado)}</div>
              <div className="chico">{datos.canjes} cobros en caja</div>
            </div>
          </div>

          {datos.historialIncompleto && (
            <p className="chico" style={{ marginTop: 12 }}>
              ⏳ Todavía se está leyendo el historial desde Solana, así que &quot;Vendido&quot; y
              &quot;Canjeado&quot; pueden quedarse cortos; se completa solo en las siguientes actualizaciones.
              &quot;Por canjear&quot; siempre es exacto.
            </p>
          )}

          <div className="caja" style={{ marginTop: 16 }}>
            <div className="fila" style={{ justifyContent: "space-between" }}>
              <b>Canjeado del total vendido</b>
              <b>{pctCanjeado}%</b>
            </div>
            <div className="barra"><div style={{ width: `${pctCanjeado}%` }} /></div>
            <p className="chico" style={{ margin: 0 }}>
              El dinero de lo que falta por canjear ya lo recibiste por adelantado.
            </p>
          </div>

          <div className="caja" style={{ marginTop: 16, gap: 0 }}>
            <b style={{ marginBottom: 8 }}>Actividad reciente</b>
            {datos.movimientos.length === 0 && <p className="chico">Sin movimientos todavía.</p>}
            {datos.movimientos.map((m, i) => (
              <a key={m.firma + i} className="mov" href={explorerUrl("tx", m.firma)} target="_blank" rel="noreferrer">
                <span>
                  {m.tipo === "venta" ? "🎁 Tarjeta vendida" : "🧾 Canje en caja"}
                  <span className="chico" style={{ display: "block" }}>{fecha(m.fecha)}</span>
                </span>
                <b className={m.tipo === "venta" ? "mas" : "menos"}>
                  {m.tipo === "venta" ? "+" : "−"}{formatoPesos(m.monto)}
                </b>
              </a>
            ))}
          </div>

          <p className="chico" style={{ marginTop: 16 }}>
            Cada cifra se calcula leyendo Solana, no una base de datos propia.{" "}
            <a href={explorerUrl("address", datos.mint)} target="_blank" rel="noreferrer">Ver el token del negocio</a>
            {cargando && " · actualizando…"}
          </p>
        </>
      )}
    </>
  );
}

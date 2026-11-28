"use client";

// Caja: cobrar con tarjeta de regalo. Muestra QR + código de 4 dígitos y
// espera a que el cliente pague desde su teléfono.

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import NavCaja from "../NavCaja";
import { NEGOCIO_NOMBRE, explorerUrl, formatoPesos } from "@/lib/config";
import { obtenerCobro, type CobroPublico } from "@/lib/pagar";

export default function Cobrar() {
  const [pin, setPin] = useState("");
  const [monto, setMonto] = useState("");
  const [cobro, setCobro] = useState<CobroPublico | null>(null);
  const [qr, setQr] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [esLocalhost, setEsLocalhost] = useState(false);

  useEffect(() => {
    setEsLocalhost(/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname));
  }, []);

  // Espera el pago: consulta el estado cada 2 segundos.
  useEffect(() => {
    if (!cobro || cobro.estado === "pagado" || cobro.estado === "expirado") return;
    const t = setInterval(() => obtenerCobro(cobro.id).then(setCobro).catch(() => {}), 2000);
    return () => clearInterval(t);
  }, [cobro]);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const r = await fetch("/api/cobros", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, monto: Number(monto) }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      const url = `${window.location.origin}/pagar?c=${d.cobro.id}`;
      setQr(await QRCode.toDataURL(url, { width: 280, margin: 1 }));
      setCobro(d.cobro);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCargando(false);
    }
  }

  function nuevo() {
    setCobro(null);
    setQr("");
    setMonto("");
  }

  return (
    <>
      <h1>Cooperacha</h1>
      <p className="sub">Caja de <b>{NEGOCIO_NOMBRE}</b> · cobrar con tarjeta de regalo</p>
      <NavCaja activa="cobrar" />

      {!cobro && (
        <form onSubmit={crear}>
          <label>
            Monto a cobrar (MXN)
            <input type="number" min={0.01} max={10000} step="0.01" value={monto}
              onChange={(e) => setMonto(e.target.value)} placeholder="180" required />
          </label>
          <label>
            PIN de caja
            <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} required />
          </label>
          <button disabled={cargando}>{cargando ? "Creando…" : "Generar cobro"}</button>
          {error && <p className="error">{error}</p>}
          {esLocalhost && (
            <p className="chico">
              Abriste la caja como localhost: el QR no funcionará en el celular. Ábrela con la dirección
              &quot;Network&quot; que muestra la Terminal (por ejemplo http://192.168.1.102:3000/cobrar).
            </p>
          )}
        </form>
      )}

      {cobro && cobro.estado !== "pagado" && (
        <div className="caja" style={{ textAlign: "center" }}>
          <div className="sub" style={{ margin: 0 }}>Cobrar</div>
          <div className="monto-grande">{formatoPesos(cobro.monto)}</div>
          {qr && <img src={qr} alt="QR del cobro" width={240} height={240} style={{ margin: "0 auto" }} />}
          <div className="sub" style={{ margin: 0 }}>o escribe este código en tu tarjeta</div>
          <div className="codigo">{cobro.codigo}</div>
          {cobro.estado === "expirado" ? (
            <p className="error">El cobro expiró.</p>
          ) : (
            <p className="chico">{cobro.estado === "procesando" ? "Procesando pago…" : "Esperando pago…"}</p>
          )}
          <button className="boton claro" onClick={nuevo}>Cancelar</button>
        </div>
      )}

      {cobro?.estado === "pagado" && (
        <div className="caja" style={{ textAlign: "center" }}>
          <div className="pagado">✅ Pagado</div>
          <div className="monto-grande">{formatoPesos(cobro.monto)}</div>
          {cobro.firma && (
            <a className="chico" href={explorerUrl("tx", cobro.firma)} target="_blank" rel="noreferrer">
              Ver transacción en Solana
            </a>
          )}
          <button onClick={nuevo}>Nuevo cobro</button>
        </div>
      )}
    </>
  );
}

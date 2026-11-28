"use client";

// Pantalla de caja: el negocio emite una tarjeta y la manda por WhatsApp.

import { useState } from "react";
import { Keypair } from "@solana/web3.js";
import { crearEnlace } from "@/lib/enlace";
import NavCaja from "./NavCaja";
import { NEGOCIO_NOMBRE, explorerUrl, formatoPesos } from "@/lib/config";

type Resultado = { enlace: string; firma: string; monto: number; para: string };

export default function Caja() {
  const [pin, setPin] = useState("");
  const [monto, setMonto] = useState("500");
  const [para, setPara] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [res, setRes] = useState<Resultado | null>(null);

  async function emitir(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setRes(null);
    setCargando(true);
    try {
      // 1. La llave de la tarjeta nace aquí, en el navegador.
      const llave = Keypair.generate();

      // 2. El servidor solo recibe la llave pública y emite el saldo.
      const r = await fetch("/api/tarjetas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pin, tarjeta: llave.publicKey.toBase58(), monto: Number(monto) }),
      });
      const datos = await r.json();
      if (!r.ok) throw new Error(datos.error ?? "Error desconocido");

      // 3. El secreto viaja solo dentro del link (#...).
      const enlace = crearEnlace(window.location.origin, { llave, para, mensaje });
      setRes({ enlace, firma: datos.firma, monto: Number(monto), para });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCargando(false);
    }
  }

  const textoWhatsApp = res
    ? `🎁 ${res.para ? res.para + ", te" : "Te"} regalaron ${formatoPesos(res.monto)} en ${NEGOCIO_NOMBRE}. Ábrelo aquí: ${res.enlace}`
    : "";

  return (
    <>
      <h1>Cooperacha</h1>
      <p className="sub">Caja de <b>{NEGOCIO_NOMBRE}</b> · emitir tarjeta de regalo</p>
      <NavCaja activa="emitir" />
      <p className="chico" style={{ marginTop: -6 }}>
        ¿Regalo en grupo? Que el cliente cree una <a href="/cooperacha">cooperacha</a> y cada amigo aporte.
      </p>

      {!res && (
        <form onSubmit={emitir}>
          <label>
            Monto (MXN)
            <input type="number" min={1} max={10000} step="1" value={monto}
              onChange={(e) => setMonto(e.target.value)} required />
          </label>
          <label>
            ¿Para quién?
            <input value={para} onChange={(e) => setPara(e.target.value)} placeholder="Ana" maxLength={40} />
          </label>
          <label>
            Mensaje
            <textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)}
              placeholder="¡Feliz cumpleaños! Invita los molotes 🎉" maxLength={200} />
          </label>
          <label>
            PIN de caja
            <input type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} required />
          </label>
          <button disabled={cargando}>{cargando ? "Emitiendo en Solana…" : "Crear tarjeta"}</button>
          {error && <p className="error">{error}</p>}
        </form>
      )}

      {res && (
        <div className="caja">
          <p><b>¡Tarjeta creada!</b> {formatoPesos(res.monto)}{res.para && ` para ${res.para}`}.</p>
          <div className="fila">
            <a className="boton verde" target="_blank" rel="noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(textoWhatsApp)}`}>
              Mandar por WhatsApp
            </a>
            <a className="boton claro" href={res.enlace} target="_blank" rel="noreferrer">Abrir tarjeta</a>
          </div>
          <p className="chico">
            Ojo: el link funciona como efectivo, quien lo tenga puede gastar el saldo.
          </p>
          <p className="chico">
            Transacción: <a href={explorerUrl("tx", res.firma)} target="_blank" rel="noreferrer">ver en Solana Explorer</a>
          </p>
          <button className="boton claro" onClick={() => { setRes(null); setPara(""); setMensaje(""); }}>
            Emitir otra
          </button>
        </div>
      )}
    </>
  );
}

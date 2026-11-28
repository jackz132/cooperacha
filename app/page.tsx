"use client";

// Pantalla de caja: el negocio emite una tarjeta y la manda por WhatsApp.
// Guarda un historial de las tarjetas emitidas EN ESTE dispositivo para que
// ningún link se pierda (el servidor nunca conoce el secreto de la tarjeta).

import { useEffect, useState } from "react";
import { Keypair } from "@solana/web3.js";
import { crearEnlace } from "@/lib/enlace";
import { copiarTexto } from "@/lib/copiar";
import NavCaja from "./NavCaja";
import { NEGOCIO_NOMBRE, explorerUrl, formatoPesos } from "@/lib/config";

type Emitida = { enlace: string; firma: string; monto: number; para: string; fecha: number };

const CLAVE_HISTORIAL = "cooperacha_emitidas";

function leerHistorial(): Emitida[] {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_HISTORIAL) ?? "[]");
  } catch {
    return [];
  }
}

function guardarEnHistorial(e: Emitida): Emitida[] {
  const lista = [e, ...leerHistorial()].slice(0, 30);
  try {
    localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(lista));
  } catch {}
  return lista;
}

const textoWhatsApp = (e: Emitida) =>
  `🎁 ${e.para ? e.para + ", te" : "Te"} regalaron ${formatoPesos(e.monto)} en ${NEGOCIO_NOMBRE}. Ábrelo aquí: ${e.enlace}`;

function BotonCopiar({ texto, className = "boton claro" }: { texto: string; className?: string }) {
  const [estado, setEstado] = useState<"" | "ok" | "error">("");
  return (
    <button type="button" className={className}
      onClick={async () => {
        setEstado((await copiarTexto(texto)) ? "ok" : "error");
        setTimeout(() => setEstado(""), 2000);
      }}>
      {estado === "ok" ? "¡Copiado!" : estado === "error" ? "No se pudo copiar" : "Copiar link"}
    </button>
  );
}

export default function Caja() {
  const [pin, setPin] = useState("");
  const [monto, setMonto] = useState("500");
  const [para, setPara] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [res, setRes] = useState<Emitida | null>(null);
  const [historial, setHistorial] = useState<Emitida[]>([]);

  useEffect(() => setHistorial(leerHistorial()), []);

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

      // 3. El secreto viaja solo dentro del link (#...) y en el historial de este dispositivo.
      const enlace = crearEnlace(window.location.origin, { llave, para, mensaje });
      const emitida: Emitida = { enlace, firma: datos.firma, monto: Number(monto), para, fecha: Date.now() };
      setRes(emitida);
      setHistorial(guardarEnHistorial(emitida));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCargando(false);
    }
  }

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
          <a className="boton verde" target="_blank" rel="noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(textoWhatsApp(res))}`}>
            Mandar por WhatsApp
          </a>
          <div className="fila">
            <BotonCopiar texto={res.enlace} />
            <a className="boton claro" href={res.enlace} target="_blank" rel="noreferrer">Abrir tarjeta</a>
          </div>
          <p className="chico">
            Ojo: el link funciona como efectivo, quien lo tenga puede gastar el saldo. Queda guardado
            abajo, en el historial de este dispositivo.
          </p>
          <p className="chico">
            Transacción: <a href={explorerUrl("tx", res.firma)} target="_blank" rel="noreferrer">ver en Solana Explorer</a>
          </p>
          <button className="boton claro" onClick={() => { setRes(null); setPara(""); setMensaje(""); }}>
            Emitir otra
          </button>
        </div>
      )}

      {historial.length > 0 && (
        <div className="caja" style={{ marginTop: 16, gap: 0 }}>
          <b style={{ marginBottom: 4 }}>Emitidas en este dispositivo</b>
          <p className="chico" style={{ margin: "0 0 8px" }}>Por si alguien no recibió su link.</p>
          {historial.map((e) => (
            <div key={e.firma} className="mov">
              <span>
                {e.para ? `Para ${e.para}` : "Sin nombre"} · <b>{formatoPesos(e.monto)}</b>
                <span className="chico" style={{ display: "block" }}>
                  {new Date(e.fecha).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </span>
              </span>
              <span className="acciones">
                <a className="chip" target="_blank" rel="noreferrer"
                  href={`https://wa.me/?text=${encodeURIComponent(textoWhatsApp(e))}`}>WhatsApp</a>
                <BotonCopiar texto={e.enlace} className="chip" />
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

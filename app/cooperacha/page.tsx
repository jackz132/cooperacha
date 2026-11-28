"use client";

// Crear un regalo grupal. La llave de la tarjeta nace aquí, en el teléfono
// de quien organiza; al servidor solo llega la llave pública.

import { useState } from "react";
import { Keypair } from "@solana/web3.js";
import { hashTarjeta } from "@/lib/enlace";
import { guardarComoOrganizador } from "@/lib/cooperacha-cliente";
import { NEGOCIO_NOMBRE } from "@/lib/config";

export default function NuevaCooperacha() {
  const [para, setPara] = useState("");
  const [organizador, setOrganizador] = useState("");
  const [meta, setMeta] = useState("1000");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const llave = Keypair.generate();
      const r = await fetch("/api/cooperachas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ para, organizador, mensaje, meta: Number(meta), tarjeta: llave.publicKey.toBase58() }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      const id = d.cooperacha.id;
      guardarComoOrganizador(id, hashTarjeta({ llave, para, mensaje: mensaje || undefined, coop: id }));
      window.location.href = `/c/${id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setCargando(false);
    }
  }

  return (
    <>
      <h1>Cooperacha 🎁</h1>
      <p className="sub">Junten entre todos un regalo en <b>{NEGOCIO_NOMBRE}</b>. Cada quien aporta lo que quiera.</p>

      <form onSubmit={crear}>
        <label>
          ¿Para quién es el regalo?
          <input value={para} onChange={(e) => setPara(e.target.value)} placeholder="Ana" maxLength={40} required />
        </label>
        <label>
          Tu nombre (organizas)
          <input value={organizador} onChange={(e) => setOrganizador(e.target.value)} placeholder="Luis" maxLength={40} required />
        </label>
        <label>
          Meta (MXN)
          <input type="number" min={50} max={20000} step="1" value={meta} onChange={(e) => setMeta(e.target.value)} required />
        </label>
        <label>
          Mensaje del grupo
          <textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={200}
            placeholder="¡Feliz cumpleaños de parte de todo el salón! 🎉" />
        </label>
        <button disabled={cargando}>{cargando ? "Creando…" : "Crear cooperacha"}</button>
        {error && <p className="error">{error}</p>}
      </form>
    </>
  );
}

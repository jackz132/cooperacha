"use client";

// Página del grupo: progreso de la cooperacha, aportar y (si organizas)
// mandar la tarjeta a quien recibe el regalo.

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { leerEnlace } from "@/lib/enlace";
import { NEGOCIO_NOMBRE, explorerUrl, formatoPesos } from "@/lib/config";
import {
  hashDeOrganizador, listaNombres, obtenerCooperacha, type CooperachaPublica,
} from "@/lib/cooperacha-cliente";

const RAPIDOS = [100, 200, 500];

export default function PaginaCooperacha() {
  const { id } = useParams<{ id: string }>();
  const [c, setC] = useState<CooperachaPublica | null>(null);
  const [error, setError] = useState("");
  const [hashTarjeta, setHashTarjeta] = useState<string | null>(null);
  const [origen, setOrigen] = useState("");

  const [nombre, setNombre] = useState("");
  const [monto, setMonto] = useState("200");
  const [mensaje, setMensaje] = useState("");
  const [aportando, setAportando] = useState(false);
  const [errorAporte, setErrorAporte] = useState("");
  const [gracias, setGracias] = useState("");

  const cargar = useCallback(() => {
    obtenerCooperacha(id).then((d) => { setC(d); setError(""); }).catch((e) => setError(e.message));
  }, [id]);

  useEffect(() => {
    setOrigen(window.location.origin);
    cargar();
    const t = setInterval(cargar, 4000); // el progreso se actualiza solo
    return () => clearInterval(t);
  }, [cargar]);

  // ¿Este teléfono organizó la cooperacha? (tiene el secreto de la tarjeta)
  useEffect(() => {
    if (!c) return;
    const h = hashDeOrganizador(c.id);
    const d = h ? leerEnlace(h) : null;
    setHashTarjeta(d && d.llave.publicKey.toBase58() === c.tarjeta ? h : null);
  }, [c]);

  async function aportar(e: React.FormEvent) {
    e.preventDefault();
    setErrorAporte("");
    setGracias("");
    setAportando(true);
    try {
      const r = await fetch(`/api/cooperachas/${id}/aportes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nombre, monto: Number(monto), mensaje }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setC(d.cooperacha);
      setGracias(`¡Gracias, ${nombre}! Tu aporte de ${formatoPesos(Number(monto))} ya está en la tarjeta.`);
      setMensaje("");
    } catch (err) {
      setErrorAporte(err instanceof Error ? err.message : String(err));
    } finally {
      setAportando(false);
    }
  }

  if (error && !c) return <p className="error">{error}</p>;
  if (!c) return <p className="sub">Cargando…</p>;

  const pct = Math.min(100, Math.round((c.total / c.meta) * 100));
  const linkGrupo = `${origen}/c/${c.id}`;
  const linkTarjeta = hashTarjeta ? `${origen}/t#${hashTarjeta}` : "";
  const nombres = listaNombres(c.aportes.map((a) => a.nombre));

  const textoInvitar =
    `🎁 Estamos juntando para el regalo de ${c.para} en ${NEGOCIO_NOMBRE}. ` +
    `Llevamos ${formatoPesos(c.total)} de ${formatoPesos(c.meta)}. ¿Le entras? ${linkGrupo}`;
  const textoTarjeta =
    `🎁 ${c.para}, ${nombres ? nombres + " te" : "te"} regalaron ${formatoPesos(c.total)} en ${NEGOCIO_NOMBRE}. ` +
    `Ábrelo aquí: ${linkTarjeta}`;

  return (
    <>
      <p className="sub" style={{ marginBottom: 4 }}>Cooperacha en {NEGOCIO_NOMBRE}</p>
      <h1>🎁 Para {c.para}</h1>
      <p className="sub">Organiza {c.organizador}</p>
      {c.mensaje && <p className="mensaje-grupo">“{c.mensaje}”</p>}

      <div className="caja">
        <div className="fila" style={{ alignItems: "baseline", justifyContent: "space-between" }}>
          <span className="monto-grande" style={{ fontSize: "2rem" }}>{formatoPesos(c.total)}</span>
          <span className="chico">de {formatoPesos(c.meta)}</span>
        </div>
        <div className="barra gruesa"><div style={{ width: `${pct}%` }} /></div>
        {c.completa ? (
          <p className="ok">🎉 ¡Meta alcanzada! {c.aportes.length} personas cooperaron.</p>
        ) : (
          <p className="chico" style={{ margin: 0 }}>
            Faltan <b>{formatoPesos(c.falta)}</b> · {c.aportes.length} {c.aportes.length === 1 ? "aporte" : "aportes"}
          </p>
        )}
      </div>

      {hashTarjeta && (
        <div className="caja organizador" style={{ marginTop: 16 }}>
          <b>Organizas esta cooperacha</b>
          {!c.completa && (
            <a className="boton verde" target="_blank" rel="noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(textoInvitar)}`}>
              Invitar al grupo por WhatsApp
            </a>
          )}
          {c.total > 0 && (
            <a className={`boton ${c.completa ? "" : "claro"}`} target="_blank" rel="noreferrer"
              href={`https://wa.me/?text=${encodeURIComponent(textoTarjeta)}`}>
              {c.completa ? `Mandar la tarjeta a ${c.para}` : `Mandarla ya con ${formatoPesos(c.total)}`}
            </a>
          )}
          {c.total > 0 && <a className="chico" href={linkTarjeta} target="_blank" rel="noreferrer">Ver cómo la verá {c.para}</a>}
          <p className="chico" style={{ margin: 0 }}>
            Solo este teléfono puede mandar la tarjeta: la llave vive aquí. El link de invitación no la incluye.
          </p>
        </div>
      )}

      {!c.completa && (
        <form onSubmit={aportar} style={{ marginTop: 16 }}>
          <b>Aportar</b>
          <label>
            Tu nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Mari" maxLength={40} required />
          </label>
          <div className="chips">
            {RAPIDOS.filter((m) => m <= c.falta).map((m) => (
              <button type="button" key={m} className={`chip ${Number(monto) === m ? "activa" : ""}`}
                onClick={() => setMonto(String(m))}>{formatoPesos(m)}</button>
            ))}
            <button type="button" className={`chip ${Number(monto) === c.falta ? "activa" : ""}`}
              onClick={() => setMonto(String(c.falta))}>Lo que falta</button>
          </div>
          <label>
            Monto (MXN)
            <input type="number" min={10} max={c.falta} step="1" value={monto} onChange={(e) => setMonto(e.target.value)} required />
          </label>
          <label>
            Mensaje para {c.para} (opcional)
            <input value={mensaje} onChange={(e) => setMensaje(e.target.value)} maxLength={140} placeholder="¡Te queremos!" />
          </label>
          <button disabled={aportando}>{aportando ? "Registrando en Solana…" : `Aportar ${formatoPesos(Number(monto) || 0)}`}</button>
          <p className="chico" style={{ margin: 0 }}>Demo: el pago es simulado. Cada aporte queda registrado en Solana.</p>
          {errorAporte && <p className="error">{errorAporte}</p>}
        </form>
      )}
      {gracias && <p className="ok" style={{ marginTop: 12 }}>{gracias}</p>}

      {c.aportes.length > 0 && (
        <div className="caja" style={{ marginTop: 16, gap: 0 }}>
          <b style={{ marginBottom: 8 }}>Quiénes cooperaron</b>
          {[...c.aportes].reverse().map((a) => (
            <a key={a.firma} className="mov" href={explorerUrl("tx", a.firma)} target="_blank" rel="noreferrer">
              <span>
                {a.nombre}
                {a.mensaje && <span className="chico" style={{ display: "block" }}>“{a.mensaje}”</span>}
              </span>
              <b className="mas">{formatoPesos(a.monto)}</b>
            </a>
          ))}
        </div>
      )}
    </>
  );
}

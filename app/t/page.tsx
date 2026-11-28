"use client";

// Lo que ve quien recibe el link: la tarjeta, el mensaje, el saldo y el
// botón para pagar en caja con el código de 4 dígitos.

import { useCallback, useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { leerEnlace, type DatosTarjeta } from "@/lib/enlace";
import { MINT, NEGOCIO_NOMBRE, explorerUrl, formatoPesos } from "@/lib/config";
import { buscarCobro, consultarSaldo, guardarTarjeta, pagarCobro, type CobroPublico } from "@/lib/pagar";
import { listaNombres, obtenerCooperacha, type CooperachaPublica } from "@/lib/cooperacha-cliente";

export default function Tarjeta() {
  const [datos, setDatos] = useState<DatosTarjeta | null | undefined>(undefined);
  const [saldo, setSaldo] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [coop, setCoop] = useState<CooperachaPublica | null>(null);

  const [codigo, setCodigo] = useState("");
  const [cobro, setCobro] = useState<CobroPublico | null>(null);
  const [pagando, setPagando] = useState(false);
  const [errorPago, setErrorPago] = useState("");
  const [pagado, setPagado] = useState<CobroPublico | null>(null);

  const refrescar = useCallback(async (d: DatosTarjeta) => {
    try {
      setSaldo(await consultarSaldo(d.llave.publicKey.toBase58()));
      setError("");
    } catch {
      setError("No pudimos consultar el saldo. Revisa tu conexión.");
    }
  }, []);

  useEffect(() => {
    const d = leerEnlace(window.location.hash);
    setDatos(d);
    if (!d) return;
    guardarTarjeta(window.location.hash); // para pagar escaneando el QR de caja
    if (d.coop) obtenerCooperacha(d.coop).then(setCoop).catch(() => {});
    refrescar(d);
    const id = setInterval(() => refrescar(d), 10_000);
    return () => clearInterval(id);
  }, [refrescar]);

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    setErrorPago("");
    setPagado(null);
    try {
      setCobro(await buscarCobro(codigo));
    } catch (err) {
      setCobro(null);
      setErrorPago(err instanceof Error ? err.message : String(err));
    }
  }

  async function pagar() {
    if (!datos || !cobro) return;
    setPagando(true);
    setErrorPago("");
    try {
      setPagado(await pagarCobro(cobro.id, datos.llave));
      setCobro(null);
      setCodigo("");
      await refrescar(datos);
    } catch (err) {
      setErrorPago(err instanceof Error ? err.message : String(err));
    } finally {
      setPagando(false);
    }
  }

  if (datos === undefined) return <p className="sub">Cargando…</p>;
  if (datos === null) return <p className="error">Este link de tarjeta no es válido o está incompleto.</p>;

  const cuenta = getAssociatedTokenAddressSync(new PublicKey(MINT), datos.llave.publicKey);

  return (
    <>
      <div className="tarjeta">
        <div>
          <div className="negocio">{NEGOCIO_NOMBRE}</div>
          {datos.para && <div className="para">Para {datos.para}</div>}
        </div>
        {datos.mensaje && <div className="mensaje">“{datos.mensaje}”</div>}
        <div>
          <div className="chico" style={{ color: "#fff", opacity: 0.85 }}>Saldo disponible</div>
          <div className="saldo">{saldo === null ? "…" : formatoPesos(saldo)}</div>
        </div>
      </div>

      {coop && coop.aportes.length > 0 && (
        <div className="caja" style={{ marginTop: 20 }}>
          <b>💌 De parte de {listaNombres(coop.aportes.map((a) => a.nombre))}</b>
          {coop.aportes.filter((a) => a.mensaje).map((a) => (
            <p key={a.firma} style={{ margin: 0 }}>
              “{a.mensaje}” <span className="chico">— {a.nombre}</span>
            </p>
          ))}
        </div>
      )}

      {error && <p className="error">{error}</p>}

      <div className="caja" style={{ marginTop: 20 }}>
        <b>Pagar en caja</b>
        {pagado && (
          <p className="ok">
            ✅ Pagaste {formatoPesos(pagado.monto)}.{" "}
            {pagado.firma && (
              <a href={explorerUrl("tx", pagado.firma)} target="_blank" rel="noreferrer">Ver en Solana</a>
            )}
          </p>
        )}

        {!cobro && (
          <form onSubmit={buscar} className="sin-marco">
            <label>
              Código que te da la caja
              <input inputMode="numeric" pattern="\d{4}" maxLength={4} value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))} placeholder="1234" required />
            </label>
            <button>Buscar cobro</button>
          </form>
        )}

        {cobro && (
          <>
            <p style={{ margin: 0 }}>
              Cobro de <b>{formatoPesos(cobro.monto)}</b> en {NEGOCIO_NOMBRE}.
              {saldo !== null && ` Te quedarán ${formatoPesos(Math.max(0, saldo - cobro.monto))}.`}
            </p>
            <div className="fila">
              <button onClick={pagar} disabled={pagando}>
                {pagando ? "Pagando…" : `Pagar ${formatoPesos(cobro.monto)}`}
              </button>
              <button className="boton claro" onClick={() => setCobro(null)} disabled={pagando}>Cancelar</button>
            </div>
          </>
        )}
        {errorPago && <p className="error">{errorPago}</p>}
        <p className="chico">También puedes escanear el QR de la caja con la cámara de este teléfono.</p>
      </div>

      <p className="chico" style={{ marginTop: 16 }}>
        Guarda este link: funciona como efectivo.{" "}
        <a href={explorerUrl("address", cuenta.toBase58())} target="_blank" rel="noreferrer">
          Verificar saldo en Solana
        </a>
      </p>
    </>
  );
}

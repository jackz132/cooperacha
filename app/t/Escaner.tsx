"use client";

// Escáner de QR con la cámara del teléfono, dentro de la tarjeta.
// Los navegadores solo dan acceso a la cámara en HTTPS (o localhost).

import { useEffect, useRef, useState } from "react";

export function camaraDisponible(): boolean {
  return typeof window !== "undefined" && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
}

export default function Escaner({ onLeido, onCerrar }: { onLeido: (texto: string) => void; onCerrar: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let flujo: MediaStream | null = null;
    let cuadro = 0;
    let activo = true;
    const lienzo = document.createElement("canvas");
    const ctx = lienzo.getContext("2d", { willReadFrequently: true });

    (async () => {
      try {
        const { default: jsQR } = await import("jsqr");
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        if (!activo || !video.current) return;
        video.current.srcObject = flujo;
        await video.current.play();

        const leer = () => {
          if (!activo || !video.current || !ctx) return;
          const v = video.current;
          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth) {
            lienzo.width = v.videoWidth;
            lienzo.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const img = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
            const qr = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
            if (qr?.data) {
              activo = false;
              onLeido(qr.data);
              return;
            }
          }
          cuadro = requestAnimationFrame(leer);
        };
        cuadro = requestAnimationFrame(leer);
      } catch (e) {
        const nombre = e instanceof Error ? e.name : "";
        setError(
          nombre === "NotAllowedError"
            ? "No diste permiso para usar la cámara. Actívalo en el navegador o escribe el código."
            : "No pudimos abrir la cámara. Escribe el código de 4 dígitos."
        );
      }
    })();

    return () => {
      activo = false;
      cancelAnimationFrame(cuadro);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [onLeido]);

  return (
    <div className="escaner">
      {error ? (
        <p className="error" style={{ margin: 0 }}>{error}</p>
      ) : (
        <>
          <video ref={video} playsInline muted />
          <p className="chico" style={{ margin: 0 }}>Apunta al QR que muestra la caja.</p>
        </>
      )}
      <button type="button" className="boton claro" onClick={onCerrar}>Cerrar cámara</button>
    </div>
  );
}

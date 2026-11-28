import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cooperacha — tarjetas de regalo locales",
  description: "Regala saldo en negocios locales por WhatsApp, sobre Solana.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body>
        <main className="contenedor">{children}</main>
      </body>
    </html>
  );
}

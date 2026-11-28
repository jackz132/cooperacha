// Configuración compartida entre cliente y servidor.
// Solo usa variables NEXT_PUBLIC_* aquí: este archivo también llega al navegador.

export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL ?? "https://api.devnet.solana.com";

// Mint (token) del negocio, creado con `npm run crear-negocio`.
export const MINT = process.env.NEXT_PUBLIC_MINT ?? "";

export const NEGOCIO_NOMBRE =
  process.env.NEXT_PUBLIC_NEGOCIO_NOMBRE ?? "Mi Negocio";

// 1 token = 1 peso; 2 decimales para manejar centavos.
export const DECIMALES = 2;

// Si el RPC es local (solana-test-validator), el Explorer usa "custom".
const ES_LOCAL = /localhost|127\.0\.0\.1/.test(RPC_URL);

export function explorerUrl(tipo: "address" | "tx", valor: string) {
  const red = ES_LOCAL
    ? `cluster=custom&customUrl=${encodeURIComponent(RPC_URL)}`
    : "cluster=devnet";
  return `https://explorer.solana.com/${tipo}/${valor}?${red}`;
}

export function formatoPesos(n: number) {
  return n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
}

// Permite abrir el servidor de desarrollo desde el celular (misma Wi-Fi) o
// por un túnel HTTPS. Next.js bloquea por defecto el JavaScript de desarrollo
// cuando entras por una dirección distinta de localhost; aquí se permiten las
// IPs que tenga la Mac al arrancar `npm run dev` (si cambias de Wi-Fi, solo
// reinícialo) y los túneles de Cloudflare (*.trycloudflare.com).
import os from "node:os";

const ipsLocales = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal)
  .map((i) => i.address);

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [...ipsLocales, "*.trycloudflare.com"],
};

export default nextConfig;

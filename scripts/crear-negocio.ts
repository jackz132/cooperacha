// Crea (o reutiliza) la llave del negocio y su token en la red elegida, y
// escribe .env.local.
//
// Uso:
//   npm run crear-negocio -- "Fonda Doña Lupe"              (red guardada, o devnet)
//   npm run crear-negocio -- "Fonda Doña Lupe" --red local  (solana-test-validator)
//   npm run crear-negocio -- "Fonda Doña Lupe" --red devnet
//
// Siempre reutiliza la MISMA llave del negocio (para no perder su SOL). Si
// cambias de red, o el token no existe en esa red, crea un token nuevo.

import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { createMint } from "@solana/spl-token";
import bs58 from "bs58";
import fs from "node:fs";
import path from "node:path";

const REDES: Record<string, string> = {
  devnet: "https://api.devnet.solana.com",
  local: "http://127.0.0.1:8899",
};
const DECIMALES = 2;
const SOL_MINIMO = 0.05; // alcanza para el token y decenas de tarjetas
const ENV = path.join(process.cwd(), ".env.local");

function leerEnv(): Record<string, string> {
  if (!fs.existsSync(ENV)) return {};
  const out: Record<string, string> = {};
  for (const linea of fs.readFileSync(ENV, "utf8").split("\n")) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*"?(.*?)"?\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function escribirEnv(v: Record<string, string>) {
  const txt = Object.entries(v).filter(([, val]) => val !== undefined).map(([k, val]) => `${k}="${val}"`).join("\n") + "\n";
  fs.writeFileSync(ENV, txt);
}

function explorer(dir: string, rpc: string) {
  const red = /127\.0\.0\.1|localhost/.test(rpc)
    ? `cluster=custom&customUrl=${encodeURIComponent(rpc)}`
    : "cluster=devnet";
  return `https://explorer.solana.com/address/${dir}?${red}`;
}

async function main() {
  const args = process.argv.slice(2);
  const iRed = args.indexOf("--red");
  const redPedida = iRed >= 0 ? args[iRed + 1] : undefined;
  if (redPedida && !REDES[redPedida]) {
    console.error(`Red desconocida "${redPedida}". Usa: --red devnet  o  --red local`);
    process.exit(1);
  }
  const nombre = args.filter((a, i) => !a.startsWith("--") && !(iRed >= 0 && i === iRed + 1))[0];

  const env = leerEnv();
  const rpc = process.env.RPC_URL ?? (redPedida ? REDES[redPedida] : env.NEXT_PUBLIC_RPC_URL || REDES.devnet);
  const esLocal = /127\.0\.0\.1|localhost/.test(rpc);
  const conn = new Connection(rpc, "confirmed");
  console.log("Red:", esLocal ? `local (${rpc})` : rpc);

  const negocio = env.NEGOCIO_SECRET ? Keypair.fromSecretKey(bs58.decode(env.NEGOCIO_SECRET)) : Keypair.generate();
  console.log("Llave del negocio:", negocio.publicKey.toBase58());
  // Guardamos la llave de inmediato, pase lo que pase después.
  escribirEnv({ ...env, NEGOCIO_SECRET: bs58.encode(negocio.secretKey) });

  let saldo: number;
  try {
    saldo = await conn.getBalance(negocio.publicKey);
  } catch {
    console.error(esLocal
      ? "\nNo responde la red local. ¿Está corriendo `solana-test-validator` en otra pestaña?"
      : "\nNo responde devnet. Revisa tu conexión a internet.");
    process.exit(1);
  }

  if (saldo < SOL_MINIMO * LAMPORTS_PER_SOL) {
    if (esLocal) {
      console.log("Pidiendo SOL de prueba a la red local...");
      const sig = await conn.requestAirdrop(negocio.publicKey, 5 * LAMPORTS_PER_SOL);
      await conn.confirmTransaction(sig, "confirmed");
      saldo = await conn.getBalance(negocio.publicKey);
    } else {
      console.error(
        `\nLa llave del negocio tiene ${saldo / LAMPORTS_PER_SOL} SOL en devnet y necesita al menos ${SOL_MINIMO}.\n` +
          "El airdrop por RPC de devnet está cerrado. Consigue SOL de devnet (faucet.solana.com con GitHub,\n" +
          "o pídeselo a los mentores) para esta dirección y vuelve a correr el comando:\n\n  " +
          negocio.publicKey.toBase58() + "\n"
      );
      process.exit(1);
    }
  }
  console.log("Saldo:", saldo / LAMPORTS_PER_SOL, "SOL");

  // ¿El token guardado sirve en esta red?
  let mint = env.NEXT_PUBLIC_RPC_URL === rpc ? env.NEXT_PUBLIC_MINT : undefined;
  if (mint) {
    const info = await conn.getAccountInfo(new PublicKey(mint)).catch(() => null);
    if (!info) mint = undefined;
  }
  if (!mint) {
    console.log("Creando token del negocio en esta red...");
    mint = (await createMint(conn, negocio, negocio.publicKey, null, DECIMALES)).toBase58();
  } else {
    console.log("Reutilizando el token que ya existe en esta red.");
  }

  escribirEnv({
    ...env,
    NEGOCIO_SECRET: bs58.encode(negocio.secretKey),
    NEXT_PUBLIC_MINT: mint,
    NEXT_PUBLIC_NEGOCIO_NOMBRE: nombre ?? env.NEXT_PUBLIC_NEGOCIO_NOMBRE ?? "Mi Negocio",
    NEXT_PUBLIC_RPC_URL: rpc,
    ADMIN_PIN: env.ADMIN_PIN ?? String(Math.floor(1000 + Math.random() * 9000)),
  });

  const final = leerEnv();
  console.log("\nListo. Token del negocio:", mint);
  console.log(explorer(mint, rpc));
  console.log("PIN de caja (para emitir tarjetas):", final.ADMIN_PIN);
  console.log("\nReinicia el servidor (Ctrl+C y `npm run dev`, o `npm run demo`) para que tome estos cambios.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

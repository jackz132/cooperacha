// Crea la llave del negocio y su token (mint) en devnet, y escribe .env.local.
//
// Uso:  npm run crear-negocio -- "Fonda Doña Lupe"
//
// Si ya existe .env.local con NEGOCIO_SECRET, reutiliza esa llave (para no
// perder el SOL que ya tenga) y solo crea un mint nuevo si falta.

import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { createMint } from "@solana/spl-token";
import bs58 from "bs58";
import fs from "node:fs";
import path from "node:path";

const RPC = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const DECIMALES = 2;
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
  const txt = Object.entries(v).map(([k, val]) => `${k}="${val}"`).join("\n") + "\n";
  fs.writeFileSync(ENV, txt);
}

async function main() {
  const nombre = process.argv[2];
  const env = leerEnv();
  const conn = new Connection(RPC, "confirmed");

  const negocio = env.NEGOCIO_SECRET
    ? Keypair.fromSecretKey(bs58.decode(env.NEGOCIO_SECRET))
    : Keypair.generate();
  console.log("Llave del negocio:", negocio.publicKey.toBase58());

  let saldo = await conn.getBalance(negocio.publicKey);
  if (saldo < 0.2 * LAMPORTS_PER_SOL) {
    console.log("Pidiendo 1 SOL de prueba (airdrop)...");
    try {
      const sig = await conn.requestAirdrop(negocio.publicKey, LAMPORTS_PER_SOL);
      await conn.confirmTransaction(sig, "confirmed");
      saldo = await conn.getBalance(negocio.publicKey);
    } catch (e) {
      // Guardamos la llave igual, para poder fondearla a mano.
      escribirEnv({ ...env, NEGOCIO_SECRET: bs58.encode(negocio.secretKey) });
      console.error(
        "\nEl airdrop falló (devnet lo limita seguido). Fondea a mano esta dirección en\n" +
          "https://faucet.solana.com y vuelve a correr el comando:\n\n  " +
          negocio.publicKey.toBase58() + "\n"
      );
      process.exit(1);
    }
  }
  console.log("Saldo:", saldo / LAMPORTS_PER_SOL, "SOL");

  let mint = env.NEXT_PUBLIC_MINT;
  if (!mint) {
    console.log("Creando token del negocio...");
    const m = await createMint(conn, negocio, negocio.publicKey, null, DECIMALES);
    mint = m.toBase58();
  }

  escribirEnv({
    ...env,
    NEGOCIO_SECRET: bs58.encode(negocio.secretKey),
    NEXT_PUBLIC_MINT: mint,
    NEXT_PUBLIC_NEGOCIO_NOMBRE: nombre ?? env.NEXT_PUBLIC_NEGOCIO_NOMBRE ?? "Mi Negocio",
    NEXT_PUBLIC_RPC_URL: env.NEXT_PUBLIC_RPC_URL ?? RPC,
    ADMIN_PIN: env.ADMIN_PIN ?? String(Math.floor(1000 + Math.random() * 9000)),
  });

  const final = leerEnv();
  console.log("\nListo. Token del negocio:", mint);
  console.log(`https://explorer.solana.com/address/${mint}?cluster=devnet`);
  console.log("PIN de caja (para emitir tarjetas):", final.ADMIN_PIN);
  console.log("\nAhora corre: npm run dev");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

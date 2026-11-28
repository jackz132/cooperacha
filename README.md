# Cooperacha 🎁

Tarjetas de regalo de negocios locales que se mandan por WhatsApp, con regalo grupal, sobre Solana.
Proyecto para el **Dev3pack Global Hackathon**, Build Station Puebla.

**El problema:** los negocios medianos casi nunca ofrecen tarjetas de regalo (las de plástico cuestan, se pierden y se falsifican, y las plataformas cobran comisiones altas). Y cuando un grupo se coopera para un regalo, alguien termina juntando el dinero a mano.

**La solución:** el negocio emite saldo como un token de Solana; el cliente lo recibe como un link de WhatsApp, sin instalar nada ni crear wallet, y lo gasta en partes en caja. Los amigos pueden juntar el regalo entre todos, y el negocio ve en tiempo real cuánto vendió y cuánto le falta entregar, todo verificable en la blockchain.

## Qué hace
| Pantalla | Para quién | Qué hace |
|---|---|---|
| `/` Emitir | Caja | Emite una tarjeta (monto, para quién, mensaje) y la manda por WhatsApp. Historial de links emitidos en ese dispositivo. |
| `/t#…` Tarjeta | Quien recibe | Saldo en vivo, mensaje (también en voz), quién la regaló, y pagar en caja escaneando el QR o con un código de 4 dígitos. |
| `/cobrar` | Caja | Genera un cobro con QR + código y cambia sola a "Pagado". |
| `/panel` | Negocio | Vendido, por canjear, canjeado y actividad; cada cifra enlaza a Solana. |
| `/cooperacha` → `/c/<id>` | Grupo de amigos | Regalo grupal con meta y barra de progreso; al llegar a la meta se manda la tarjeta. |

## Cómo funciona en Solana
- **Un token SPL por negocio** (1 token = 1 peso, 2 decimales). Emitir una tarjeta es `mintTo`; canjear en caja es `burn`. El **supply** del token es exactamente lo que el negocio debe en tarjetas.
- **La llave de cada tarjeta nace en el navegador** y viaja solo en el fragmento `#` del link, que el navegador nunca manda al servidor. Al servidor solo llega la llave pública. El link funciona como efectivo.
- **Canje sin que el cliente tenga SOL:** el servidor arma la transacción de quema y la firma como quien paga la comisión; la tarjeta firma en el teléfono del cliente. El servidor rechaza cualquier transacción distinta de la que preparó.
- **Cooperacha:** cada aporte se emite al instante a la tarjeta del regalo (una transacción por aporte, verificable). La llave del regalo vive solo en el teléfono de quien organiza; el link del grupo no la incluye.

> Demo: en la cooperacha el pago de cada aporte es **simulado**. En producción, el aporte se emite solo al confirmarse el pago real (tarjeta, SPEI o Solana Pay en USDC). Lo mismo aplica a la emisión en caja, que hoy se protege con un PIN.

## Correrlo
Necesitas Node 20 o superior.

```bash
npm install
npm run crear-negocio -- "Fonda Doña Lupe" --red devnet   # o --red local
npm run dev                                                 # http://localhost:3000
```

`crear-negocio` crea la llave del negocio y su token, escribe `.env.local` e imprime el **PIN de caja**. Siempre reutiliza la misma llave; si cambias de red, crea un token nuevo en esa red. Después de correrlo, reinicia el servidor.

### SOL para el negocio
- **Devnet:** el airdrop por RPC está cerrado. Consigue SOL de devnet en https://faucet.solana.com (con GitHub) o pídeselo a los mentores, para la dirección que imprime el script. Con 0.05 SOL alcanza para decenas de tarjetas.
- **Red local** (sin depender de devnet): instala el CLI de Solana, deja corriendo `solana-test-validator` en otra pestaña y usa `--red local`. Ahí el SOL es ilimitado. La red local borra historial viejo; el panel lo compensa registrando cada movimiento en `.data/`.

### Probar desde el celular
- **Misma Wi-Fi:** abre la dirección "Network" que muestra la Terminal (ej. `http://192.168.1.102:3000`). Todo funciona salvo la cámara (los celulares solo la permiten en HTTPS); usa el código de 4 dígitos.
- **Con HTTPS (para el demo):** expón tu Mac con un túnel de Cloudflare. Funciona desde cualquier red y habilita el botón "Escanear QR":
  ```bash
  # una sola vez: descargar cloudflared para Mac con Apple Silicon
  curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-arm64.tgz | tar xz
  npm run demo     # compila y arranca en modo producción (pestaña 1)
  npm run tunel    # imprime una URL https://….trycloudflare.com (pestaña 2)
  ```
  Abre la caja con esa URL `https://…` para que los links y QR la usen. La URL cambia cada vez que arrancas el túnel.

## Publicar en Vercel
1. En https://vercel.com, **Add New → Project** e importa este repo.
2. En **Environment Variables** pega las de tu `.env.local`: `NEGOCIO_SECRET`, `NEXT_PUBLIC_MINT`, `NEXT_PUBLIC_NEGOCIO_NOMBRE`, `NEXT_PUBLIC_RPC_URL` (`https://api.devnet.solana.com`) y `ADMIN_PIN`.
3. Deploy. Luego, en el proyecto: **Storage → Upstash (Redis) → Create** y conéctalo al proyecto. Eso agrega `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
4. **Deployments → Redeploy** para que tome Redis.

Sin las variables de Redis la app guarda cobros, cooperachas y el registro del panel en `.data/almacen.json` (sirve en tu computadora, no en Vercel).

## Estructura
```
app/page.tsx                 Caja: emitir, mandar por WhatsApp, copiar link e historial
app/t/page.tsx               Tarjeta: saldo, voz, quién la regaló y pagar en caja
app/t/Escaner.tsx            Escáner de QR con la cámara (jsQR)
app/cobrar/page.tsx          Caja: cobro con QR + código
app/pagar/page.tsx           Al escanear el QR con la cámara del teléfono
app/panel/page.tsx           Panel del negocio (PIN)
app/cooperacha/page.tsx      Crear regalo grupal
app/c/[id]/page.tsx          Página del grupo: progreso, aportar, mandar la tarjeta
app/api/tarjetas             Emitir saldo (mintTo)
app/api/saldo                Saldo de una tarjeta
app/api/cobros/...           Crear/buscar cobro, preparar la quema, verificar y enviar
app/api/cooperachas/...      Crear, consultar y aportar
app/api/panel                Resumen del negocio
lib/enlace.ts                La tarjeta dentro del link (#)
lib/pagar.ts                 Cliente: firma de la tarjeta y tarjetas guardadas
lib/voz.ts                   Mensaje de voz con la voz del navegador
lib/almacen.server.ts        Redis (Upstash REST) o archivo local
lib/*.server.ts              Llave del negocio, cobros, cooperachas, panel (solo servidor)
scripts/crear-negocio.ts     Llave + token del negocio en devnet o red local
```

Cobros, cooperachas y el registro de movimientos se guardan en Upstash Redis cuando están sus variables (Vercel), o en `.data/almacen.json` en local (excluido de git).

## Siguientes pasos
- [x] Emitir y mandar tarjetas por WhatsApp
- [x] Canje en caja con QR o código, uso en partes
- [x] Panel del negocio verificable en Solana
- [x] Cooperacha (regalo grupal)
- [x] Mensaje de voz (voz del navegador)
- [ ] Pago real de aportes y tarjetas (Solana Pay en USDC / pasarela)
- [ ] "Guardar en mi cuenta" con login por correo
- [ ] Red de negocios aliados que aceptan la misma tarjeta
- [ ] Voz natural con ElevenLabs

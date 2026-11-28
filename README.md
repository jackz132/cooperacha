# Cooperacha 🎁

Tarjetas de regalo de negocios locales que se mandan por WhatsApp, sobre Solana (devnet).
Proyecto para el Dev3pack Global Hackathon, Build Station Puebla.

## Paso 1 (este código)
- El negocio tiene su propio token en Solana (1 token = 1 peso, 2 decimales).
- En la caja (`/`) se emite una tarjeta: monto, para quién y mensaje.
- La tarjeta es un **link** (`/t#...`) que se manda por WhatsApp. Quien lo abre ve su saldo real leído de Solana, sin instalar nada ni crear wallet.

### Cómo está protegido el link
1. La llave de la tarjeta se genera **en el navegador**.
2. Al servidor solo llega la llave **pública**. El negocio emite el saldo ahí y paga las comisiones.
3. La llave secreta viaja en el fragmento `#` de la URL, que el navegador nunca manda al servidor.

Ojo: el link funciona como efectivo, quien lo tenga puede gastar el saldo. Más adelante se agrega "Guardar en mi cuenta" (login con correo).

## Correrlo
Necesitas Node 20 o superior.

```bash
npm install
npm run crear-negocio -- "Fonda Doña Lupe"   # crea llave + token en devnet y escribe .env.local
npm run dev                                   # http://localhost:3000
```

`crear-negocio` imprime el **PIN de caja** que pide la pantalla para emitir tarjetas.

Si el airdrop falla (devnet lo limita seguido), el script te da una dirección. Pídele SOL de prueba en https://faucet.solana.com y vuelve a correr el comando, que reutiliza la misma llave.

Para probar el link desde tu celular, ambos deben estar en la misma red: abre `http://<IP-de-tu-compu>:3000`, o despliega en Vercel copiando las variables de `.env.local`.

## Cooperacha (regalo grupal)
1. Quien organiza entra a `/cooperacha`: para quién, su nombre, meta y mensaje. La llave de la tarjeta nace en su teléfono y se guarda ahí (no en la URL).
2. Comparte el link del grupo (`/c/<id>`). Cada amigo aporta con nombre, monto y mensaje; cada aporte se emite al momento a la tarjeta y tiene su transacción en Solana.
3. Al llegar a la meta, en el teléfono de quien organiza aparece "Mandar la tarjeta a …". Quien recibe ve el saldo y "De parte de Mari, Pepe y Sofi" con sus mensajes.

Demo: el pago de cada aporte es simulado. En producción se confirma el pago real (tarjeta, SPEI o Solana Pay) antes de emitir. Las cooperachas se guardan en `.data/cooperachas.json`.

## Canje en caja
1. Caja → Cobrar: monto + PIN. Sale un QR y un código de 4 dígitos.
2. El cliente escribe el código en su tarjeta o escanea el QR con la cámara (abre `/pagar` con las tarjetas que ya abrió en ese teléfono).
3. El servidor arma una transacción que QUEMA el monto de la tarjeta; el negocio firma como quien paga la comisión y la tarjeta firma en el teléfono. El servidor rechaza cualquier transacción distinta a la que preparó.

Abre la caja con la dirección "Network" (ej. `http://192.168.1.102:3000/cobrar`) para que el QR funcione en el celular. Los cobros pendientes viven en memoria: se pierden si reinicias el servidor (los saldos no).

## Red local (si devnet no da SOL)
El airdrop por RPC de devnet está cerrado. Para trabajar sin SOL de devnet:
```bash
solana-test-validator                       # en una pestaña aparte, déjalo corriendo
RPC_URL=http://127.0.0.1:8899 npm run crear-negocio -- "Fonda Doña Lupe"
npm run dev
```
Para pasar a devnet: fondea la llave del negocio, cambia `NEXT_PUBLIC_RPC_URL` en `.env.local` a `https://api.devnet.solana.com`, borra `NEXT_PUBLIC_MINT` y corre `npm run crear-negocio` otra vez.

## Estructura
```
app/page.tsx              Caja: emitir tarjeta y mandar por WhatsApp
app/t/page.tsx            Vista de la tarjeta (saldo en vivo)
app/api/tarjetas/route.ts Emite saldo (mintTo) a la llave pública de la tarjeta
app/api/saldo/route.ts    Saldo de una tarjeta (lo consulta el servidor)
app/cobrar/page.tsx       Caja: generar cobro (QR + código) y esperar el pago
app/pagar/page.tsx        Al escanear el QR: elegir tarjeta guardada y pagar
app/api/cobros/...        Crear/buscar cobro, preparar la quema, verificar y enviar
app/panel/page.tsx        Panel del negocio (requiere PIN)
lib/panel.server.ts       Resumen desde Solana + registro de movimientos (.data/)
lib/pagar.ts              Cliente: firma de la tarjeta y tarjetas guardadas en el teléfono
lib/enlace.ts             Codifica/decodifica la tarjeta en el link
lib/config.ts             Config pública (RPC, mint, nombre)
lib/negocio.server.ts     Llave del negocio (solo servidor)
scripts/crear-negocio.ts  Crea el token del negocio en devnet
```

## Lo que sigue
- [x] Canje en caja con QR o código de 4 dígitos, uso en partes; el saldo canjeado se quema.
- [x] Panel del negocio (`/panel`): vendido, por canjear (supply del token), canjeado y actividad, verificable en Solana.
- [x] Cooperacha (`/cooperacha`): regalo grupal con barra de progreso; cada aporte se emite a la tarjeta en Solana. Pago simulado en la demo.
- [ ] Mensaje de voz con IA.
- [ ] Red de negocios aliados.

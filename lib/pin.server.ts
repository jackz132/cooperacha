import "server-only";

// PIN de caja (ver README): protege las operaciones que solo hace el negocio.
export function pinValido(pin: unknown): boolean {
  return Boolean(process.env.ADMIN_PIN) && pin === process.env.ADMIN_PIN;
}

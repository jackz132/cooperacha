// Mensaje de voz con la síntesis de voz del propio navegador (gratis, sin
// API key). Prefiere una voz en español de México si el teléfono la tiene.

export function vozDisponible(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function elegirVoz(): SpeechSynthesisVoice | undefined {
  const voces = window.speechSynthesis.getVoices();
  return (
    voces.find((v) => v.lang === "es-MX") ??
    voces.find((v) => v.lang.startsWith("es-US")) ??
    voces.find((v) => v.lang.startsWith("es"))
  );
}

export function hablar(texto: string, alTerminar?: () => void) {
  if (!vozDisponible()) return;
  const s = window.speechSynthesis;
  s.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = "es-MX";
  u.rate = 0.95;
  const voz = elegirVoz();
  if (voz) u.voice = voz;
  u.onend = () => alTerminar?.();
  u.onerror = () => alTerminar?.();
  s.speak(u);
}

export function callar() {
  if (vozDisponible()) window.speechSynthesis.cancel();
}

// Quita emojis para que la voz no los deletree.
export const sinEmojis = (t: string) =>
  t.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();

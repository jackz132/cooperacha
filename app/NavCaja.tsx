import Link from "next/link";

export default function NavCaja({ activa }: { activa: "emitir" | "cobrar" | "panel" }) {
  return (
    <nav className="nav">
      <Link href="/" className={activa === "emitir" ? "activa" : ""}>Emitir</Link>
      <Link href="/cobrar" className={activa === "cobrar" ? "activa" : ""}>Cobrar</Link>
      <Link href="/panel" className={activa === "panel" ? "activa" : ""}>Panel</Link>
    </nav>
  );
}

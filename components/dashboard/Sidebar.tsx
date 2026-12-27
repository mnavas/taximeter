"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Avatar, Icon, Wordmark, type IconName } from "@/components/brand";

const NAV: { href: string; label: string; icon: IconName}[] = [
  { href: "/dashboard", label: "Resumen", icon: "overview" },
  { href: "/dashboard/map", label: "Mapa en vivo", icon: "map" },
  { href: "/dashboard/fleet", label: "Taxis", icon: "taxi" },
  { href: "/dashboard/drivers", label: "Conductores", icon: "driver" },
  { href: "/dashboard/fares", label: "Tarifas", icon: "fare" },
  { href: "/dashboard/reports", label: "Reportes", icon: "report" },
  { href: "/dashboard/settings", label: "Ajustes", icon: "settings" },
];

export default function Sidebar({ email }: { email: string | null }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <aside className="tm-side tm-stage">
      <div className="tm-side-brand">
        <Wordmark />
        <small className="tm-side-sub">
          Panel de la empresa
        </small>
      </div>

      <nav className="tm-side-nav">
        {NAV.map((item) => {
          const active =
            item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} className={`tm-nav-link${active ? " active" : ""}`}>
              <Icon name={item.icon} size={19} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div
        className="tm-side-foot"
        style={{ marginTop: "auto", position: "relative", zIndex: 1, paddingBottom: 18 }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: 10,
            borderRadius: 12,
            background: "rgba(255,255,255,0.04)",
            border: "1px solid var(--asphalt-line)",
          }}
        >
          <Avatar name={email ?? "Admin"} size={32} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12, color: "var(--street-muted)" }}>Sesión iniciada</div>
            <div
              title={email ?? ""}
              style={{ fontSize: 13, color: "var(--street-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
            >
              {email ?? "Admin"}
            </div>
          </div>
          <button
            onClick={logout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            style={{
              background: "transparent",
              border: 0,
              color: "var(--street-muted)",
              cursor: "pointer",
              padding: 6,
              borderRadius: 8,
              display: "grid",
              placeItems: "center",
            }}
          >
            <Icon name="logout" size={18} />
          </button>
        </div>
      </div>
      <div className="tm-checker" />
    </aside>
  );
}

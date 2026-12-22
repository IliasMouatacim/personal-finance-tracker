"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArrowLeftRight,
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  Target,
  UserRound,
} from "lucide-react";
import Brand from "@/components/Brand";
import { ThemeToggle } from "@/components/ThemeToggle";
import { api } from "@/lib/api";
import { leaveTo } from "@/lib/leave";
import { useUser } from "@/lib/queries";

const LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  {
    href: "/dashboard#transactions",
    label: "Transactions",
    icon: ArrowLeftRight,
  },
  {
    href: "/dashboard#insights",
    label: "Insights",
    icon: ChartNoAxesCombined,
  },
  { href: "/dashboard#planning", label: "Plans", icon: Target },
  { href: "/account", label: "Account", icon: UserRound },
];

/** The sidebar and page header around every signed-in page. */
export default function AppShell({
  eyebrow,
  title,
  subtitle,
  actions,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { data: user } = useUser();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  async function signOut() {
    setLeaving(true);
    setError("");
    try {
      await api.logout();
      leaveTo("/login");
    } catch {
      setError("You’re still signed in: we couldn’t reach the server.");
      setLeaving(false);
    }
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Dashboard navigation">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              className={href === pathname ? "active" : undefined}
              aria-current={href === pathname ? "page" : undefined}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="eyebrow">YOUR PERSONAL SPACE</span>
          <p>{user?.email}</p>
          <button className="button" onClick={signOut} disabled={leaving}>
            <LogOut size={15} />
            Sign out
          </button>
        </div>
      </aside>
      <main className="app-main">
        <header className="app-header">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="header-actions">
            <ThemeToggle />
            {actions}
            <button
              className="button mobile-signout"
              onClick={signOut}
              disabled={leaving}
              aria-label="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}

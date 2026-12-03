"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "./ui";
import { api } from "@/lib/client";

const NAV = [
  { n: "01", href: "/dashboard", label: "Dashboard" },
  { n: "02", href: "/contacts", label: "Contacts" },
  { n: "03", href: "/applications", label: "Applications" },
  { n: "04", href: "/firms", label: "Firms" },
  { n: "05", href: "/settings", label: "Settings" },
];

function NavLinks({ pathname, onNavigate }) {
  return (
    <ul className="flex flex-col">
      {NAV.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`group flex items-center gap-4 px-6 h-11 text-[14px] ${active ? "text-ink" : "text-muted hover:text-ink"}`}
            >
              <span
                className={`font-mono text-[11px] inline-flex items-center justify-center size-[26px] border ${
                  active ? "round border-ink text-ink" : "border-transparent"
                }`}
              >
                {item.n}
              </span>
              <span className={active ? "font-medium" : ""}>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function Sidebar({ email }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const footer = (
    <div className="px-6 py-5 border-t border-hairline">
      <p className="eyebrow truncate" title={email}>
        {email}
      </p>
      <button onClick={signOut} className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-ink hover:underline cursor-pointer">
        Sign out
      </button>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[240px] flex-col border-r border-hairline bg-paper">
        <div className="px-6 h-[88px] flex items-center border-b border-hairline">
          <Link href="/dashboard" aria-label="Coffee Chat home">
            <Logo />
          </Link>
        </div>
        <nav aria-label="Main" className="py-6 flex-1">
          <NavLinks pathname={pathname} />
        </nav>
        {footer}
      </aside>

      {/* Narrow screens: top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-hairline bg-paper px-5 h-14">
        <Link href="/dashboard" aria-label="Coffee Chat home">
          <Logo />
        </Link>
        <button
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="font-mono text-[11px] uppercase tracking-[0.12em] border border-ink px-3 h-8 cursor-pointer"
        >
          {open ? "Close" : "Menu"}
        </button>
      </header>
      {open && (
        <nav id="mobile-nav" aria-label="Main" className="lg:hidden border-b border-hairline bg-paper py-2">
          <NavLinks pathname={pathname} onNavigate={() => setOpen(false)} />
          {footer}
        </nav>
      )}
    </>
  );
}

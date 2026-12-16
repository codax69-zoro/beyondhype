"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, GitCompare, Search, Sliders, ClipboardCheck, Wand2 } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Explore", icon: Search },
  { href: "/finder", label: "Find Best Fit", icon: Sliders },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/predict", label: "Predict New", icon: Wand2 },
  { href: "/ownership", label: "Share Review", icon: ClipboardCheck },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              BeyondHype
            </span>
            <p className="hidden text-[11px] text-slate-500 sm:block">
              Real buyer reviews · Beyond launch hype
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/products/")
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition sm:px-3 ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

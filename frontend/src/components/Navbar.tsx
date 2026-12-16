"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, GitCompare, Search, Sliders, Wand2 } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Explore", icon: Search },
  { href: "/finder", label: "Find best fit", icon: Sliders },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/predict", label: "Predict new", icon: Wand2 },
  { href: "/ownership", label: "Share review", icon: ClipboardCheck },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1140px] items-center justify-between px-5 py-3.5 sm:px-8">
        <Link href="/" className="group flex items-baseline gap-3">
          <span className="font-display text-[26px] leading-none tracking-[-0.02em] text-light-on-surface">
            BeyondHype
          </span>
          <span className="hidden font-mono text-[11px] text-stone-grey sm:inline">
            Audio Research Journal
          </span>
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
                className={`flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-sm transition duration-[140ms] ease-out sm:px-3 ${
                  active
                    ? "bg-light-primary text-white"
                    : "text-light-on-surface-variant hover:bg-light-surface-low hover:text-light-on-surface"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "BeyondHype — Real Buyer Reviews & Smart AI Forecasts",
  description: "An evidence-led audio research journal: see how gadgets hold up beyond launch day.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,400;0,500;1,400&family=PT+Sans:ital,wght@0,400;0,700;1,400&family=Spline+Sans+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-light-surface text-light-on-surface font-body antialiased paper-grain">
        <Navbar />
        <main className="mx-auto max-w-[1140px] px-5 py-10 sm:px-8 sm:py-12">{children}</main>
      </body>
    </html>
  );
}

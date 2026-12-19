import type { Metadata } from "next";

import type { ReactNode } from "react";

import { GeistSans } from "geist/font/sans";

import { GeistMono } from "geist/font/mono";

import { OrbitProvider } from "@/components/providers/OrbitProvider";

import { PlatformShell } from "@/components/platform/PlatformShell";

import "./globals.css";
import "./platform.css";

export const metadata: Metadata = {
  title: {
    default: "NEON ORBIT — Spatial Gaming",

    template: "%s · NEON ORBIT",
  },

  description:
    "Многостраничная 3D-платформа с виртуальными DEMO-кредитами и проверяемыми игровыми раундами.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <body>
        <OrbitProvider>
          <PlatformShell>
            {children}
          </PlatformShell>
        </OrbitProvider>
      </body>
    </html>
  );
}

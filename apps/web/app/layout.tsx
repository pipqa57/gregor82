import type { Metadata, Viewport } from "next";

import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

import "./globals.css";

export const metadata: Metadata = {
  title: "NEON ORBIT — Spatial Playground",

  description:
    "Шесть процедурных игр с виртуальными DEMO-кредитами.",

  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,

  themeColor: "#05060A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ru"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <body>
        {children}

        <div
          className="orbit-grain"
          aria-hidden="true"
        />
      </body>
    </html>
  );
}

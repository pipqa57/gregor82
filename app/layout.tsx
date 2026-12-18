import "./globals.css";

import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "NEON ORBIT — Demo Arcade",
  description: "Процедурная 3D-аркада на виртуальные кредиты"
};

export default function Layout({
  children
}: {
  children: ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}

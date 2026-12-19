import Link from "next/link";

import { Orbit } from "lucide-react";

export default function NotFound() {
  return (
    <div className="spatial-surface flex min-h-[55dvh] flex-col items-center justify-center gap-5 p-8 text-center">
      <Orbit
        size={64}

        className="text-orbit-cyan"
      />

      <div className="numeric text-sm text-white/40">
        ERROR 404
      </div>

      <h1 className="platform-section-title">
        Страница вне орбиты
      </h1>

      <p className="max-w-md text-sm leading-6 text-white/50">
        Этот адрес не соответствует доступной странице
        или игровому модулю.
      </p>

      <Link
        href="/"

        className="rounded-2xl bg-orbit-cyan px-6 py-3 font-semibold text-[#07141a]"
      >
        Вернуться в лобби
      </Link>
    </div>
  );
}

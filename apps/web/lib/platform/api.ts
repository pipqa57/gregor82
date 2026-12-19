import type {
  Game,
  LedgerPage,
  PlayerIdentity,
  PlatformOverview,
  PlatformProfile,
  ProfileHistoryPage,
  UpdateIdentityInput,
} from "@orbit/shared";

import {
  SERVER_URL,
  getStoredSession,
} from "@/lib/network/api";

async function request<T>(
  path: string,

  options: RequestInit = {},
): Promise<T> {
  const session = getStoredSession();

  if (!session?.token) {
    throw new Error(
      "Пользовательская сессия не инициализирована",
    );
  }

  const headers = new Headers(options.headers);

  headers.set(
    "Authorization",
    `Bearer ${session.token}`,
  );

  if (options.body) {
    headers.set(
      "Content-Type",
      "application/json",
    );
  }

  const response = await fetch(
    `${SERVER_URL}${path}`,
    {
      ...options,

      headers,

      cache: "no-store",
    },
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ?? "Ошибка загрузки данных",
    );
  }

  return data as T;
}

interface Pagination {
  limit?: number;

  offset?: number;

  game?: Game;
}

function query({
  limit = 15,

  offset = 0,

  game,
}: Pagination) {
  const parameters = new URLSearchParams({
    limit: String(limit),

    offset: String(offset),
  });

  if (game) {
    parameters.set("game", game);
  }

  return parameters.toString();
}

export const platformApi = {
  profile(signal?: AbortSignal) {
    return request<PlatformProfile>(
      "/api/platform/profile",

      { signal },
    );
  },

  updateIdentity(input: UpdateIdentityInput) {
    return request<PlayerIdentity>(
      "/api/platform/profile",
      {
        method: "PATCH",

        body: JSON.stringify(input),
      },
    );
  },

  history(
    params: Pagination,

    signal?: AbortSignal,
  ) {
    return request<ProfileHistoryPage>(
      `/api/platform/history?${query(params)}`,

      { signal },
    );
  },

  ledger(
    params: Pagination,

    signal?: AbortSignal,
  ) {
    return request<LedgerPage>(
      `/api/platform/ledger?${query(params)}`,

      { signal },
    );
  },

  overview(signal?: AbortSignal) {
    return request<PlatformOverview>(
      "/api/platform/overview",

      { signal },
    );
  },
};

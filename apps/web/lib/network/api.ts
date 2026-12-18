import type {
  BetView,
  FairProof,
  Snapshot,
} from "@orbit/shared";

export const SERVER_URL =
  process.env.NEXT_PUBLIC_SERVER_URL ??
  "http://localhost:4000";

const SESSION_KEY = "orbit:v3:session";

export interface Session {
  token: string;
  userId: string;
  name: string;
}

export interface HistoryResponse {
  items: BetView[];
  limit: number;
  offset: number;
}

let sessionPromise: Promise<Session> | null = null;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function getStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(
      SESSION_KEY,
    );

    if (!raw) {
      return null;
    }

    const session = JSON.parse(raw) as Session;

    if (
      !/^[a-f0-9]{64}$/.test(session.token) ||
      typeof session.userId !== "string"
    ) {
      return null;
    }

    return session;
  } catch {
    return null;
  }
}

let memorySession: Session | null = null;

export async function ensureSession(): Promise<Session> {
  const existing =
    memorySession ?? getStoredSession();

  if (existing) {
    memorySession = existing;
    return existing;
  }

  if (sessionPromise) {
    return sessionPromise;
  }

  sessionPromise = (async () => {
    const response = await fetch(
      `${SERVER_URL}/api/session`,
      {
        method: "POST",
        cache: "no-store",

        signal: AbortSignal.timeout(12000),
      },
    );

    if (!response.ok) {
      throw new ApiError(
        response.status,
        "Не удалось создать DEMO-сессию",
      );
    }

    const session =
      (await response.json()) as Session;

    memorySession = session;

    try {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify(session),
      );
    } catch {
      // Сессия сохраняется в памяти вкладки.
    }

    return session;
  })();

  try {
    return await sessionPromise;
  } finally {
    sessionPromise = null;
  }
}

export function clearSession(): void {
  memorySession = null;

  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Хранилище может быть недоступно.
  }
}

async function authenticated<T>(
  path: string,
): Promise<T> {
  const session = await ensureSession();

  const response = await fetch(
    `${SERVER_URL}${path}`,
    {
      headers: {
        Authorization: `Bearer ${session.token}`,
      },

      cache: "no-store",

      signal: AbortSignal.timeout(12000),
    },
  );

  if (!response.ok) {
    let message = "Ошибка запроса";

    try {
      const body = (await response.json()) as {
        message?: string;
      };

      if (body.message) {
        message = body.message;
      }
    } catch {
      // Ответ может не содержать JSON.
    }

    throw new ApiError(
      response.status,
      message,
    );
  }

  return response.json() as Promise<T>;
}

export const api = {
  me(): Promise<Snapshot> {
    return authenticated<Snapshot>(
      "/api/me",
    );
  },

  history(
    limit = 30,
    offset = 0,
  ): Promise<HistoryResponse> {
    return authenticated<HistoryResponse>(
      `/api/history?limit=${limit}&offset=${offset}`,
    );
  },

  fair(
    roundId: string,
  ): Promise<FairProof> {
    return authenticated<FairProof>(
      `/api/fair/${encodeURIComponent(roundId)}`,
    );
  },
};

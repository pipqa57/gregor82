CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "tokenHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    "isBot" BOOLEAN NOT NULL DEFAULT false,

    "balance" BIGINT NOT NULL DEFAULT 1000000
        CHECK ("balance" >= 0),

    "revision" INTEGER NOT NULL DEFAULT 0,

    "serverSeed" TEXT NOT NULL,
    "clientSeed" TEXT NOT NULL,

    "nonce" INTEGER NOT NULL DEFAULT 0,

    "faucetAt" DATETIME,

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "Round" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "game" TEXT NOT NULL,
    "status" TEXT NOT NULL,

    "version" TEXT NOT NULL,

    "serverSeed" TEXT NOT NULL,
    "clientSeed" TEXT NOT NULL,

    "commitment" TEXT NOT NULL,

    "nonce" INTEGER NOT NULL,

    "input" TEXT NOT NULL DEFAULT '{}',

    "result" TEXT NOT NULL DEFAULT '{}',

    "startsAt" DATETIME,

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    "finishedAt" DATETIME
);

CREATE TABLE "Bet" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "userId" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,

    "slot" INTEGER NOT NULL DEFAULT 0,

    "stake" BIGINT NOT NULL
        CHECK ("stake" > 0),

    "payout" BIGINT NOT NULL DEFAULT 0
        CHECK ("payout" >= 0),

    "multiplier" BIGINT NOT NULL DEFAULT 0,

    "autoCashoutX100" INTEGER NOT NULL DEFAULT 0,

    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    "settledAt" DATETIME,

    FOREIGN KEY ("userId")
        REFERENCES "User" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    FOREIGN KEY ("roundId")
        REFERENCES "Round" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

CREATE TABLE "LedgerTransaction" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "userId" TEXT NOT NULL,
    "betId" TEXT,

    "kind" TEXT NOT NULL,

    "delta" BIGINT NOT NULL,
    "balance" BIGINT NOT NULL,

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY ("userId")
        REFERENCES "User" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    FOREIGN KEY ("betId")
        REFERENCES "Bet" ("id")
        ON DELETE SET NULL
        ON UPDATE CASCADE
);

CREATE TABLE "Receipt" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "userId" TEXT NOT NULL,

    "requestId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "response" TEXT NOT NULL,

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY ("userId")
        REFERENCES "User" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY ("userId")
        REFERENCES "User" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "User_tokenHash_key"
    ON "User"("tokenHash");

CREATE INDEX "User_isBot_idx"
    ON "User"("isBot");

CREATE INDEX "Round_game_status_idx"
    ON "Round"("game", "status");

CREATE INDEX "Round_game_createdAt_idx"
    ON "Round"("game", "createdAt");

CREATE UNIQUE INDEX "Bet_userId_roundId_slot_key"
    ON "Bet"("userId", "roundId", "slot");

CREATE INDEX "Bet_userId_status_idx"
    ON "Bet"("userId", "status");

CREATE INDEX "Bet_roundId_status_idx"
    ON "Bet"("roundId", "status");

CREATE INDEX "Bet_settledAt_idx"
    ON "Bet"("settledAt");

CREATE UNIQUE INDEX "LedgerTransaction_betId_kind_key"
    ON "LedgerTransaction"("betId", "kind");

CREATE INDEX "LedgerTransaction_userId_createdAt_idx"
    ON "LedgerTransaction"("userId", "createdAt");

CREATE UNIQUE INDEX "Receipt_userId_requestId_key"
    ON "Receipt"("userId", "requestId");

CREATE INDEX "Receipt_createdAt_idx"
    ON "Receipt"("createdAt");

CREATE INDEX "ChatMessage_createdAt_idx"
    ON "ChatMessage"("createdAt");

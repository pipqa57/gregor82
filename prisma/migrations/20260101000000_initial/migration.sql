CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    "balance" BIGINT NOT NULL DEFAULT 1000000,

    "clientSeed" TEXT NOT NULL,
    "serverSeed" TEXT NOT NULL,

    "nonce" INTEGER NOT NULL DEFAULT 0,

    "faucetAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "GameRound" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "game" TEXT NOT NULL,
    "status" TEXT NOT NULL,

    "serverSeed" TEXT NOT NULL,
    "clientSeed" TEXT NOT NULL,
    "commitment" TEXT NOT NULL,

    "nonce" INTEGER NOT NULL,

    "outcome" INTEGER,

    "data" TEXT NOT NULL DEFAULT '{}',

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME
);

CREATE TABLE "Bet" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "userId" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,

    "amount" BIGINT NOT NULL,
    "payout" BIGINT NOT NULL DEFAULT 0,

    "multiplier" INTEGER NOT NULL DEFAULT 0,
    "autoCashout" INTEGER NOT NULL DEFAULT 0,

    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "details" TEXT NOT NULL DEFAULT '{}',

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" DATETIME,

    CONSTRAINT "Bet_userId_fkey"
        FOREIGN KEY ("userId")
        REFERENCES "User" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT "Bet_roundId_fkey"
        FOREIGN KEY ("roundId")
        REFERENCES "GameRound" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);

CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,

    "userId" TEXT NOT NULL,
    "betId" TEXT,

    "kind" TEXT NOT NULL,

    "delta" BIGINT NOT NULL,
    "balance" BIGINT NOT NULL,

    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_userId_fkey"
        FOREIGN KEY ("userId")
        REFERENCES "User" ("id")
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    CONSTRAINT "Transaction_betId_fkey"
        FOREIGN KEY ("betId")
        REFERENCES "Bet" ("id")
        ON DELETE SET NULL
        ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "User_tokenHash_key"
    ON "User"("tokenHash");

CREATE INDEX "GameRound_game_status_idx"
    ON "GameRound"("game", "status");

CREATE UNIQUE INDEX "Bet_userId_roundId_key"
    ON "Bet"("userId", "roundId");

CREATE INDEX "Bet_userId_status_idx"
    ON "Bet"("userId", "status");

CREATE INDEX "Bet_roundId_status_idx"
    ON "Bet"("roundId", "status");

CREATE UNIQUE INDEX "Transaction_betId_kind_key"
    ON "Transaction"("betId", "kind");

CREATE INDEX "Transaction_userId_createdAt_idx"
    ON "Transaction"("userId", "createdAt");

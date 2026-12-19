ALTER TABLE "User"
ADD COLUMN "avatar" TEXT NOT NULL DEFAULT 'ORBIT';

CREATE INDEX IF NOT EXISTS "Bet_userId_createdAt_idx"
ON "Bet"("userId", "createdAt");

CREATE INDEX IF NOT EXISTS "Bet_userId_game_createdAt_idx"
ON "Bet"("userId", "game", "createdAt");

CREATE INDEX IF NOT EXISTS "Bet_status_userId_idx"
ON "Bet"("status", "userId");

CREATE INDEX IF NOT EXISTS "LedgerTransaction_userId_createdAt_idx"
ON "LedgerTransaction"("userId", "createdAt");

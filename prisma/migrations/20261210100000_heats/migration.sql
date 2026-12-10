-- Format « poules puis finales » (Mario Kart…) : répartition en poules, puis finales par niveau.
-- AlterEnum
ALTER TYPE "RoundFormat" ADD VALUE 'HEATS';

-- CreateTable
CREATE TABLE "HeatEntry" (
    "roundId" INTEGER NOT NULL,
    "phase" INTEGER NOT NULL,
    "group" INTEGER NOT NULL,
    "playerId" INTEGER NOT NULL,
    "value" DOUBLE PRECISION,

    CONSTRAINT "HeatEntry_pkey" PRIMARY KEY ("roundId","phase","playerId")
);

-- AddForeignKey
ALTER TABLE "HeatEntry" ADD CONSTRAINT "HeatEntry_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "Round"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HeatEntry" ADD CONSTRAINT "HeatEntry_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


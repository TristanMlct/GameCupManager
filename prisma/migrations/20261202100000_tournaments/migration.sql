-- CreateEnum
CREATE TYPE "TournamentStatus" AS ENUM ('DRAFT', 'ACTIVE', 'FINISHED');

-- CreateEnum
CREATE TYPE "RoundFormat" AS ENUM ('RANKING', 'BRACKET');

-- AlterEnum
ALTER TYPE "SessionStatus" ADD VALUE 'OPEN';

-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "externalUrl" TEXT;

-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "gitlabUsername" TEXT;

-- AlterTable
ALTER TABLE "Round" ADD COLUMN     "externalUrl" TEXT,
ADD COLUMN     "format" "RoundFormat" NOT NULL DEFAULT 'RANKING',
ADD COLUMN     "pointsTable" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[];

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "tournamentId" INTEGER;

-- AlterTable
ALTER TABLE "SessionPlayer" ADD COLUMN     "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "Tournament" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "TournamentStatus" NOT NULL DEFAULT 'DRAFT',
    "bestSessionsCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tournament_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BracketMatch" (
    "id" SERIAL NOT NULL,
    "roundId" INTEGER NOT NULL,
    "stage" INTEGER NOT NULL,
    "index" INTEGER NOT NULL,
    "playerAId" INTEGER,
    "playerBId" INTEGER,
    "scoreA" DOUBLE PRECISION,
    "scoreB" DOUBLE PRECISION,
    "winnerId" INTEGER,

    CONSTRAINT "BracketMatch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BracketMatch_roundId_stage_index_key" ON "BracketMatch"("roundId", "stage", "index");

-- CreateIndex
CREATE UNIQUE INDEX "Player_gitlabUsername_key" ON "Player"("gitlabUsername");

-- CreateIndex
CREATE INDEX "Session_tournamentId_idx" ON "Session"("tournamentId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BracketMatch" ADD CONSTRAINT "BracketMatch_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "Round"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BracketMatch" ADD CONSTRAINT "BracketMatch_playerAId_fkey" FOREIGN KEY ("playerAId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BracketMatch" ADD CONSTRAINT "BracketMatch_playerBId_fkey" FOREIGN KEY ("playerBId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BracketMatch" ADD CONSTRAINT "BracketMatch_winnerId_fkey" FOREIGN KEY ("winnerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


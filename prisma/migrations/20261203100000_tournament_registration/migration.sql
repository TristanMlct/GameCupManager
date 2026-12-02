-- Les inscriptions se font désormais au tournoi : « Inscriptions ouvertes » devient « À venir ».
-- Renommer la valeur conserve les sessions existantes.
ALTER TYPE "SessionStatus" RENAME VALUE 'OPEN' TO 'UPCOMING';

-- CreateTable
CREATE TABLE "TournamentPlayer" (
    "tournamentId" INTEGER NOT NULL,
    "playerId" INTEGER NOT NULL,
    "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TournamentPlayer_pkey" PRIMARY KEY ("tournamentId","playerId")
);

-- AddForeignKey
ALTER TABLE "TournamentPlayer" ADD CONSTRAINT "TournamentPlayer_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPlayer" ADD CONSTRAINT "TournamentPlayer_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Reprise : un joueur déjà inscrit à une session d'un tournoi est inscrit à ce tournoi.
INSERT INTO "TournamentPlayer" ("tournamentId", "playerId", "registeredAt")
SELECT s."tournamentId", sp."playerId", MIN(sp."registeredAt")
FROM "SessionPlayer" sp
JOIN "Session" s ON s."id" = sp."sessionId"
WHERE s."tournamentId" IS NOT NULL
GROUP BY s."tournamentId", sp."playerId";

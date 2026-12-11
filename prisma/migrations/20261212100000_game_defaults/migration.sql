-- Réglages par défaut des jeux du catalogue, repris à l'ajout d'un jeu dans une session.
-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "defaultCoefficient" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN     "defaultFormat" "RoundFormat" NOT NULL DEFAULT 'RANKING',
ADD COLUMN     "defaultPointsTable" DOUBLE PRECISION[] DEFAULT ARRAY[]::DOUBLE PRECISION[],
ADD COLUMN     "defaultTeamSize" INTEGER NOT NULL DEFAULT 1;


-- Reprise : chaque jeu déjà utilisé prend les réglages de sa dernière utilisation.
UPDATE "Game" AS g
SET "defaultFormat" = r."format",
    "defaultTeamSize" = r."teamSize",
    "defaultCoefficient" = r."coefficient",
    "defaultPointsTable" = r."pointsTable"
FROM (
  SELECT DISTINCT ON ("gameId") "gameId", "format", "teamSize", "coefficient", "pointsTable"
  FROM "Round"
  ORDER BY "gameId", "id" DESC
) AS r
WHERE r."gameId" = g."id";

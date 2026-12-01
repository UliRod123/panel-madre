-- Quién autoriza desde aquí los cambios de orden de compra que piden en
-- Producción (Marisol pide, Meche autoriza). Solo agrega una columna con valor
-- por omisión: la versión anterior sigue funcionando igual.

-- AlterTable
ALTER TABLE "Cuenta" ADD COLUMN     "autorizaCambiosOC" BOOLEAN NOT NULL DEFAULT false;

-- Meche autoriza desde el primer día (el dueño lo cambia en Cuentas).
UPDATE "Cuenta" SET "autorizaCambiosOC" = true WHERE "usuario" = 'meche';

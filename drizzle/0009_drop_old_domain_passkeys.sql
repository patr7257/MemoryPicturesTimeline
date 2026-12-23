-- A passkey works only on the address it was made on. These were made before
-- the move to vacationtimeline.com (the build that switched over started then,
-- UTC), so no device can use them any more.
DELETE FROM "passkey" WHERE "created_at" IS NULL OR "created_at" < '2026-12-23 12:16:20';

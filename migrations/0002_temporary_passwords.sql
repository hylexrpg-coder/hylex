-- Hylex Verse v0.1.5: senha provisória de uso único e troca obrigatória.
-- Execute cada ALTER TABLE uma única vez no Console do banco D1.
ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0,1));
ALTER TABLE users ADD COLUMN temporary_password_used INTEGER NOT NULL DEFAULT 0 CHECK (temporary_password_used IN (0,1));

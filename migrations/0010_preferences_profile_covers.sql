-- v0.2.2: account/character profile artwork and per-user appearance preferences.
-- Safe to apply once after migrations 0001-0009.
ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN cover_url TEXT NOT NULL DEFAULT '';
ALTER TABLE scene_characters ADD COLUMN cover_image_url TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme_key TEXT NOT NULL DEFAULT 'violet' CHECK (theme_key IN ('violet','blue','cyan','red','gold','green')),
  accent_color TEXT NOT NULL DEFAULT '',
  ui_zoom INTEGER NOT NULL DEFAULT 100 CHECK (ui_zoom BETWEEN 50 AND 180),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

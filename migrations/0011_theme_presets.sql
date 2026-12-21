-- v0.2.5: add Crimson Abissal and Dark Grafite theme presets.
-- Apply once after 0010. Existing theme selections, accent and zoom are preserved.
CREATE TABLE user_preferences_new (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme_key TEXT NOT NULL DEFAULT 'crimson' CHECK (theme_key IN ('crimson','dark','violet','blue','cyan','red','gold','green')),
  accent_color TEXT NOT NULL DEFAULT '',
  ui_zoom INTEGER NOT NULL DEFAULT 100 CHECK (ui_zoom BETWEEN 50 AND 180),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO user_preferences_new (user_id,theme_key,accent_color,ui_zoom,updated_at)
SELECT user_id,CASE WHEN theme_key IN ('violet','red') THEN 'crimson' ELSE theme_key END,accent_color,ui_zoom,updated_at FROM user_preferences;
DROP TABLE user_preferences;
ALTER TABLE user_preferences_new RENAME TO user_preferences;

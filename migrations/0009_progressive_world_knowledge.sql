-- v0.2.1: staged world knowledge for private scene profiles.
-- The world gradually learns details about a long-running character.
ALTER TABLE scene_characters
ADD COLUMN world_known_stage INTEGER NOT NULL DEFAULT 0
CHECK (world_known_stage BETWEEN 0 AND 3);

-- Preserve anything already known. Public profiles have already been visible to the world.
UPDATE scene_characters
SET world_known_stage = CASE
  WHEN profile_visibility = 'public' THEN 3
  WHEN COALESCE(world_known_json, '{}') <> '{}' THEN 3
  WHEN julianday('now') - julianday(created_at) >= 90 THEN 3
  WHEN julianday('now') - julianday(created_at) >= 60 THEN 2
  WHEN julianday('now') - julianday(created_at) >= 30 THEN 1
  ELSE 0
END;

UPDATE scene_characters
SET world_known_json = CASE
  WHEN COALESCE(world_known_json, '{}') <> '{}' THEN world_known_json
  WHEN world_known_stage = 1 THEN json_object(
    'name', name,
    'race', race
  )
  WHEN world_known_stage = 2 THEN json_object(
    'name', name,
    'race', race,
    'sub_race', sub_race,
    'approximate_age', approximate_age,
    'appearance', appearance
  )
  WHEN world_known_stage = 3 THEN json_object(
    'name', name,
    'race', race,
    'sub_race', sub_race,
    'approximate_age', approximate_age,
    'appearance', appearance,
    'fame', fame,
    'preferred_fighting_style', preferred_fighting_style,
    'image_url', image_url
  )
  ELSE '{}'
END,
world_known_next_at = CASE
  WHEN profile_visibility = 'public' THEN NULL
  WHEN world_known_stage = 0 THEN datetime(COALESCE(created_at, 'now'), '+30 days')
  WHEN world_known_stage = 1 THEN datetime(COALESCE(created_at, 'now'), '+60 days')
  WHEN world_known_stage = 2 THEN datetime(COALESCE(created_at, 'now'), '+90 days')
  ELSE NULL
END;

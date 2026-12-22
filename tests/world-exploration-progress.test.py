#!/usr/bin/env python3
"""Local SQLite validation for migration 0028 and exploration-progress upserts."""
import pathlib
import sqlite3

ROOT = pathlib.Path(__file__).resolve().parents[1]
conn = sqlite3.connect(':memory:')
conn.execute('PRAGMA foreign_keys = ON')
conn.executescript('''
CREATE TABLE world_maps(id TEXT PRIMARY KEY);
CREATE TABLE world_map_regions(id TEXT PRIMARY KEY);
CREATE TABLE world_discoveries(id TEXT PRIMARY KEY);
CREATE TABLE users(id TEXT PRIMARY KEY);
CREATE TABLE scene_characters(id TEXT PRIMARY KEY);
''')
conn.executescript((ROOT / 'migrations/0028_world_exploration_progress.sql').read_text())

for table, key in [('world_maps', 'map-1'), ('world_map_regions', 'region-1'),
                   ('world_discoveries', 'discovery-1'), ('users', 'user-1'),
                   ('scene_characters', 'character-1')]:
    conn.execute(f'INSERT INTO {table}(id) VALUES(?)', (key,))

upsert = '''
INSERT INTO world_exploration_progress(
 id,map_id,region_id,discovery_id,user_id,character_id,status,attempts_count,
 successes_count,partials_count,failures_count,last_method,last_attribute_key,
 last_attribute_value,last_raw_roll,last_target_chance,last_outcome,discovered_at
) VALUES(?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?,CASE WHEN ?='success' THEN datetime('now') ELSE NULL END)
ON CONFLICT(discovery_id,character_id) DO UPDATE SET
 status=CASE WHEN excluded.status='discovered' THEN 'discovered' ELSE world_exploration_progress.status END,
 attempts_count=world_exploration_progress.attempts_count+1,
 successes_count=world_exploration_progress.successes_count+excluded.successes_count,
 partials_count=world_exploration_progress.partials_count+excluded.partials_count,
 failures_count=world_exploration_progress.failures_count+excluded.failures_count,
 last_method=excluded.last_method,last_attribute_key=excluded.last_attribute_key,
 last_attribute_value=excluded.last_attribute_value,last_raw_roll=excluded.last_raw_roll,
 last_target_chance=excluded.last_target_chance,last_outcome=excluded.last_outcome,
 discovered_at=COALESCE(world_exploration_progress.discovered_at,excluded.discovered_at),
 last_attempt_at=datetime('now'),updated_at=datetime('now')
'''

def record(status, outcome, partials=0, failures=0, successes=0, suffix='a'):
    conn.execute(upsert, [f'progress-{suffix}', 'map-1', 'region-1', 'discovery-1',
        'user-1', 'character-1', status, successes, partials, failures,
        'investigation', 'intelligence', 42, 77, 65, outcome, outcome])

record('attempted', 'partial', partials=1, suffix='partial')
record('discovered', 'success', successes=1, suffix='success')
row = conn.execute('''SELECT status,attempts_count,successes_count,partials_count,
 failures_count,last_outcome FROM world_exploration_progress''').fetchone()
assert row == ('discovered', 2, 1, 1, 0, 'success'), row

# A later failed attempt must not revoke a previous discovery.
record('attempted', 'failed', failures=1, suffix='failed')
row = conn.execute('SELECT status,attempts_count,successes_count,partials_count,failures_count FROM world_exploration_progress').fetchone()
assert row == ('discovered', 3, 1, 1, 1), row

# Unique key guarantees one aggregate row per discovery/character pair.
assert conn.execute('SELECT COUNT(*) FROM world_exploration_progress').fetchone()[0] == 1

# Deleting a discovery cascades its progress row.
conn.execute('DELETE FROM world_discoveries WHERE id=?', ('discovery-1',))
assert conn.execute('SELECT COUNT(*) FROM world_exploration_progress').fetchone()[0] == 0
print('world exploration progress migration, constraints, upsert, aggregation and cascade: OK')

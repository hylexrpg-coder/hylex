import sqlite3
from pathlib import Path

migration = Path(__file__).resolve().parents[1] / 'migrations' / '0027_world_special_regions.sql'
db = sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys=ON')
db.executescript('''
CREATE TABLE users(id TEXT PRIMARY KEY);
CREATE TABLE world_maps(id TEXT PRIMARY KEY);
CREATE TABLE world_map_regions(id TEXT PRIMARY KEY, map_id TEXT NOT NULL REFERENCES world_maps(id) ON DELETE CASCADE);
''')
db.executescript(migration.read_text(encoding='utf-8'))
db.execute("INSERT INTO users(id) VALUES('u1')")
db.execute("INSERT INTO world_maps(id) VALUES('m1')")
db.execute("INSERT INTO world_map_regions(id,map_id) VALUES('r1','m1')")
db.execute('''INSERT INTO world_special_regions
(id,map_id,region_id,name,special_type,effect_scope,intensity,danger_level,polygon_json,rules_json,effects_json,created_by)
VALUES(?,?,?,?,?,?,?,?,?,?,?,?)''', (
    's1', 'm1', 'r1', 'Fenda do Vazio', 'spatial_distortion', 'regional', 85, 7,
    '[{"x":0.1,"y":0.1},{"x":0.2,"y":0.1},{"x":0.2,"y":0.2}]', '{}', '{}', 'u1'
))
assert db.execute("SELECT name,intensity FROM world_special_regions WHERE id='s1'").fetchone() == ('Fenda do Vazio', 85)
try:
    db.execute("INSERT INTO world_special_regions(id,map_id,name,special_type,intensity,danger_level) VALUES('bad','m1','x','invalid',101,0)")
    raise AssertionError('CHECK constraints were not enforced')
except sqlite3.IntegrityError:
    pass
db.execute("DELETE FROM world_maps WHERE id='m1'")
assert db.execute('SELECT count(*) FROM world_special_regions').fetchone()[0] == 0
print('world-special-regions.test.py passed')

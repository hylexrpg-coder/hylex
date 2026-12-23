#!/usr/bin/env python3
"""Regression test for recursive Hylex World map deletion and edit-lock protection."""
import json
import pathlib
import sqlite3

ROOT = pathlib.Path(__file__).resolve().parents[1]
con = sqlite3.connect(":memory:")
con.row_factory = sqlite3.Row
con.execute("PRAGMA foreign_keys=ON")
for migration in sorted((ROOT / "migrations").glob("*.sql")):
    con.executescript(migration.read_text(encoding="utf-8"))

con.execute("INSERT INTO users(id,username,display_name,password_hash,role) VALUES('master-a','ma','Mestre A','x','master')")
con.execute("INSERT INTO users(id,username,display_name,password_hash,role) VALUES('master-b','mb','Mestre B','x','master')")
con.executemany(
    "INSERT INTO world_maps(id,parent_id,name,level,created_by) VALUES(?,?,?,?,?)",
    [
        ("world-a", None, "Mundo A", "world", "master-a"),
        ("continent-a", "world-a", "Continente A", "continent", "master-a"),
        ("kingdom-a", "continent-a", "Reino A", "kingdom", "master-a"),
        ("world-b", None, "Mundo B", "world", "master-a"),
    ],
)
con.execute("INSERT INTO world_map_regions(id,map_id,name) VALUES('region-a','continent-a','Região A')")
con.execute("INSERT INTO world_civilizations(id,map_id,name) VALUES('civ-a','continent-a','Povo A')")
con.execute("INSERT INTO world_civilizations(id,map_id,name) VALUES('civ-b','continent-a','Povo B')")
con.execute(
    "INSERT INTO world_wars(id,map_id,name,aggressor_civilization_id,defender_civilization_id) VALUES('war-a','continent-a','Guerra A','civ-a','civ-b')"
)
con.execute(
    "INSERT INTO world_war_fronts(id,war_id,map_id,region_id,name) VALUES('front-a','war-a','continent-a','region-a','Frente A')"
)
con.execute(
    "INSERT INTO hv_admin_edit_locks(id,target_type,target_id,holder_user_id,lock_token,expires_at) "
    "VALUES('lock-a','world_map','continent-a','master-b','token-a',datetime('now','+5 minutes'))"
)

cte = """WITH RECURSIVE descendants(id) AS (
  SELECT id FROM world_maps WHERE id=?
  UNION
  SELECT child.id FROM world_maps child JOIN descendants parent ON child.parent_id=parent.id
)"""
blocker_guard = """NOT EXISTS (
  SELECT 1 FROM hv_admin_edit_locks blocker
  WHERE blocker.target_type='world_map'
    AND blocker.target_id IN (SELECT id FROM descendants)
    AND blocker.expires_at>datetime('now')
    AND blocker.holder_user_id<>?
)"""
lock_query = cte + """ SELECT l.target_id,u.display_name,m.name AS map_name
  FROM hv_admin_edit_locks l JOIN descendants d ON d.id=l.target_id
  LEFT JOIN users u ON u.id=l.holder_user_id
  LEFT JOIN world_maps m ON m.id=l.target_id
  WHERE l.target_type='world_map' AND l.expires_at>datetime('now') AND l.holder_user_id<>?
  LIMIT 1"""
locked = con.execute(lock_query, ("world-a", "master-a")).fetchone()
assert locked and locked["target_id"] == "continent-a", "a live descendant edit lock must block tree deletion"

# Simulate the guarded D1 batch while another Master's edit lock is active.
con.execute(
    cte + " DELETE FROM hv_admin_edit_locks WHERE target_type='world_map' "
    "AND target_id IN (SELECT id FROM descendants) AND " + blocker_guard,
    ("world-a", "master-a"),
)
blocked_delete = con.execute(
    cte + " DELETE FROM world_maps WHERE id IN (SELECT id FROM descendants) AND " + blocker_guard,
    ("world-a", "master-a"),
)
con.execute(
    "INSERT INTO audit_logs(id,actor_user_id,target_type,target_id,action,details_json) "
    "SELECT 'audit-blocked','master-a','world_map','world-a','world_map_tree_deleted','{}' WHERE changes()>0"
)
assert con.execute("SELECT changes()").fetchone()[0] == 0, "the transaction-level guard must prevent a race from deleting locked maps"
assert con.execute("SELECT COUNT(*) FROM world_maps WHERE id='world-a'").fetchone()[0] == 1
assert con.execute("SELECT COUNT(*) FROM hv_admin_edit_locks WHERE id='lock-a'").fetchone()[0] == 1
assert con.execute("SELECT COUNT(*) FROM audit_logs WHERE action='world_map_tree_deleted'").fetchone()[0] == 0

# Remove the blocking lock, then leave an own active lock and an expired foreign lock.
con.execute("DELETE FROM hv_admin_edit_locks WHERE id='lock-a'")
con.execute(
    "INSERT INTO hv_admin_edit_locks(id,target_type,target_id,holder_user_id,lock_token,expires_at) "
    "VALUES('lock-own','world_map','kingdom-a','master-a','token-own',datetime('now','+5 minutes'))"
)
con.execute(
    "INSERT INTO hv_admin_edit_locks(id,target_type,target_id,holder_user_id,lock_token,expires_at) "
    "VALUES('lock-expired','world_map','world-a','master-b','token-expired',datetime('now','-5 minutes'))"
)

con.execute(
    cte + " DELETE FROM hv_admin_edit_locks WHERE target_type='world_map' "
    "AND target_id IN (SELECT id FROM descendants) AND " + blocker_guard,
    ("world-a", "master-a"),
)
deleted = con.execute(
    cte + " DELETE FROM world_maps WHERE id IN (SELECT id FROM descendants) AND " + blocker_guard,
    ("world-a", "master-a"),
)
deleted_count = con.execute("SELECT changes()").fetchone()[0]
con.execute(
    "INSERT INTO audit_logs(id,actor_user_id,target_type,target_id,action,details_json) "
    "SELECT 'audit-success','master-a','world_map','world-a','world_map_tree_deleted',? WHERE changes()>0",
    (json.dumps({"deletedCount": deleted_count}),),
)
con.commit()
assert deleted_count == 3, "the full map tree must be deleted"
assert con.execute("SELECT COUNT(*) FROM world_maps WHERE id IN ('world-a','continent-a','kingdom-a')").fetchone()[0] == 0
assert con.execute("SELECT COUNT(*) FROM world_maps WHERE id='world-b'").fetchone()[0] == 1
for table in ("world_map_regions", "world_civilizations", "world_wars", "world_war_fronts"):
    assert con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] == 0, f"dependent rows in {table} must cascade"
assert con.execute("SELECT COUNT(*) FROM hv_admin_edit_locks WHERE target_type='world_map' AND target_id IN ('world-a','continent-a','kingdom-a')").fetchone()[0] == 0, "map-tree deletion must clear edit locks for deleted maps"
assert con.execute("SELECT COUNT(*) FROM audit_logs WHERE action='world_map_tree_deleted'").fetchone()[0] == 1, "only successful deletions should be audited"
assert not list(con.execute("PRAGMA foreign_key_check")), "deletion must not leave foreign-key violations"
print("Hylex World map deletion tests passed: live descendant locks block (including atomic race guard); own/expired locks clear; cascades, audit, unrelated worlds and FK integrity verified.")

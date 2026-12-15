import fs from "node:fs"
import os from "node:os"
import path from "node:path"

let sqliteBackend = undefined
const tokenCache = new Map() // dbDir -> { at, value }
const TOKEN_CACHE_TTL_MS = 10_000

async function getSqliteBackend() {
  if (sqliteBackend !== undefined) return sqliteBackend
  try {
    const mod = await import("node:sqlite")
    if (mod?.DatabaseSync) {
      sqliteBackend = { kind: "node", DatabaseSync: mod.DatabaseSync }
      return sqliteBackend
    }
  } catch {}
  try {
    const mod = await import("bun:sqlite")
    if (mod?.Database) {
      sqliteBackend = { kind: "bun", Database: mod.Database }
      return sqliteBackend
    }
  } catch {}
  sqliteBackend = null
  return null
}

export function resolveJoyWorkDbDir(overrides = {}) {
  if (overrides.dbDir) return overrides.dbDir
  if (process.env.JOYWORK_DB_DIR) return process.env.JOYWORK_DB_DIR
  const home = os.homedir()
  if (process.platform === "win32") {
    const appData = process.env.APPDATA || path.join(home, "AppData", "Roaming")
    return path.join(appData, "JoyAgentWork", "app_db")
  }
  if (process.platform === "darwin") {
    return path.join(home, "Library", "Application Support", "JoyAgentWork", "app_db")
  }
  return path.join(home, ".config", "JoyAgentWork", "app_db")
}

export async function readLocalJoyWorkToken(overrides = {}) {
  const dbDir = resolveJoyWorkDbDir(overrides)
  if (!dbDir || !fs.existsSync(dbDir)) return null
  if (!overrides.force) {
    const hit = tokenCache.get(dbDir)
    if (hit && Date.now() - hit.at < TOKEN_CACHE_TTL_MS) return hit.value
  }
  const backend = await getSqliteBackend()
  if (!backend) return null

  let files
  try {
    files = fs.readdirSync(dbDir)
  } catch {
    return null
  }

  for (const fn of files) {
    if (fn.endsWith("-wal") || fn.endsWith("-shm") || fn.endsWith("-journal")) continue
    const fp = path.join(dbDir, fn)
    try {
      if (!fs.statSync(fp).isFile()) continue
    } catch {
      continue
    }

    let db = null
    try {
      db =
        backend.kind === "node"
          ? new backend.DatabaseSync(fp, { readOnly: true, timeout: 500 })
          : new backend.Database(fp, { readonly: true })
      let row = null
      for (const sql of [
        "SELECT value_json AS val FROM app_settings WHERE key='agentrs_pt_key'",
        "SELECT value AS val FROM app_settings WHERE key='agentrs_pt_key'",
      ]) {
        try {
          row = db.prepare(sql).get()
          if (row?.val) break
        } catch {}
      }
      if (row?.val) {
        const parsed = JSON.parse(String(row.val))
        const token = String(parsed?.token || "").trim()
        if (token) {
          const result = { token, dbFile: fp }
          tokenCache.set(dbDir, { at: Date.now(), value: result })
          return result
        }
      }
    } catch {
      // Skip non-SQLite files or DBs without app_settings table
    } finally {
      try {
        db?.close?.()
      } catch {}
    }
  }
  return null
}

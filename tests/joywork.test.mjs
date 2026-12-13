import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { JoyWorkAuthPlugin } from "../index.mjs"
import { readLocalJoyWorkToken } from "../src/local.mjs"

function makeSqliteFixture(tokenValue = "jca_test_token_123456") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "magpie-joywork-test-"))
  const dbPath = path.join(dir, "agent.db")
  const db = new DatabaseSync(dbPath)
  db.exec("CREATE TABLE app_settings (key TEXT PRIMARY KEY, value_json TEXT)")
  db.prepare("INSERT INTO app_settings (key, value_json) VALUES (?, ?)").run(
    "agentrs_pt_key",
    JSON.stringify({ token: tokenValue }),
  )
  db.close()
  return dir
}

test("readLocalJoyWorkToken reads token from local SQLite", async () => {
  const dir = makeSqliteFixture("jca_unit_ok_99")
  try {
    const res = await readLocalJoyWorkToken({ dbDir: dir })
    assert.equal(res?.token, "jca_unit_ok_99")
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test("JoyWorkAuthPlugin sends ptKey + Bearer headers and exposes models", async () => {
  const dir = makeSqliteFixture("jca_live_555")
  const seen = []
  const fakeFetch = async (url, init) => {
    seen.push({ url, headers: init.headers })
    return new Response(JSON.stringify({ id: "ok", choices: [] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })
  }
  try {
    const plugin = await JoyWorkAuthPlugin({}, { fetchImpl: fakeFetch, localOverrides: { dbDir: dir } })
    const models = await plugin.provider.models()
    assert.ok(models["MiniMax-M3"])
    assert.ok(models["jd/deepseek-v4-pro-0813"])
    assert.ok(models["GLM-5.3"])
    assert.ok(models["kimi-k3"])

    const auto = await plugin.auth.methods[0].authorize()
    const authRes = await auto.callback()
    assert.equal(authRes.type, "success")
    assert.equal(authRes.refresh, "local")

    const loaded = await plugin.auth.loader(async () => authRes)
    await loaded.fetch("https://example.invalid/chat/completions", {
      method: "POST",
      body: JSON.stringify({ model: "MiniMax-M3", messages: [] }),
    })

    assert.equal(seen.length, 1)
    assert.match(seen[0].url, /\/chat\/completions$/)
    assert.equal(seen[0].headers.ptKey, "jca_live_555")
    assert.equal(seen[0].headers.Authorization, "Bearer jca_live_555")
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

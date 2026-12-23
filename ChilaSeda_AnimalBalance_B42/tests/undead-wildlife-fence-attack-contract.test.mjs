import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { resolveJdkBin } from "../../ChilaSeda_Fix_Viewpoint_B42/tests/contract-paths.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const localPath = path.join(modRoot, "42/media/lua/server/UndeadWildlife_Aggro.lua");
const upstreamPath = "J:/SteamLibrary/steamapps/workshop/content/108600/3781571720/mods/UndeadWildlife/42/media/lua/server/UndeadWildlife_Aggro.lua";
const local = fs.readFileSync(localPath, "utf8");
const upstream = fs.readFileSync(upstreamPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const luaPath = path.join(modRoot, "42/media/lua/server/UndeadWildlife_Aggro.lua");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const jdkBin = resolveJdkBin(modRoot);

test("hostile animal damage requires unobstructed line of sight in both attack branches", () => {
  const upstreamHash = crypto.createHash("sha256").update(upstream).digest("hex").toUpperCase();
  assert.equal(upstreamHash, "4690F04EF90920497F2F66E7E20BD78502FD0ABBFB356C6CDC24B2A5A573785D");
  assert.match(modInfo, /loadModAfter=[^\r\n]*UndeadWildlife/);
  assert.match(modInfo, /^modversion=2\.3\.18$/m);

  const helperMatch = local.match(/local function hasClearAnimalAttackPath\(animal, player\)[\s\S]*?\nend/);
  assert.ok(helperMatch, "the fence guard helper must exist");
  assert.match(helperMatch[0], /animal:CanSee\(player\)/);
  assert.match(helperMatch[0], /player:CanSee\(animal\)/);
  assert.match(helperMatch[0], /los-check-error/);
  const attack = local.match(/local function processCommittedAttack\(animal, state, now, knockdownChance\)[\s\S]*?\nend/);
  assert.ok(attack, "the upstream committed attack handler must remain intact");
  assert.match(attack[0], /not state\.evaded and pathClear/);
  assert.match(attack[0], /distance <= state\.reach and pathClear/);
  assert.match(attack[0], /fenceAttackTrace\(animal, pathReason, "server"\)/);
  assert.match(attack[0], /fenceAttackTrace\(animal, pathReason, "client"\)/);
  assert.match(local, /fenceAttackTraceCount >= 12/);
  assert.match(local, /ChilaSedaAnimalBalanceFenceAttackTraceEnabled/);

  const fixture = String.raw`
local function hasClearAnimalAttackPath(animal, player)
` + helperMatch[0].slice(helperMatch[0].indexOf("\n") + 1, -4) + String.raw`
end
local clearAnimal = { CanSee = function() return true end }
local clearPlayer = { CanSee = function() return true end }
local blockedAnimal = { CanSee = function() return false end }
local blockedPlayer = { CanSee = function() return false end }
local throwingAnimal = { CanSee = function() error("sight query unavailable") end }
assert(hasClearAnimalAttackPath(clearAnimal, clearPlayer))
local clear, reason = hasClearAnimalAttackPath(blockedAnimal, clearPlayer)
assert(not clear and reason == "line-of-sight-blocked")
clear, reason = hasClearAnimalAttackPath(clearAnimal, blockedPlayer)
assert(not clear and reason == "line-of-sight-blocked")
clear, reason = hasClearAnimalAttackPath(throwingAnimal, clearPlayer)
assert(not clear and reason == "los-check-error")
`;

  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "uw-fence-attack-"));
  try {
    const harness = path.resolve(modRoot, "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    const fixturePath = path.join(tempDir, "fence-attack-contract.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const java = path.join(jdkBin, "java.exe");
    const classpath = `${gameJar};${tempDir}`;
    const executed = execFileSync(java, ["-classpath", classpath, "LuaCompileContract", fixturePath, "--execute"], {
      cwd: path.dirname(gameJar),
      encoding: "utf8",
    });
    assert.match(executed, /passed|success|completed/i);
    const syntax = execFileSync(java, ["-classpath", classpath, "LuaCompileContract", luaPath, "--compile-only"], {
      cwd: path.dirname(gameJar),
      encoding: "utf8",
    });
    assert.match(syntax, /compiled|success|passed/i);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

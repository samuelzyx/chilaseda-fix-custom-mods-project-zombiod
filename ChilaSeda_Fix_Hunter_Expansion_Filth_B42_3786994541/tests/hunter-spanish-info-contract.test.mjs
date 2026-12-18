import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR ?? path.join(gameRoot, "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_HunterExpansionSpanishUI.lua");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const lua = fs.readFileSync(luaPath, "utf8");

test("Hunter Expansion information tabs are translated and preserve rich text spacing", () => {
  assert.match(modInfo, /^require=HunterExpansion$/m);
  assert.match(modInfo, /^loadModAfter=HunterExpansion$/m);
  assert.match(modInfo, /^modversion=1\.1\.3$/m);
  assert.match(lua, /local traceLimit = 4/);
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);

  const fixture = String.raw`
local function event()
  local callbacks = {}
  return {
    callbacks = callbacks,
    Add = function(fn) callbacks[#callbacks + 1] = fn end,
  }
end
Events = {
  OnGameBoot = event(),
  OnFillWorldObjectContextMenu = event(),
}
HEModInfo = { PAGES = { { name = "HOW TO HUNT", build = function() return "" end } } }
contractMessages = {}
function print(message) contractMessages[#contractMessages + 1] = message end
` + lua + String.raw`
Events.OnGameBoot.callbacks[1]()
assert(#HEModInfo.PAGES == 4)
local expected = { "COMO CAZAR", "COMEDEROS", "FAUNA", "DIARIO" }
for i, title in ipairs(expected) do
  assert(HEModInfo.PAGES[i].name == title, "translated tab title " .. i)
  local text = HEModInfo.PAGES[i].build()
  assert(text:find("<SPACE>", 1, true), "explicit rich-text spacing in " .. title)
  assert(not text:find("HOW TO HUNT", 1, true))
  assert(not text:find("THE JOURNAL", 1, true))
end
local hunt = HEModInfo.PAGES[1].build()
assert(hunt:find("04:00", 1, true) and hunt:find("18:00", 1, true))
assert(hunt:find("14 baldosas", 1, true) and hunt:find("19 baldosas", 1, true))
local feeders = HEModInfo.PAGES[2].build()
assert(feeders:find("70 baldosas", 1, true) and feeders:find("60%", 1, true))
local fauna = HEModInfo.PAGES[3].build()
assert(fauna:find("HE_Info_Boar.png", 1, true) and fauna:find("HE_Info_Tracks.png", 1, true))
local journal = HEModInfo.PAGES[4].build()
assert(journal:find("cinco cintas VHS", 1, true) and journal:find("tecla H", 1, true))
assert(HEModInfo._ChilaSedaSpanishUI == "1.1.3")
assert(#contractMessages == 2)
assert(contractMessages[1]:find("loaded v1.1.3", 1, true))
assert(contractMessages[2]:find("mod info pages translated v1.1.3", 1, true))
CONTRACT_RESULT = true
`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hunter-spanish-info-"));
  try {
    const fixturePath = path.join(tempDir, "HunterSpanishInfoFixture.lua");
    fs.writeFileSync(fixturePath, fixture, "utf8");
    execFileSync(
      path.join(jdkBin, "javac.exe"),
      ["-classpath", gameJar, "-d", tempDir, path.join(modRoot, "tests/HunterSpanishInfoContract.java")],
      { cwd: gameRoot, encoding: "utf8" },
    );
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "HunterSpanishInfoContract", fixturePath],
      { cwd: gameRoot, encoding: "utf8" },
    );
    assert.match(output, /Hunter Expansion Spanish info contract passed/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

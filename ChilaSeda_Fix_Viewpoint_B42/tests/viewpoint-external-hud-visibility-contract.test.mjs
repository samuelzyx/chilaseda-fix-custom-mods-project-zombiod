import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzzzzzzzzzzzzz_ChilaSeda_ViewpointExternalHudVisibility.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");

test("MiniCompass and thermal HUD retain their own visibility while following vanilla HUD state", () => {
  const fixturePath = path.join(os.tmpdir(), `viewpoint-external-hud-${process.pid}.lua`);
  const fixture = `
local tick
local function panel(initialVisible)
  return {
    visible = initialVisible,
    setVisible = function(self, value) self.visible = value end,
    getIsVisible = function(self) return self.visible end,
  }
end
MC = { Runtime = { panel = panel(true) } }
ThermalHUD = { overlay = panel(true) }
ISUIHandler = { allUIVisible = true }
Events = { OnTick = { Add = function(callback) tick = callback end } }
${lua}
assert(type(tick) == "function", "the integration must bind to OnTick")
tick()
assert(MC.Runtime.panel.visible and ThermalHUD.overlay.visible, "both widgets stay visible with HUD")
ISUIHandler.allUIVisible = false
tick()
assert(not MC.Runtime.panel.visible and not ThermalHUD.overlay.visible, "hiding the HUD hides both widgets")
MC.Runtime.panel:setVisible(true)
ThermalHUD.overlay:setVisible(true)
assert(not MC.Runtime.panel.visible and not ThermalHUD.overlay.visible, "widget refresh cannot bypass hidden HUD")
ISUIHandler.allUIVisible = true
tick()
assert(MC.Runtime.panel.visible and ThermalHUD.overlay.visible, "showing the HUD restores each widget preference")
ThermalHUD.overlay:setVisible(false)
ISUIHandler.allUIVisible = false
tick()
ISUIHandler.allUIVisible = true
tick()
assert(MC.Runtime.panel.visible and not ThermalHUD.overlay.visible, "a widget's own hidden preference is preserved")
ISUIHandler.allUIVisible = nil
ThermalHUD.overlay:setVisible(true)
tick()
assert(ThermalHUD.overlay.visible, "missing vanilla HUD state falls back to visible")
`;
  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? path.join(process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid", "projectzomboid.jar");
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const jdkBin = resolveJdkBin(modRoot);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-external-hud-"));
  try {
    const harness = path.join(modRoot, "tests/TraitHaloSemanticsKahluaContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harness]);
    fs.writeFileSync(fixturePath, fixture, "utf8");
    const result = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "TraitHaloSemanticsKahluaContract", fixturePath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(result, /Trait Halo Kahlua contract passed/);
  } finally {
    if (fs.existsSync(fixturePath)) fs.rmSync(fixturePath);
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
test("the local Viewpoint patch loads after both third-party HUD mods", () => {
  assert.match(modInfo, /^modversion=2\.0\.\d+$/m);
  const loadAfter = modInfo.match(/^loadModAfter=(.+)$/m)?.[1] ?? "";
  assert.match(loadAfter, /(?:^|,)MiniCompass(?:,|$)/);
  assert.match(loadAfter, /(?:^|,)TSW_ThermalHUD(?:,|$)/);
  assert.match(lua, /ISUIHandler\.allUIVisible/);
  assert.match(lua, /MC\.Runtime\.panel/);
  assert.match(lua, /ThermalHUD\.overlay/);
  assert.match(lua, /MAX_TRACE_LINES = 16/);
  assert.match(lua, /ChilaSedaViewpointExternalHudVisibilityTraceEnabled/);
});

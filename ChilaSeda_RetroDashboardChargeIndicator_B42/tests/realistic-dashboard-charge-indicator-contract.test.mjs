import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_RetroDashboardChargeIndicator.lua");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const realDashRoot = process.env.PZ_REALISTIC_DASHBOARD_MOD
  ?? "J:/SteamLibrary/steamapps/workshop/content/108600/3635591071/mods/RealisticDashboardAndGauges";
const realDashScript = fs.readFileSync(path.join(realDashRoot,
  "42/media/lua/client/Vehicles/ISUI/Z_PatchVehicleDashboard.lua"), "utf8");
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? path.join(process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid", "projectzomboid.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");

test("battery percentage follows RealisticDash battery layout and preserves charge fallbacks", () => {
  assert.match(modInfo, /^require=RealisticDash$/m);
  assert.match(modInfo, /^loadModAfter=RealisticDash$/m);
  assert.match(modInfo, /^modversion=1\.1\.0$/m);
  assert.match(realDashScript, /self\.warnBatteryTex = self\.warnBatteryTex or/);
  assert.match(realDashScript, /self\.warnBatteryTex:setX\(bx \+ WBX\)/);
  assert.match(realDashScript, /self\.warnBatteryTex:setY\(by \+ WBY\)/);
  const fixture = String.raw`
require = function(name) assert(name == "YourDash/DashboardCore", "loads RealisticDash core") end
local traceEvents = {}
print = function(message)
    local prefix = "[ChilaSeda_VehicleBatteryChargeIndicator] event="
    if type(message) == "string" and string.sub(message, 1, #prefix) == prefix then
        traceEvents[#traceEvents + 1] = message
    end
end
assert(type(math.floor) == "function", "Kahlua exposes math.floor")
local baseRenderCalls = 0
ISVehicleDashboard = { render = function() baseRenderCalls = baseRenderCalls + 1 end }
local drawn, stage = {}, "init"
ISVehicleDashboard.drawText = function(self, label, x, y, r, g, b, a, font)
    stage = "drawText"
    drawn[#drawn + 1] = { label=label, x=x, y=y, r=r, g=g, b=b, a=a, font=font }
end
UIFont = { Small = "small" }
local textManager = { MeasureStringX=function(_, font, label) return #label * 5 end }
getTextManager = function() return textManager end
local charge = 0.37
local vehicle = {
    getPartById = function() return { getInventoryItem = function() return { getCurrentUsesFloat = function() return charge end } end } end,
    getBatteryCharge = function() return 0.81 end,
}
local icon = { getX=function() stage="getX"; return 100 end, getY=function() stage="getY"; return 40 end, getWidth=function() stage="getWidth"; return 20 end }
local dashboard = { vehicle=vehicle, warnBatteryTex=icon }
setmetatable(dashboard, { __index=ISVehicleDashboard })
${fs.readFileSync(luaPath, "utf8")}
local ok, err = pcall(ISVehicleDashboard.render, dashboard)
assert(ok, tostring(err) .. " stage=" .. stage)
assert(#drawn == 5 and drawn[5].label == "37%", "renders the battery charge percentage with outline")
assert(baseRenderCalls == 1, "calls native dashboard render before overlay")
assert(drawn[5].x == 102.5 and drawn[5].y == 23, "centers text above the live battery indicator position")
assert(drawn[5].r == 1 and drawn[5].g == 0.72, "uses yellow for medium charge")
charge = 0.10
ISVehicleDashboard.render(dashboard)
assert(baseRenderCalls == 2, "calls native dashboard render for low charge")
assert(drawn[#drawn].label == "10%" and drawn[#drawn].r == 1 and drawn[#drawn].g == 0.20,
    "uses red for low charge")
charge = nil
vehicle.getPartById = function() return nil end
vehicle.getBatteryCharge = function() return 0.81 end
ok, err = pcall(ISVehicleDashboard.render, dashboard)
assert(ok, tostring(err) .. " stage=" .. stage)
assert(drawn[#drawn].label == "81%" and drawn[#drawn].g == 1, "falls back to vehicle charge and uses green")
assert(baseRenderCalls == 3, "calls native dashboard render when using charge fallback")
assert(string.find(traceEvents[3], "source=vehicle-fallback", 1, true), "trace identifies vehicle fallback")
local before = #drawn
dashboard.warnBatteryTex = nil
ISVehicleDashboard.render(dashboard)
assert(#drawn == before, "missing battery indicator safely skips overlay")
assert(baseRenderCalls == 4, "calls native dashboard render when overlay is unavailable")
assert(#traceEvents == 4, "reports draw and skip results")
ChilaSedaVehicleBatteryChargeTraceEnabled = false
ISVehicleDashboard.render(dashboard)
assert(baseRenderCalls == 5 and #traceEvents == 4, "trace option disables diagnostics without skipping native render")
ChilaSedaVehicleBatteryChargeTraceEnabled = true
ISVehicleDashboard.render(dashboard)
assert(baseRenderCalls == 6 and #traceEvents == 5, "trace option can be re-enabled")
for i = 1, 10 do ISVehicleDashboard.render(dashboard) end
assert(baseRenderCalls == 16 and #traceEvents == 8, "trace output is bounded while native render continues")
`;
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vehicle-battery-charge-indicator-"));
  try {
    const contractPath = path.join(tempDir, "battery-charge-indicator.lua");
    fs.writeFileSync(contractPath, fixture, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir,
    path.join(modRoot, "../ChilaSeda_Fix_Viewpoint_B42/tests/TraitHaloSemanticsKahluaContract.java")]);
    const output = execFileSync(path.join(jdkBin, "java.exe"), ["-classpath", `${gameJar};${tempDir}`,
      "TraitHaloSemanticsKahluaContract", contractPath], { cwd: path.dirname(gameJar), encoding: "utf8" });
    assert.match(output, /Trait Halo Kahlua contract passed/);
  } finally {
    const tempRoot = `${path.resolve(os.tmpdir())}${path.sep}`;
    assert.ok(path.resolve(tempDir).startsWith(tempRoot));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

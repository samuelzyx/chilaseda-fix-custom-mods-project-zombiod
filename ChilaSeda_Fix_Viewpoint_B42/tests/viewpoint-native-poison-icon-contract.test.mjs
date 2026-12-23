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
  "42/media/lua/client/zzzzzzzzzzzzzzzz_ChilaSeda_ViewpointNativePoisonIcon.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const javaJar = "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
const vanillaInventoryPath =
  "J:/SteamLibrary/steamapps/common/ProjectZomboid/media/lua/client/ISUI/ISInventoryPane.lua";

function compileAndRun(fixture) {
  assert.ok(fs.existsSync(javaJar), `Project Zomboid archive not found: ${javaJar}`);
  const jdkBin = resolveJdkBin(modRoot);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-poison-icon-"));
  try {
    const fixtureFile = path.join(tempDir, "viewpoint-poison-icon-contract.lua");
    fs.writeFileSync(fixtureFile, fixture, "utf8");
    const harness = path.resolve(
      modRoot,
      "../ChilaSeda_AccessibleActions_B42/tests/LuaCompileContract.java",
    );
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", javaJar, "-d", tempDir, harness]);
    return execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${javaJar};${tempDir}`, "LuaCompileContract", fixtureFile, "--execute"],
      { cwd: path.dirname(javaJar), encoding: "utf8" },
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

test("the patch follows Vanilla's poison icon resource and visibility conditions", () => {
  assert.ok(fs.existsSync(vanillaInventoryPath), "installed vanilla inventory source is missing");
  const vanilla = fs.readFileSync(vanillaInventoryPath, "utf8");
  assert.match(vanilla, /getTexture\("media\/ui\/SkullPoison\.png"\)/);
  assert.match(vanilla, /player:isKnownPoison\(item\)/);
  assert.match(lua, /getTexture\("media\/ui\/SkullPoison\.png"\)/);
  assert.match(lua, /player:isKnownPoison\(item\)/);
  assert.match(lua, /function G\.tiles|grid\.tiles = function/);
  assert.match(lua, /list\.rows = function/);
  assert.match(lua, /for _, item in ipairs\(items\)/);
  assert.match(lua, /kind == "tainted-water" then r, g, b = 0\.72, 0\.36, 1\.0/);
});

test("known poison stays green while contaminated food and water use purple", () => {
  const fixture = `
    require = function() end
    local poisonIcon = { getWidth = function() return 16 end }
    getTexture = function(path)
      assert(path == "media/ui/SkullPoison.png")
      return poisonIcon
    end
    local draws = {}
    ViewpointInvStyle = { icon = function(_, texture, x, y, size, alpha, r, g, b)
      table.insert(draws, { texture = texture, x = x, y = y, size = size, alpha = alpha, r = r, g = g, b = b })
    end }
    ViewpointInvGrid = { tiles = function() return "grid-result" end }
    ViewpointInvList = { rows = function() return "list-result" end }
    local taintedText = false
    getSandboxOptions = function()
      return { getOptionByName = function()
        return { getValue = function() return taintedText end }
      end }
    end
    instanceof = function(item, class) return class == "Food" and item.kind == "Food" end
    Fluid = { Bleach = "Bleach", TaintedWater = "TaintedWater" }
    local player = { isKnownPoison = function(_, item) return item.knownPoison == true end }
    local ui = { javaObject = {} }
    ${lua}
    local poison = { knownPoison = true }
    local safe = { knownPoison = false }
    local grid = { tile = 48, m = { gap = 4 }, cols = 2, x0 = 10, bodyTop = 0 }
    local stacks = {
      { item = safe, items = { safe, poison }, count = 2 },
      { item = safe, items = { safe }, count = 1 },
    }
    assert(ViewpointInvGrid.tiles(grid, ui, {}, stacks, 0, 100, { player = player }) == "grid-result")
    assert(#draws == 1, "collapsed grid stack must show one skull if any item in it is known poison")
    assert(draws[1].texture == poisonIcon)
    assert(draws[1].r == 1 and draws[1].g == 1 and draws[1].b == 1,
      "known poison must retain Vanilla's green skull without tint")
    table.wipe(draws)
    local parent = { item = safe, items = { safe, poison }, count = 2 }
    local child = { item = poison, items = { poison }, count = 1, group = parent }
    local listGrid = { m = { gap = 3, pad = 4 }, lm = { row = 34, tileX = 20, tileIn = 2, tile = 28 }, bodyTop = 0 }
    assert(ViewpointInvList.rows(listGrid, ui, {}, { child }, 0, 100, { player = player }) == "list-result")
    assert(#draws == 2, "expanded list group and poisonous child must both show the skull")
    table.wipe(draws)
    taintedText = true
    local taintedFood = { kind = "Food", isTainted = function() return true end }
    assert(ViewpointInvGrid.tiles(grid, ui, {}, { { item = taintedFood, items = { taintedFood }, count = 1 } }, 0, 100, { player = player }) == "grid-result")
    assert(#draws == 1, "tainted food must follow EnableTaintedWaterText")
    assert(draws[1].r == 0.72 and draws[1].g == 0.36 and draws[1].b == 1.0,
      "tainted food skull must be purple")
    table.wipe(draws)
    taintedText = false
    ViewpointInvGrid.tiles(grid, ui, {}, { { item = taintedFood, items = { taintedFood }, count = 1 } }, 0, 100, { player = player })
    assert(#draws == 0, "tainted food skull must remain hidden when the vanilla option is off")
    local taintedWater = {
      getFluidContainer = function()
        return {
          isEmpty = function() return false end,
          contains = function(_, fluid) return fluid == Fluid.TaintedWater end,
          getPoisonRatio = function() return 0.25 end,
        }
      end,
    }
    taintedText = true
    ViewpointInvGrid.tiles(grid, ui, {}, { { item = taintedWater, items = { taintedWater }, count = 1 } }, 0, 100, { player = player })
    assert(#draws == 1, "contaminated water must show the skull when Vanilla's text option is on")
    assert(draws[1].r == 0.72 and draws[1].g == 0.36 and draws[1].b == 1.0,
      "contaminated water skull must be purple")
    table.wipe(draws)
    local waterStack = { item = taintedWater, items = { taintedWater }, count = 1 }
    local listGrid = { m = { gap = 3, pad = 4 }, lm = { row = 34, tileX = 20, tileIn = 2, tile = 28 }, bodyTop = 0 }
    ViewpointInvList.rows(listGrid, ui, {}, { waterStack }, 0, 100, { player = player })
    assert(#draws == 1 and draws[1].r == 0.72 and draws[1].g == 0.36 and draws[1].b == 1.0,
      "list rows must draw contaminated water purple too")
    table.wipe(draws)
    taintedText = false
    ViewpointInvGrid.tiles(grid, ui, {}, { { item = taintedWater, items = { taintedWater }, count = 1 } }, 0, 100, { player = player })
    assert(#draws == 0, "contaminated water skull must follow Vanilla's setting")
    local bleach = {
      getFluidContainer = function()
        return {
          isEmpty = function() return false end,
          contains = function(_, fluid) return fluid == Fluid.Bleach end,
          getPoisonRatio = function() return 1 end,
        }
      end,
    }
    ViewpointInvGrid.tiles(grid, ui, {}, { { item = bleach, items = { bleach }, count = 1 } }, 0, 100, { player = player })
    assert(#draws == 1, "bleach must keep the poison skull")
    assert(draws[1].r == 1 and draws[1].g == 1 and draws[1].b == 1,
      "bleach poison skull must stay green")
  `;
  compileAndRun(fixture);
});

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(modRoot, "42/media/lua/client/ChilaSeda_LTPReduceAllFat_B42.lua");
const recipePath = path.join(modRoot, "42/media/scripts/recipes/ChilaSeda_LTPFatRendering.txt");
const esRecipesPath = path.join(modRoot, "42/media/lua/shared/Translate/ES/Recipes.json");
const enRecipesPath = path.join(modRoot, "42/media/lua/shared/Translate/EN/Recipes.json");
const esItemNamesPath = path.join(modRoot, "42/media/lua/shared/Translate/ES/ItemName.json");
const esMxItemNamesPath = path.join(modRoot, "42/media/lua/shared/Translate/ES_MX/ItemName.json");
const modInfoPath = path.join(modRoot, "42/mod.info");
const localRecipesPath = path.join(modRoot, "42/media/scripts/recipes/ChilaSeda_LTPFatRendering.txt");
// Enable the bounded runtime trace in the test copy so this contract can
// verify recipe outcomes without changing the release default.
const luaSource = fs.readFileSync(luaPath, "utf8").replace(
  "local TRACE_LTP_FAT_DIAGNOSTICS = false",
  "local TRACE_LTP_FAT_DIAGNOSTICS = true",
);
const recipeSource = fs.readFileSync(recipePath, "utf8");
const localRecipeSource = fs.readFileSync(localRecipesPath, "utf8");

function recipeBlock(name) {
  const start = recipeSource.indexOf(`craftRecipe ${name}`);
  assert.notEqual(start, -1, `missing recipe: ${name}`);
  const next = recipeSource.indexOf("craftRecipe ", start + 12);
  return recipeSource.slice(start, next < 0 ? recipeSource.length : next);
}

function parseUniqueJson(filePath) {
  const text = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(text);
  const keys = [...text.matchAll(/"([^"\\]+)"\s*:/g)].map((match) => match[1]);
  assert.equal(keys.length, Object.keys(parsed).length, `${filePath} key count differs from parsed object`);
  assert.equal(new Set(keys).size, keys.length, `${filePath} contains duplicate keys`);
  return parsed;
}

test("LTP fat routes use the exact rabbit and pork inputs and preserve native pork/beef recipes", () => {
  assert.match(luaSource, /\["Base\.DeadRabbit"\]\s*=\s*"ChilaSedaReduceDeadRabbitFat"/);
  assert.match(luaSource, /\["Base\.PorkChop"\]\s*=\s*"ChilaSedaReducePorkChopLard"/);
  assert.match(luaSource, /\["Base\.Pork"\]\s*=\s*"ReduceMeatLard"/);
  assert.match(luaSource, /\["Base\.Beef"\]\s*=\s*"ReduceTallow"/);
  assert.match(luaSource, /\["Base\.Steak"\]\s*=\s*"ChilaSedaReduceSteakTallow"/);
  assert.match(luaSource, /\["Base\.Rabbitmeat"\]\s*=\s*"ReduceFat"/);

  const rabbit = recipeBlock("ChilaSedaReduceDeadRabbitFat");
  assert.match(rabbit, /OnCreate\s*=\s*RecipeCodeOnCreate\.ChilaSedaReduceDeadRabbitFat/);
  assert.match(rabbit, /item 1 \[Base\.DeadRabbit\] flags\[ItemCount\]/);
  assert.match(rabbit, /item 1 Base\.Fat,/);

  const pork = recipeBlock("ChilaSedaReducePorkChopLard");
  assert.match(pork, /OnCreate\s*=\s*RecipeCodeOnCreate\.ChilaSedaReducePorkChopLard/);
  assert.match(pork, /item 1 \[Base\.PorkChop\] flags\[ItemCount\]/);
  assert.match(pork, /item 1 Base\.Lard,/);

  const steak = localRecipeSource.slice(localRecipeSource.indexOf("craftRecipe ChilaSedaReduceSteakTallow"));
  assert.match(steak, /timedAction = MixingBowl/);
  assert.match(steak, /Time = 30/);
  assert.match(steak, /xpAward = Cooking:5;Butchering:5/);
  assert.match(steak, /item 1 \[Base\.Steak\] flags\[ItemCount\]/);
  assert.match(steak, /OnCreate\s*=\s*RecipeCodeOnCreate\.ChilaSedaReduceSteakTallow/);
  assert.match(steak, /item 1 Base\.Tallow,/);
  assert.match(steak, /item 1 LTPE\.MeatScraps,/);
  assert.doesNotMatch(steak, /Skittles\.Tallow/);
  assert.match(steak, /base:dullknife;base:sharpknife;base:meatcleaver/);
  assert.match(steak, /Base\.PanForged;Base\.Pan;Base\.Saucepan;Base\.SaucepanCopper;Base\.Pot;Base\.PotForged/);

  assert.match(luaSource, /fallback=recipe-data-unavailable/);
  assert.match(luaSource, /fallback=source-not-found/);
  assert.match(luaSource, /fallback=output-write-failed/);
  assert.match(luaSource, /stage=install result=ready/);
  assert.match(fs.readFileSync(modInfoPath, "utf8"), /versionMin=42\.20[\s\S]*?modversion=1\.0\.71[\s\S]*?loadModAfter=.*LongTermPreservationExtended/);
});

test("recipe translations parse and contain unique names in English and Spanish", () => {
  const es = parseUniqueJson(esRecipesPath);
  const en = parseUniqueJson(enRecipesPath);
  assert.equal(es.ChilaSedaReduceDeadRabbitFat, "Reducir conejo entero a grasa");
  assert.equal(es.ChilaSedaReducePorkChopLard, "Fundir chuleta de cerdo para obtener manteca");
  assert.equal(es.ChilaSedaReduceSteakTallow, "Reducir bistec de res para obtener sebo");
  assert.equal(en.ChilaSedaReduceDeadRabbitFat, "Render whole rabbit into fat");
  assert.equal(en.ChilaSedaReducePorkChopLard, "Render pork chop into lard");
  assert.equal(en.ChilaSedaReduceSteakTallow, "Render beef steak into tallow");
});

test("LTP raw animal fat item name is localized in Spanish catalogs with unique keys", () => {
  const es = parseUniqueJson(esItemNamesPath);
  const esMx = parseUniqueJson(esMxItemNamesPath);
  assert.equal(es["LTPE.RawAnimalFat"], "Grasa animal cruda");
  assert.equal(esMx["LTPE.RawAnimalFat"], "Grasa animal cruda");
  assert.equal(es["LTPE.MeatScraps"], "Recortes de carne");
  assert.equal(esMx["LTPE.MeatScraps"], "Recortes de carne");
});

test("Kahlua renders beef, beef steak, and pork chop options while retaining craft requirements", () => {
  const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
  const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
    ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";
  assert.ok(fs.existsSync(gameJar), `Project Zomboid Java archive not found: ${gameJar}`);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "ltp-fat-rendering-"));
  try {
    const harnessSource = path.join(modRoot, "tests/LuaCompileContract.java");
    execFileSync(path.join(jdkBin, "javac.exe"), ["-classpath", gameJar, "-d", tempDir, harnessSource]);

    const prelude = `local traces = {}
local menuCallbacks = {}
local queuedBatches = {}
local currentPlayer = nil
local playerInventory = nil
local visibleContainers = nil
local menuRecipes = {}
print = function(message) traces[#traces + 1] = message end
require = function(_) end
ChilaSedaAccessibleActions = { isModActive = function(id) return id == "LongTermPreservationExtended" end }
RecipeCodeOnCreate = {
    ReduceTallow = function() end,
    FillTallow = function() end,
    ExtractTallow = function() end,
}
ISBaseTimedAction = { derive = function(self, name) return {} end, stop = function(self) end }
ISInventoryPaneContextMenu = {
    addNewCraftingDynamicalContextMenu = function() end,
    getContainers = function(_) return visibleContainers end,
}
getSpecificPlayer = function(_) return currentPlayer end
getScriptManager = function()
    return {
        getCraftRecipe = function(self, recipeName) return menuRecipes[recipeName] end,
        FindItem = function() return nil end,
    }
end
local function makeContainerList(items)
    local result = { items = items or {} }
    function result:contains(item)
        for _, value in ipairs(self.items) do if value == item then return true end end
        return false
    end
    function result:add(item) self.items[#self.items + 1] = item end
    return result
end
HandcraftLogic = {
    new = function(player)
        local logic = { player = player }
        function logic:findCraftSurface() return nil end
        function logic:setIsoObject(value) self.isoObject = value end
        function logic:setContainers(value) self.containers = value end
        function logic:setRecipeFromContextClick(recipe, item)
            self.recipe, self.item = recipe, item
        end
        function logic:canPerformCurrentRecipe()
            if not self.item or self.item.rotten or not self.containers then return false end
            if not self.containers:contains(playerInventory)
                or not self.containers:contains(self.item.container) then return false end
            local hasKnife, hasPot = false, false
            for _, candidate in ipairs(playerInventory.items) do
                if candidate.fullType == "Base.KitchenKnife" then hasKnife = true end
                if candidate.fullType == "Base.Pot" then hasPot = true end
            end
            return hasKnife and hasPot
        end
        function logic:getPossibleCraftCount(_) return self:canPerformCurrentRecipe() and 1 or 0 end
        return logic
    end,
}
ChilaSedaFoodMenuOrder = { move = function() end }
ChilaSedaAccessibleConsolidation = {
    queueHandcraftBatch = function(player, logic, quantity)
        queuedBatches[#queuedBatches + 1] = { player = player, logic = logic, quantity = quantity }
        return true
    end,
}
Events = { OnFillInventoryObjectContextMenu = { Add = function(callback)
    menuCallbacks[#menuCallbacks + 1] = callback
end } }
instanceof = function(item, className)
    return item and (item.kind == className or (className == "InventoryItem" and item.kind == "Food"))
end
ZombRandFloat = function(minimum, maximum) return (minimum + maximum) / 2 end
`;
    const contract = `local function collection(items)
    return {
        size = function(self) return #items end,
        get = function(self, index) return items[index + 1] end,
    }
end
local function food(fullType, calories, carbs, lipids, proteins, hunger, weight)
    local item = { kind = "Food", fullType = fullType, calories = calories,
        carbs = carbs, lipids = lipids, proteins = proteins, hunger = hunger,
        weight = weight or 0.3, modData = {} }
    function item:getFullType() return self.fullType end
    function item:getContainer() return self.container end
    function item:getDisplayName() return self.fullType end
    function item:isRotten() return self.rotten == true end
    function item:getCalories() return self.calories end
    function item:getCarbohydrates() return self.carbs end
    function item:getLipids() return self.lipids end
    function item:getProteins() return self.proteins end
    function item:getHungChange() return self.hunger end
    function item:getActualWeight() return self.weight end
    function item:getModData() return self.modData end
    function item:setCalories(value) self.calories = value end
    function item:setCarbohydrates(value) self.carbs = value end
    function item:setLipids(value) self.lipids = value end
    function item:setProteins(value) self.proteins = value end
    function item:setHungChange(value) self.hunger = value end
    function item:setCustomWeight(value) self.customWeight = value end
    function item:setActualWeight(value) self.weight = value end
    function item:setWeight(value) self.scriptWeight = value end
    function item:setOffAge(value) self.offAge = value end
    function item:setOffAgeMax(value) self.offAgeMax = value end
    return item
end
local function recipeData(source, output)
    local outputs = output and output.kind and { output } or (output or {})
    return {
        getAllConsumedItems = function(self) return collection(source and { source } or {}) end,
        getAllCreatedItems = function(self) return collection(outputs) end,
    }
end
local function hasTrace(fragment)
    for _, message in ipairs(traces) do
        if string.find(message, fragment, 1, true) then return true end
    end
    return false
end

local rabbit = food("Base.DeadRabbit", 1000, 40, 20, 100, -45)
local rabbitFat = food("Base.Fat", 0, 0, 0, 0, 0)
RecipeCodeOnCreate.ChilaSedaReduceDeadRabbitFat(recipeData(rabbit, rabbitFat), nil)
assert(rabbitFat.offAge == 5 and rabbitFat.offAgeMax == 10)
assert(math.abs(rabbitFat.calories - 75) < 0.0001)
assert(math.abs(rabbitFat.carbs - 3) < 0.0001)
assert(math.abs(rabbitFat.hunger - (-3.375)) < 0.0001)
assert(hasTrace("recipe=ChilaSedaReduceDeadRabbitFat stage=oncreate result=success input=Base.DeadRabbit output=Base.Fat"))

local pork = food("Base.PorkChop", 200, 10, 30, 70, -30)
local lard = food("Base.Lard", 0, 0, 0, 0, 0)
RecipeCodeOnCreate.ChilaSedaReducePorkChopLard(recipeData(pork, lard), nil)
assert(lard.offAge == 180 and lard.offAgeMax == 365)
assert(math.abs(lard.calories - 50) < 0.0001)
assert(math.abs(lard.lipids - 7.5) < 0.0001)
assert(hasTrace("recipe=ChilaSedaReducePorkChopLard stage=oncreate result=success input=Base.PorkChop output=Base.Lard"))

local mutton = food("Base.MuttonChop", 198, 0.08, 9.89, 28, -37, 0.29)
local rawTallow = food("LTPE.RawTallow", 0, 0, 0, 0, 0, 0.3)
local meatScraps = food("LTPE.MeatScraps", 0, 0, 0, 0, 0, 0.1)
RecipeCodeOnCreate.ReduceTallow(recipeData(mutton, { rawTallow, meatScraps }), nil)
assert(math.abs(rawTallow.weight - 0.00989) < 0.00001,
    "native tallow yield follows the source food's lipid mass, not 40-65 percent of its full weight")
assert(math.abs(rawTallow.lipids - 9.89) < 0.00001,
    "rendered tallow receives the source's actual lipid nutrition")
assert(math.abs(rawTallow.calories - 89.01) < 0.00001)
assert(math.abs(meatScraps.weight - (0.29 - 0.00989)) < 0.00001)
assert(math.abs(meatScraps.lipids) < 0.00001)
assert(math.abs(rawTallow.weight + meatScraps.weight - mutton.weight) < 0.00001,
    "native tallow and scraps conserve the source weight")

local steak = food("Base.Steak", 200, 0, 6.24, 22, -30, 0.22)
local steakTallow = food("Base.Tallow", 95, 0, 5.4, 0, -2, 0.3)
local steakScraps = food("LTPE.MeatScraps", 0, 0, 0, 0, 0, 0.1)
RecipeCodeOnCreate.ChilaSedaReduceSteakTallow(recipeData(steak, { steakTallow, steakScraps }), nil)
assert(math.abs(steakTallow.weight - 0.00624) < 0.00001)
assert(math.abs(steakTallow.lipids - 6.24) < 0.00001)
assert(math.abs(steakScraps.weight - (0.22 - 0.00624)) < 0.00001)
assert(steakTallow.modData.ChilaSedaDynamicFatWeight == true,
    "custom-weight tallow is marked so the general weight rebalance preserves its yield")

local filledTallow = food("LTPE.TallowPan", 0, 0, 0, 0, 0, 0.6)
RecipeCodeOnCreate.FillTallow(recipeData(rawTallow, { filledTallow }), nil)
assert(math.abs(filledTallow.modData.ChilaSedaFatYieldWeight - rawTallow.weight) < 0.00001,
    "filling tallow stores its lipid-based yield for the extract step")
local extractedTallow = food("Base.Tallow", 95, 0, 5.4, 0, -2, 0.3)
RecipeCodeOnCreate.ExtractTallow(recipeData(filledTallow, { extractedTallow }), nil)
assert(math.abs(extractedTallow.weight - rawTallow.weight) < 0.00001,
    "extracting tallow restores the source-derived yield weight")
assert(extractedTallow.modData.ChilaSedaDynamicFatWeight == true)

local beforeFallback = #traces
RecipeCodeOnCreate.ChilaSedaReduceDeadRabbitFat(recipeData(nil, rabbitFat), nil)
assert(#traces == beforeFallback + 1)
assert(hasTrace("fallback=source-not-found"))

ZombRandFloat = nil
local fallbackFat = food("Base.Fat", 0, 0, 0, 0, 0)
RecipeCodeOnCreate.ChilaSedaReduceDeadRabbitFat(recipeData(rabbit, fallbackFat), nil)
assert(math.abs(fallbackFat.calories - 75) < 0.0001)
assert(hasTrace("fallback=random-api-unavailable"))

local knife = { fullType = "Base.KitchenKnife" }
local pot = { fullType = "Base.Pot" }
playerInventory = { items = { knife, pot } }
function playerInventory:getItems() return collection(self.items) end
currentPlayer = { getInventory = function() return playerInventory end }
visibleContainers = makeContainerList({})
menuRecipes = {
    ["Base.ReduceTallow"] = { name = "ReduceTallow" },
    ["Base.ChilaSedaReducePorkChopLard"] = { name = "ChilaSedaReducePorkChopLard" },
    ["Base.ChilaSedaReduceSteakTallow"] = { name = "ChilaSedaReduceSteakTallow" },
}
local function menuContext()
    local context = { options = {} }
    function context:addOptionOnTop(name, target, onSelect, recipe, playerNum)
        local option = { name = name, target = target, onSelect = onSelect,
            param1 = recipe, param2 = playerNum }
        self.options[#self.options + 1] = option
        return option
    end
    return context
end
local function menuItem(fullType, calories)
    local item = food(fullType, calories, 0, 0, 0, -1)
    item.container = { items = { item } }
    return item
end
assert(#menuCallbacks == 1, "local fat menu callback registered")
local lowCalorieBeef = menuItem("Base.Beef", 1)
local beefContext = menuContext()
menuCallbacks[1](0, beefContext, { lowCalorieBeef })
assert(#beefContext.options == 1 and beefContext.options[1].notAvailable ~= true,
    "low-calorie beef shows an enabled reduction option when required tools are available")
assert(hasTrace("stage=menu result=ready item=Base.Beef recipe=ReduceTallow calories=1"))
beefContext.options[1].onSelect(beefContext.options[1].target,
    beefContext.options[1].param1, beefContext.options[1].param2)
assert(#queuedBatches == 1 and queuedBatches[1].quantity == 1,
    "beef option queues the native reduction recipe")

local lowCalorieSteak = menuItem("Base.Steak", 3)
local steakContext = menuContext()
menuCallbacks[1](0, steakContext, { lowCalorieSteak })
assert(#steakContext.options == 1 and steakContext.options[1].notAvailable ~= true,
    "butchered beef steak shows an enabled tallow option when required tools are available")
assert(hasTrace("stage=menu result=ready item=Base.Steak recipe=ChilaSedaReduceSteakTallow calories=3"))
steakContext.options[1].onSelect(steakContext.options[1].target,
    steakContext.options[1].param1, steakContext.options[1].param2)
assert(#queuedBatches == 2 and queuedBatches[2].quantity == 1,
    "steak option queues the local tallow recipe")

local lowCaloriePorkChop = menuItem("Base.PorkChop", 2)
local porkChopContext = menuContext()
menuCallbacks[1](0, porkChopContext, { lowCaloriePorkChop })
assert(#porkChopContext.options == 1 and porkChopContext.options[1].notAvailable ~= true,
    "low-calorie pork chop shows an enabled reduction option when required tools are available")
assert(hasTrace("stage=menu result=ready item=Base.PorkChop recipe=ChilaSedaReducePorkChopLard calories=2"))
porkChopContext.options[1].onSelect(porkChopContext.options[1].target,
    porkChopContext.options[1].param1, porkChopContext.options[1].param2)
assert(#queuedBatches == 3 and queuedBatches[3].quantity == 1,
    "pork chop option queues the local lard recipe")

local rottenBeef = menuItem("Base.Beef", 1)
rottenBeef.rotten = true
local rottenContext = menuContext()
menuCallbacks[1](0, rottenContext, { rottenBeef })
assert(#rottenContext.options == 0, "rotten inputs remain excluded")
assert(hasTrace("stage=menu result=skipped item=Base.Beef fallback=rotten-input"))

playerInventory.items = { knife }
local missingPotContext = menuContext()
menuCallbacks[1](0, missingPotContext, { menuItem("Base.Beef", 1) })
assert(#missingPotContext.options == 1 and missingPotContext.options[1].notAvailable == true,
    "requested meat option remains visible but disabled when a required pot is missing")
assert(#queuedBatches == 3, "disabled option does not queue crafting")
local traceCount = 0
for _, line in ipairs(traces) do
    if line:find("[ChilaSeda_LTPFatRendering] ", 1, true) then traceCount = traceCount + 1 end
end
assert(traceCount <= 32, "LTP fat diagnostics remain bounded")
`;
    const contractPath = path.join(tempDir, "ltp-fat-rendering-contract.lua");
    fs.writeFileSync(contractPath, `${prelude}\n${luaSource}\n${contract}`, "utf8");
    execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "LuaCompileContract", contractPath],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

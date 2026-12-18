import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const luaPath = path.join(
  modRoot,
  "42/media/lua/client/zzz_ChilaSeda_ViewpointNativeFogOptions.lua",
);
const lua = fs.readFileSync(luaPath, "utf8");
const bridgePath = path.join(
  modRoot,
  "Source/chilaseda/viewpointhalo/SearchFogBridge.java",
);
const bridge = fs.readFileSync(bridgePath, "utf8");

test("search fog defaults to Viewpoint native fog and keeps depth reconstruction opt-in", () => {
  assert.match(lua, /PACK_LAYER_OPTION_ID = "searchFogDepthLayerV2"/);
  assert.match(lua, /ChilaSedaViewpointShaderPackFogEnabled = false/);
  assert.match(lua, /optionValue\(packLayerOption, false\)/);
  assert.match(lua, /PACK_LAYER_OPTION_ID,[\s\S]*?\), false,/);
  assert.match(lua, /capa circular por pixel[\s\S]*?Puede bajar los FPS/);
  assert.doesNotMatch(lua, /PACK_LAYER_OPTION_ID = "searchFogDepthLayer"\s*$/m);
  assert.match(bridge, /if \(shaderPackFogEnabled\) ShaderPackSearchFog\.queue\(\);/);
  assert.match(bridge, /float darken = style == 0 && !depthLayerDrawing/);
});

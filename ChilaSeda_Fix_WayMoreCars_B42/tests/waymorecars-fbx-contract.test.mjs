import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parseFbx } from "../tools/sanitize-waymorecars-fbx.mjs";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const modRoot = path.resolve(testDir, "..");
const assetDir = path.join(modRoot, "42", "media", "anims_X", "Bob");
const expectedUnsupportedBone = /^(Bip01_Root|Bip01_.*Nub(?:_end)?|Bip01_Prop[12]_end)$/;
const expectedAnimations = [
  "Bob_ClimbCar_Pickup_Left.fbx",
  "Bob_ClimbCar_Pickup_Right.fbx",
];

function findNode(tree, name) {
  return tree.nodes.find((node) => node.name === name);
}

function definitionCount(tree, typeName) {
  const definitions = findNode(tree, "Definitions");
  const objectType = definitions.children.find(
    (node) => node.name === "ObjectType" && node.properties[0]?.value === typeName,
  );
  return objectType.children.find((node) => node.name === "Count")?.properties[0]?.value;
}

for (const filename of expectedAnimations) {
  test(`${filename} removes unsupported helper-bone models and their animation tracks`, () => {
    const bytes = fs.readFileSync(path.join(assetDir, filename));
    const tree = parseFbx(bytes);
    const objects = findNode(tree, "Objects");
    const connections = findNode(tree, "Connections");
    const models = objects.children.filter((node) => node.name === "Model");
    const unsupportedModels = models.filter((node) => expectedUnsupportedBone.test(node.properties[1]?.value ?? ""));
    const unsupportedIds = new Set(unsupportedModels.map((node) => node.properties[0].value));
    const links = connections.children.filter((node) => node.name === "C");
    const remainingUnsupportedTracks = links.filter((node) => (
      node.properties[0]?.value === "OP"
      && unsupportedIds.has(node.properties[2]?.value)
      && /^Lcl (Translation|Rotation|Scaling)$/.test(node.properties[3]?.value ?? "")
    ));
    const connectedCoreBones = new Set(
      links
        .filter((node) => (
          node.properties[0]?.value === "OP"
          && /^Lcl (Translation|Rotation|Scaling)$/.test(node.properties[3]?.value ?? "")
        ))
        .map((node) => node.properties[2].value),
    );
    const modelNames = new Map(models.map((node) => [node.properties[0].value, node.properties[1].value]));
    const definitionTotal = findNode(tree, "Definitions").children.find(
      (node) => node.name === "Count",
    )?.properties[0]?.value;

    assert.equal(tree.version, 7400);
    assert.equal(unsupportedModels.length, 0, "remove helper-bone model nodes from the imported skeleton");
    assert.equal(remainingUnsupportedTracks.length, 0);
    assert.equal(models.length, 37, "retain the supported skeleton and mesh models");
    assert.equal(objects.children.filter((node) => node.name === "AnimationCurveNode").length, 108);
    assert.equal(objects.children.filter((node) => node.name === "AnimationCurve").length, 324);
    assert.equal(definitionTotal, 593);
    assert.equal(definitionCount(tree, "Model"), 37);
    assert.equal(definitionCount(tree, "AnimationCurveNode"), 108);
    assert.equal(definitionCount(tree, "AnimationCurve"), 324);

    for (const bone of ["Bip01", "Bip01_Pelvis", "Bip01_Head", "Bip01_L_Hand", "Bip01_R_Hand"]) {
      const modelId = [...modelNames].find(([, name]) => name === bone)?.[0];
      assert.ok(modelId, `expected model bone ${bone}`);
      assert.ok(connectedCoreBones.has(modelId), `expected animation tracks for ${bone}`);
    }

    const objectIds = new Set(objects.children.map((node) => node.properties[0]?.value).filter(Boolean));
    for (const link of links) {
      assert.ok(objectIds.has(link.properties[1]?.value) || link.properties[1]?.value === "0");
      assert.ok(objectIds.has(link.properties[2]?.value) || link.properties[2]?.value === "0");
    }
  });
}

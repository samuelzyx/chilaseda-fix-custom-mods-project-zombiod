import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { assertInjectedCallbackDelegatesPublicly } from "../../ChilaSeda_Fix_Viewpoint_B42/tests/patch-injected-public-bridge-contract.mjs";

const modRoot = path.resolve(import.meta.dirname, "..");
const gameRoot = process.env.PZ_GAME_ROOT ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid";
const gameJar = path.join(gameRoot, "projectzomboid.jar");
const buddyJar = path.join(gameRoot, "ZombieBuddy.jar");
const jdkBin = path.resolve(modRoot, "../.tools/jdk-25.0.5/bin");
const patchSource = path.join(modRoot, "Source/chilaseda/santahat/SantaHatJillRenderPatch.java");
const bridgeSource = path.join(modRoot, "Source/chilaseda/santahat/SantaHatJillRenderBridge.java");
const modJar = path.join(modRoot, "42/media/java/client/ChilaSedaSantaHatJill-1.2.0.jar");
const gameModelPath = path.join(gameRoot, "media/models_X/Static/Clothes/M_SantaHat.x");
const localModelPath = path.join(modRoot, "42/media/models_X/Static/Clothes/M_SantaHatGreen.x");
const localRedModelPath = path.join(modRoot, "42/media/models_X/Static/Clothes/M_SantaHatRed.x");

test("Santa hat transform is restricted to Jill and the render callback delegates through a public bridge", () => {
  const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
  const patchText = fs.readFileSync(patchSource, "utf8");
  const bridgeText = fs.readFileSync(bridgeSource, "utf8");
  const localModel = fs.readFileSync(localModelPath, "utf8");
  const localRedModel = fs.readFileSync(localRedModelPath, "utf8");
  const vanillaModel = fs.readFileSync(gameModelPath, "utf8");
  const xml = fs.readFileSync(path.join(modRoot, "42/media/clothing/clothingItems/Hat_SantaHAtGreen.xml"), "utf8");
  const redXml = fs.readFileSync(path.join(modRoot, "42/media/clothing/clothingItems/Hat_SantaHAt.xml"), "utf8");
  const guidTable = fs.readFileSync(path.join(modRoot, "42/media/fileGuidTable.xml"), "utf8");

  assert.match(modInfo, /^id=ChilaSeda_Fix_SantaHatGreen_Angle_B42$/m);
  assert.match(modInfo, /^modversion=1\.2\.0$/m);
  assert.match(modInfo, /javaJarFile=media\/java\/client\/ChilaSedaSantaHatJill-1\.2\.0\.jar/);
  assert.match(modInfo, /^javaPkgName=chilaseda\.santahat$/m);
  assert.match(modInfo, /^require=ZombieBuddy$/m);
  assert.match(modInfo, /^loadModAfter=ZombieBuddy$/m);
  assert.ok(fs.existsSync(modJar), `packaged Santa hat patch not found: ${modJar}`);
  assert.match(patchText, /className = "zombie\.core\.skinnedmodel\.model\.ModelInstanceRenderData"/);
  assert.match(patchText, /methodName = "initModel"/);
  assert.match(bridgeText, /Base\.Hat_SantaHatGreen/);
  assert.match(bridgeText, /Base\.Hat_SantaHat"/);
  assert.match(bridgeText, /Base\.RE3_Jill/);
  assert.match(bridgeText, /public static final float ROTATION_DEGREES = 28\.0f/);
  assert.match(bridgeText, /public static final float LOWER_Z = 0\.025f/);
  assert.match(bridgeText, /character instanceof IsoPlayer/);
  assert.match(bridgeText, /item\.getFullType\(\)/);
  assert.match(xml, /<m_AttachBone>Bip01_Head<\/m_AttachBone>/);
  assert.match(redXml, /<m_MaleModel>static\\clothes\\m_santahatred<\/m_MaleModel>/);
  assert.match(redXml, /<m_GUID>498c460c-cef2-4e76-a784-6252bd218e02<\/m_GUID>/);
  assert.match(guidTable, /<path>media\/clothing\/clothingItems\/Hat_SantaHAt\.xml<\/path>\s*<guid>498c460c-cef2-4e76-a784-6252bd218e02<\/guid>/);

  const normalizeTransform = (model) => model.replace(/(FrameTransformMatrix\s*\{\s*)[^\r\n]*(;;)/, "$1<FRAME_TRANSFORM>$2").trimEnd();
  assert.equal(
    normalizeTransform(localModel),
    normalizeTransform(vanillaModel),
    "the global green hat model must retain the vanilla transform; only Jill's render instance is adjusted",
  );
  assert.equal(
    normalizeTransform(localRedModel),
    normalizeTransform(vanillaModel),
    "the global red hat model must retain the vanilla transform",
  );

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "santa-hat-jill-contract-"));
  try {
    const packagedCopy = path.join(tempDir, "ChilaSedaSantaHatJill-1.2.0.jar");
    fs.copyFileSync(modJar, packagedCopy);
    const hash = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
    assert.equal(hash(packagedCopy), hash(modJar), "temporary archive must be byte-identical to the installed package");
    const classPath = `${gameJar};${buddyJar}`;
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", classPath,
      "-d", tempDir,
      patchSource,
      bridgeSource,
    ], { encoding: "utf8", stdio: "pipe" });

    const patchBytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", tempDir,
      "-p", "-c", "chilaseda.santahat.SantaHatJillRenderPatch",
    ], { encoding: "utf8" });
    assertInjectedCallbackDelegatesPublicly(patchBytecode, "adjustJillHatCallback", "adjustJillHat");

    const bridgePublicApi = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", `${tempDir};${gameJar}`,
      "-public", "chilaseda.santahat.SantaHatJillRenderBridge",
    ], { encoding: "utf8" });
    assert.match(bridgePublicApi, /public static void adjustJillHat\(zombie\.core\.skinnedmodel\.model\.ModelInstanceRenderData\);/);

    const contractPath = path.join(tempDir, "SantaHatJillContract.java");
    fs.writeFileSync(contractPath, String.raw`
package contract;
import chilaseda.santahat.SantaHatJillRenderBridge;
import org.joml.Matrix4f;
public final class SantaHatJillContract {
  public static void main(String[] args) {
    check("Base.Hat_SantaHatGreen", true, true, true);
    check("Base.Hat_SantaHat", true, true, true);
    check("Base.Hat_BaseballCap", true, true, false);
    check("Base.Hat_SantaHatGreen", false, true, false);
    check("Base.Hat_SantaHatGreen", true, false, false);
    Matrix4f actual = new Matrix4f();
    SantaHatJillRenderBridge.applyJillHatTransform(actual);
    Matrix4f expected = new Matrix4f().translate(0.0f, 0.0f, -SantaHatJillRenderBridge.LOWER_Z)
        .rotateX((float)Math.toRadians(SantaHatJillRenderBridge.ROTATION_DEGREES));
    if (!actual.equals(expected)) throw new AssertionError("unexpected render transform");
    System.out.println("Santa hat Jill contract passed 5/5");
  }
  private static void check(String itemType, boolean player, boolean jill, boolean expected) {
    boolean actual = SantaHatJillRenderBridge.shouldAdjust(itemType, player, jill);
    if (actual != expected) throw new AssertionError("hat=" + itemType + " player=" + player
        + " jill=" + jill + " actual=" + actual + " expected=" + expected);
  }
}
`, "utf8");
    execFileSync(path.join(jdkBin, "javac.exe"), [
      "-classpath", classPath,
      "-d", tempDir,
      patchSource,
      bridgeSource,
      contractPath,
    ], { encoding: "utf8", stdio: "pipe" });
    const result = execFileSync(path.join(jdkBin, "java.exe"), [
      "-classpath", `${classPath};${tempDir}`,
      "contract.SantaHatJillContract",
    ], { encoding: "utf8", stdio: "pipe" });
    assert.match(result, /passed 5\/5/);

    const archiveEntries = execFileSync(path.join(jdkBin, "jar.exe"), ["tf", modJar], { encoding: "utf8" });
    assert.match(archiveEntries, /chilaseda\/santahat\/SantaHatJillRenderPatch\.class/);
    assert.match(archiveEntries, /chilaseda\/santahat\/SantaHatJillRenderBridge\.class/);
    const packagedClasses = path.join(tempDir, "packaged-classes");
    fs.mkdirSync(packagedClasses);
    execFileSync(path.join(jdkBin, "jar.exe"), [
      "xf", packagedCopy,
      "chilaseda/santahat/SantaHatJillRenderPatch.class",
      "chilaseda/santahat/SantaHatJillRenderBridge.class",
    ], { cwd: packagedClasses, encoding: "utf8" });
    const packagedBytecode = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", packagedClasses,
      "-p", "-c", "chilaseda.santahat.SantaHatJillRenderPatch",
    ], { encoding: "utf8" });
    assertInjectedCallbackDelegatesPublicly(packagedBytecode, "adjustJillHatCallback", "adjustJillHat");
    const packagedPublicApi = execFileSync(path.join(jdkBin, "javap.exe"), [
      "-classpath", packagedClasses,
      "-public", "chilaseda.santahat.SantaHatJillRenderBridge",
    ], { encoding: "utf8" });
    assert.match(packagedPublicApi, /public static void adjustJillHat\(zombie\.core\.skinnedmodel\.model\.ModelInstanceRenderData\);/);

  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

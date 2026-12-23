import { resolveJdkBin } from "./contract-paths.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const sourcePath = path.join(
  modRoot,
  "Source/chilaseda/viewpointhalo/ViewpointHandoverViewportTrace.java",
);
const harnessPath = path.join(
  modRoot,
  "tests/ViewpointHandoverViewportTraceContract.java",
);
const source = fs.readFileSync(sourcePath, "utf8");
const jdkBin = resolveJdkBin(modRoot);
const gameJar = process.env.PZ_PROJECT_ZOMBOID_JAR
  ?? "J:/SteamLibrary/steamapps/common/ProjectZomboid/projectzomboid.jar";

test("Viewpoint viewport trace is not registered and compatibility hooks are inert", () => {
  assert.doesNotMatch(source, /@Patch|ChilaSedaViewpointViewportTrace|GL11|GL30/);
  assert.match(source, /beforeHandover\(\) \{ \}/);
  assert.match(source, /afterHandover\(Throwable failure\) \{ \}/);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "viewpoint-disabled-trace-"));
  try {
    execFileSync(
      path.join(jdkBin, "javac.exe"),
      ["-classpath", gameJar, "-d", tempDir, sourcePath, harnessPath],
      { stdio: "pipe" },
    );
    const output = execFileSync(
      path.join(jdkBin, "java.exe"),
      ["-classpath", `${gameJar};${tempDir}`, "viewpoint.render.ViewpointHandoverViewportTraceContract"],
      { cwd: path.dirname(gameJar), encoding: "utf8" },
    );
    assert.match(output, /Viewpoint viewport trace is disabled/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

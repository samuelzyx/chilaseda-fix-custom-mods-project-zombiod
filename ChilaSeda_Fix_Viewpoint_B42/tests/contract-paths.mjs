import fs from "node:fs";
import path from "node:path";

function firstExisting(paths) {
  return paths.find((candidate) => fs.existsSync(candidate));
}

export function resolveWorkspaceRoot(fromPath) {
  let current = path.resolve(fromPath);
  while (true) {
    if (fs.existsSync(path.join(current, ".tools", "jdk-25.0.5", "bin", "javac.exe"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  throw new Error("Cannot find the mods checkout containing .tools/jdk-25.0.5 from " + fromPath);
}

export function resolveJdkBin(fromPath) {
  const configured = process.env.PZ_JDK_HOME;
  const candidates = [
    configured && path.join(configured, "bin"),
    configured,
    path.join(resolveWorkspaceRoot(fromPath), ".tools", "jdk-25.0.5", "bin"),
  ].filter(Boolean);
  const result = firstExisting(candidates.map((candidate) => path.join(candidate, "javac.exe")));
  if (!result) throw new Error("Cannot find javac.exe; set PZ_JDK_HOME to a JDK home or bin directory");
  return path.dirname(result);
}

export function resolvePzGameRoot() {
  const configured = process.env.PZ_GAME_ROOT;
  const candidates = [
    configured,
    "J:/SteamLibrary/steamapps/common/ProjectZomboid",
  ].filter(Boolean);
  const result = firstExisting(candidates.map((candidate) => path.join(candidate, "projectzomboid.jar")));
  if (!result) throw new Error("Cannot find projectzomboid.jar; set PZ_GAME_ROOT");
  return path.dirname(result);
}

export function resolvePzGameJar() {
  const configured = process.env.PZ_PROJECT_ZOMBOID_JAR;
  if (configured && fs.existsSync(configured)) return configured;
  return path.join(resolvePzGameRoot(), "projectzomboid.jar");
}

export function resolveSiblingMod(fromPath, modName) {
  const checkout = resolveWorkspaceRoot(fromPath);
  const candidate = path.join(checkout, modName);
  if (!fs.existsSync(candidate)) throw new Error("Cannot find sibling mod " + modName + " in " + checkout);
  return candidate;
}

export function resolveModArtifact(fromPath, relativePath) {
  const local = path.resolve(fromPath, relativePath);
  if (fs.existsSync(local)) return local;
  const modName = path.basename(path.resolve(fromPath));
  let current = path.resolve(fromPath);
  while (true) {
    const candidate = path.join(current, modName, relativePath);
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  throw new Error("Cannot find mod artifact " + relativePath + " from " + fromPath);
}

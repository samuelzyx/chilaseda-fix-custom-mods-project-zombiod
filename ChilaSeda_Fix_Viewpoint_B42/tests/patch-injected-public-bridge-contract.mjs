import assert from "node:assert/strict";

/**
 * Check javap output for an @Patch advice callback that is copied into a
 * different package. The copied body may only invoke a public bridge; helper
 * state and private methods stay in the helper class.
 */
export function assertInjectedCallbackDelegatesPublicly(bytecode, callbackName, bridgeName) {
  const escapedCallback = callbackName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedBridge = bridgeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const callback = bytecode.match(new RegExp(
    `public static void ${escapedCallback}\\([^)]*\\);([\\s\\S]*?)(?=\\n  (?:public|protected|private) )`,
  ))?.[1];
  assert.ok(callback, `javap must expose callback ${callbackName}`);

  const instructions = [...callback.matchAll(/^\s*\d+:\s+([a-z][a-z0-9_]*)\b(.*)$/gm)];
  assert.deepEqual(
    instructions.map((match) => match[1]),
    ["aload_0", "invokestatic", "return"],
    `${callbackName} must only pass its receiver to a public bridge and return`,
  );
  assert.match(instructions[1][2], new RegExp(`\\b${escapedBridge}[:(]`));
  assert.doesNotMatch(callback, /getfield|putfield|getstatic|putstatic|invokevirtual|invokeinterface|invokespecial/,
    `${callbackName} must not read helper fields or call non-bridge methods`);
}

/** Boolean form used when a copied @Patch callback controls skipOn behavior. */
export function assertInjectedBooleanCallbackDelegatesPublicly(bytecode, callbackName, bridgeName) {
  const escapedCallback = callbackName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedBridge = bridgeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const callback = bytecode.match(new RegExp(
    `public static boolean ${escapedCallback}\\([^)]*\\);([\\s\\S]*?)(?=\\n  (?:public|protected|private) )`,
  ))?.[1];
  assert.ok(callback, `javap must expose boolean callback ${callbackName}`);

  const instructions = [...callback.matchAll(/^\s*\d+:\s+([a-z][a-z0-9_]*)\b(.*)$/gm)];
  assert.deepEqual(
    instructions.map((match) => match[1]),
    ["aload_0", "invokestatic", "ireturn"],
    `${callbackName} must only pass its receiver to a public bridge and return its result`,
  );
  assert.match(instructions[1][2], new RegExp(`\\b${escapedBridge}[:(]`));
  assert.doesNotMatch(callback, /getfield|putfield|getstatic|putstatic|invokevirtual|invokeinterface|invokespecial/,
    `${callbackName} must not read helper fields or call non-bridge methods`);
}

/** Return-value callback form: argument loads/stores are allowed, helper calls are not. */
export function assertInjectedCallbackInvokesOnlyPublicBridge(bytecode, callbackName, bridgeName) {
  const escapedCallback = callbackName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedBridge = bridgeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const callback = bytecode.match(new RegExp(
    `public static void ${escapedCallback}\\([^)]*\\);([\\s\\S]*?)(?=\\n  (?:public|protected|private) )`,
  ))?.[1];
  assert.ok(callback, `javap must expose callback ${callbackName}`);
  const calls = [...callback.matchAll(/^\s*\d+:\s+(invoke[a-z]+)\b(.*)$/gm)];
  assert.equal(calls.length, 1, `${callbackName} must contain exactly one method call`);
  assert.equal(calls[0][1], "invokestatic", `${callbackName} must call a static bridge`);
  assert.match(calls[0][2], new RegExp(`\\b${escapedBridge}[:(]`));
  assert.doesNotMatch(callback, /getfield|putfield|getstatic|putstatic|invokevirtual|invokeinterface|invokespecial/,
    `${callbackName} must not access helper state or call non-bridge methods`);
}

export function assertPublicBridge(api, bridgeName, descriptorPattern) {
  assert.match(api, new RegExp(`public static void ${bridgeName}\\(${descriptorPattern}\\);`));
}

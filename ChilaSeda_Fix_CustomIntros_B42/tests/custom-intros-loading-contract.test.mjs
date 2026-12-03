import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const sourceRoot = new URL('../Source/chilaseda/customintros/', import.meta.url);
const overlay = await readFile(new URL('CustomIntrosLoadingOverlay.java', sourceRoot), 'utf8');
const advance = await readFile(new URL('CustomIntrosAutoContinue.java', sourceRoot), 'utf8');

test('vanilla zombie animation and quick tips draw after the custom loading canvas', () => {
  assert.match(overlay, /@Patch\(className = "pzcustomintros\.Boot", methodName = "renderLoading"/);
  assert.match(overlay, /@Patch\.OnExit/);
  assert.match(overlay, /if \(introRendered\) drawVanillaLoadingDetails\(\)/);
  assert.match(overlay, /invoke\(type, state, "renderProgressIndicator"\)/);
  assert.match(overlay, /invoke\(type, state, "doQuickTips"\)/);
});

test('automatic Continue changes only the final vanilla click wait after an intro', () => {
  assert.match(advance, /@Patch\(className = "zombie\.gameStates\.GameLoadingState", methodName = "update"/);
  assert.match(advance, /@Patch\.Return\(readOnly = false\) StateAction originalResult/);
  assert.match(advance, /originalResult == StateAction\.Remain/);
  assert.match(advance, /return originalRemains && activeIntro && introClosed && loadingReady && !trouble/);
  assert.match(advance, /!worldStreamBusy\(\)/);
  assert.match(advance, /!animationsLoading\(\)/);
  assert.match(advance, /originalResult = StateAction\.Continue/);
});

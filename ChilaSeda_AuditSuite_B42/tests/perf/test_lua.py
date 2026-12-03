from pathlib import Path

source_path = Path(__file__).resolve().parents[2] / "42/media/lua/client/ChilaPerformance.lua"
source = source_path.read_text(encoding="utf-8")
disabled_guard = "if not PERFORMANCE_CAPTURE_ENABLED then return end"
guard_at = source.index(disabled_guard)
assert source.index("local PERFORMANCE_CAPTURE_ENABLED = false") < guard_at
for hook in (
    "Events.OnTick.Add",
    "Events.OnRenderTick.Add",
    "Events.OnAIStateChange.Add",
    "ChilaPerfJ.startGame()",
):
    assert source.index(hook) > guard_at, f"{hook} must remain behind the disabled guard"
print("PASS performance recorder is disabled before hook registration")

# ChilaSeda Fix - Viewpoint Workshop Fixes (B42) 2.0.293

## Version 2.0.293

- Hides the projected Viewpoint direction arrow only while a visible forage pin has the actual object picture; retains the pin picture, item name and quantity. Bounded `[ChilaSeda Viewpoint foraging arrow]` traces report suppression and native fallback.

## Version 2.0.292

- Skips `AnimalVisual.getModelScript()` only when the animal type has no B42 `AnimalDef`, preventing the null-definition dereference while preserving vanilla behavior for defined animals. Bounded `[ChilaSeda_AnimalVisualDefinitionGuard]` traces show the type and whether the original lookup ran.

## Version 2.0.291

- Uses the vanilla `CarBatteryCharger.fbx` model and texture for the empty charger in Viewpoint. The connected state adds the vanilla `CarBattery.fbx` mesh and its texture on top, so both states match the original game assets.
- Keeps the Workshop mod `Wolf's Craftable Car Battery Charger` as the recipe provider; it has no model or texture assets of its own.
- The charger contract checks vanilla mesh counts, materials, and exact texture bytes for both states.

## Version 2.0.290

- Adds the blocked drinking Halo note translation to Chilean Spanish (ES_CL) and includes ES_CL in the translation contract.

## Version 2.0.289

- Restores the vanilla 3D floor placement action for any vanilla eligible static item, hand weapon, or 3D-renderable clothing when the inventory context menu omitted it. Keeps the vanilla favorite and vehicle restrictions and invokes the original `onPlaceItemOnGround` cursor callback. In Viewpoint, the placement overlay shows Vanilla's rotate and alternate-surface controls for `ISPlace3DItemCursor`; trace `[ChilaSeda_Viewpoint3DPlacement]` is enabled for validation and capped at eight lines.

## Version 2.0.288

- Restored the vanilla 3D floor placement option for Spiffo headwear when the inventory menu omitted it. Version 2.0.289 broadens the fallback to all vanilla eligible 3D items.


## Version 2.0.287

- Shows a localized Halo note only after vanilla actually enters and then fails an engine start with no usable gas and enough battery charge. Rejected starts, low battery, and failures with fuel available do not get mislabeled. Bounded `[ChilaSeda_ViewpointVehicleNoFuelHalo]` traces report the result and fallback.

## Version 2.0.286

- Shows a localized Halo note when vanilla blocks drinking because the local character is too full. Empty containers remain distinct and do not trigger the fullness note; repeated checks of the same action do not duplicate it.

## Version 2.0.285

- Restricts battery-charger context actions to the exact charger under the Viewpoint reticle. Nearby generators, floor objects, and other objects no longer inherit charger actions.

- Projects Companion Dogs Halo notes from each notification's dog world position through Viewpoint's `WorldToScreen` camera. The note follows the dog's screen position in perspective view; if the dog or camera cannot be projected, the existing fixed Halo overlay remains the fallback. Bounded `[ChilaSeda_ViewpointHaloNotifications]` traces report the dog anchor and projection fallback.

## Version 2.0.283

- Reinstalls the vehicle radial tree-scan hook if a later mod replaces `ISVehicleMenu.showRadialMenu`. The bounded `[ChilaSeda_ViewpointTreeCollisionScan]` trace includes the hook installation reason, and the contract simulates a late replacement and checks that the radial contains the option once after the next tick.

## Version 2.0.282

- Lets Viewpoint place Moveables from nested player bags, accessible containers within two tiles, and floor items within two tiles. The item stays in its source until placement succeeds; cancellation preserves it. Placement does not transfer it to root inventory or use an inventory weight check. Bounded [ChilaSeda_ViewpointMoveablesAnyContainer] traces report source, result, and cancellation.
- Keeps the vanilla orientation ring and arrow visible for rotatable construction cursors in Viewpoint, including fireplaces and fences, and shows the configured rotation key. The existing furniture prompt still includes forward and reverse rotation for Moveables.

## Version 2.0.281

- Formats Vanilla's forage-icon destination menu as a destination-container icon plus a concise `Put in (container name)` label. While that menu is visible, the local 3D target name and Alt+G prompt are hidden; the vanilla pickup actions and destination callbacks remain intact.

## Viewpoint placement input between preview frames

Version 2.0.278 keeps vanilla Build 42.23 keyboard and joypad building events routed to the active Viewpoint drag cursor after the current render preview has finished. The preview capture flag no longer blocks placement input; the active cursor identity still guards dispatch. The focused Kahlua contract covers input arriving after ViewpointBuild.done() clears preview capture. Runtime marker: [ViewpointBuildB42.23] callback.

## Version 2.0.279

- Viewpoint's search destination rows now show the destination container's icon and a single concise label (`Put in [destination]` / `Poner en [destination]`). While those choices are active, the Alt+G forage prompt is hidden and its handler passes the key through without queuing another pickup. The bounded `[ChilaSeda_ViewpointNativeForagePickup]` input trace reports `reason=viewpoint-destination-menu-open`.

## Version 2.0.280

- Adds an in-vehicle V radial toggle for a Viewpoint tree-tile scan. It requires an open nearest vehicle window and an unbroken `CHOP_TREE` tool equipped or in inventory. With the intact window closed, the blocked option explains how to open it; broken glass counts as open. While active, it marks tree-bearing squares within a 50-tile radius with a bright magenta floor highlight. Stopping the action ends the search immediately and restores the window to its initially closed state; losing the window or tool also ends the scan. Candidate squares are cached and refreshed every six ticks. Vanilla `ISChopTreeCursor:isValid` supplies the same `HasTree()` criterion. The bounded `[ChilaSeda_ViewpointTreeCollisionScan]` trace records option, eligibility and fallback results.

## Earlier changes

## Version 2.0.275

- Fixes the Cheval de Frise preview fallback at the actual Viewpoint draw boundary. The previous fallback preferred a registered atlas sprite even when `BuildGhosts.draw` could not resolve a named texture from it, causing the renderer to skip the model. The fallback now verifies texture availability using the same API as Viewpoint and uses the vanilla cached sprite when needed. The focused contract checks the packaged renderer bytecode and both drawable and non-drawable atlas cases.

## Version 2.0.274

- Adds a Mod Options switch for the local Alt+G forage pickup. It stays enabled by default; when disabled, the key is passed through to Viewpoint and the local patch does not queue a pickup.

## Version 2.0.273

- Keeps the vanilla `ISDisassembleMenu.disassemble` handler available to Viewpoint's context-action collector, so stacked logs and moveable targets can expose the original dismantle options. The bounded `[ChilaSeda_ViewpointQuickDismantle]` trace reports install, filtering and fallback results.

## Version 2.0.272

- While the local player is in Viewpoint in a vehicle with its engine running, clears Viewpoint's full far-world cache after every 208 tiles travelled. The counter starts at ignition and stops at engine shutdown or when leaving Viewpoint. Vanilla's base chunk grid is 13 x 8 = 104 tiles per side; `CalcChunkWidth()` scales it with resolution (19 x 8 = 152 tiles per side at 1920x1080), so 208 is not universally twice the active grid width. The 208-tile cadence was confirmed by Chila to keep driving smooth. The bounded `[ChilaSeda_ViewpointDrivingFarWorldClear]` trace reports tracking, clear result, and fallback.

# ChilaSeda Fix - Viewpoint Workshop Fixes (B42) 2.0.271

## Version 2.0.271

- Uses the registered tile atlas sprites when Viewpoint rebuilds a missing `ISBuildIsoEntity` preview. Build 42.23's temporary `LoadSingleTexture` sprites can leave Viewpoint's rendered preview with only the red floor mark. The focused contract now distinguishes and verifies the registered atlas sprites, and bounded `[ViewpointBuildB42.23] iso-entity-ghost` traces report which sprite source was used and whether ghosts were added.

## Version 2.0.270

- Rebuilds missing Build 42.23 `ISBuildIsoEntity` preview sprites from the entity face and merges them into Viewpoint's ghost list. This covers multi-tile structures such as the wooden Cheval de Frise when the preview capture contains only its green floor tile. The focused contract verifies both sprite cells and footprint coordinates.
- Promotes the native `Pasar por encima` action at the shared `ViewpointInteract.finish` boundary, including the gardening menu path shown in `screenshot_20-12-2026_19-17-27.png`, where `Cavar surco con las manos` appeared above it. The local contract now reproduces that order directly.
- Adds bounded `[ViewpointBuildB42.23] fallback=iso-entity-model-ghost` and `[ChilaSeda_ViewpointGardenFencePriority] menu result=prioritized path=ViewpointInteract.finish` markers for one runtime validation. Disable their trace settings after Chila confirms both paths.

## Version 2.0.269

- Routes the Viewpoint build preview through Build 42.23's split keyboard event. The old bridge subscribed to OnDoTileBuilding2, which the current game no longer fires; that left native construction ghosts uncaptured and validity stale. The joystick event remains on the vanilla callback. [ViewpointBuildB42.23] event-route=split-keyboard result=bound joypad=preserved confirms the path; the focused contract checks placement, valid/invalid tiles and construction ghost capture.

# ChilaSeda Fix - Viewpoint Workshop Fixes (B42) 2.0.268

## Version 2.0.268

- Replaces the RRAR Canada goose live meshes with the proven Embden goose meshes while retaining the Canada goose textures and original scale. The gander now uses its matching gander rig; goose and gosling keep their corresponding goose rigs. This fixes the head and feet missing from the live model in Viewpoint and Animal Info without changing RRAR Workshop files.
- Emits at most three `[ChilaSeda_RRARCanadaGooseModelFix] result=applied` or fallback messages during shared-definition setup. Disable `TRACE_ENABLED` after Chila confirms the model is complete.

## Version 2.0.267

- Mirrors `ISContextMenu:isEmpty()` in the captured vanilla charger menu, so Viewpoint can traverse the charger's nested battery/action submenus without a nil-method crash. The focused Kahlua contract now exercises nested menus using Viewpoint's empty-submenu check.
- Binds empty and battery-connected chargers at Viewpoint's object-aware `PackGather.bind` path, including objects with a null sprite that skip the old `ModelPacks.provided` gate. That target method is private; both copied callbacks delegate to public bridges, and the bytecode contract checks its private signature, bridge visibility and access from another package.

## Version 2.0.266

- Routes both cross-package mouse target callbacks through public bridges. The packaged bytecode contract checks every injected callback for exactly one public static bridge call, verifies bridge visibility with `javap`, and compiles/runs a caller from Viewpoint's package. This keeps private helper methods inside the patch package and prevents `IllegalAccessError` during Viewpoint picking.
- The bounded bridge trace is controlled by `TRACE_ENABLED` and reports entry, extended-target results and vanilla fallbacks as `[ChilaSeda_ViewpointModelFootprint]`.

## Version 2.0.265

- Updates the animal body picker patch for Viewpoint's `IsoMovingObject` return type and delegates that callback through a public bridge.

## Version 2.0.264

- Keeps the held-right-click combat fallback inside Viewpoint's captured-camera state. The previous fallback could report a held attack after Viewpoint released the cursor for interface input, interfering with the secondary context menu. The expanded Java contract covers cursor release, UI capture, free camera, vanilla pass-through, and combat input restoration.

## Version 2.0.263

- Extends unavailable-action filtering to Viewpoint's vehicle radial menu. That menu uses a private `finish` function, so disabled vanilla placeholders without a callback (for example, unavailable resources or full inventory) previously bypassed the shared filter. Available callbacks remain intact; `[ChilaSeda_ViewpointBatteryCharger] event=vehicle-unavailable-options` reports bounded filtering and fallback results.

## Version 2.0.262

- Hides vanilla world-interaction options whose collected state is unavailable or disabled. The filter uses Viewpoint's existing enabled flag for every menu action, so unavailable resources, power, or other vanilla prerequisites do not remain as selectable floating-menu rows. Available actions and callbacks keep their normal behavior.
- Emits bounded `[ChilaSeda_ViewpointBatteryCharger] event=availability-filter` and `event=unavailable-options` diagnostics. The existing trace toggle controls these messages.

## Version 2.0.261

- Makes the lightweight Viewpoint-native search fog the default. The full-screen depth reconstruction layer is now opt-in under a new option ID, so the previous saved default-on choice no longer causes the FPS-heavy pass to run automatically.

## Version 2.0.260

- Adds the vanilla car-battery-charger actions to Viewpoint's interaction menu when Viewpoint cannot gather them from its world-context pass. It invokes the installed vanilla handler and captures its options, submenus, power availability, battery choices, and callbacks so connect, remove, activate/deactivate, and take keep their normal timed actions.
- Emits bounded `[ChilaSeda_ViewpointBatteryCharger] event=menu-vanilla` results for empty/connected charger menus and a specific fallback reason if the vanilla handler or Viewpoint collector is unavailable.

## Version 2.0.259

- Fixes both placed battery-charger models failing to render: Viewpoint registers this resource pack under `chilaseda-battery-charger`, so the empty and connected model lookup now uses that exact ID. The fallback remains bounded and reports the requested pack/model if lookup fails.

## Version 2.0.258

- Restores the square minimap when its existing player UI object was detached or hidden while `MiniMap.StartVisible` is enabled. It leaves a manually hidden minimap alone when the saved preference is off, preserves its saved position, and reports a bounded restore result.

- Keeps Rune Exp's skill progress bar synchronized with each XP gain while Halo Notes replaces the duplicate floating XP number. If synchronization fails or Halo notes are disabled, Rune Exp keeps its original behavior. Route diagnostics are capped at 12 lines and can be silenced with `ChilaSedaViewpointRuneExpTraceEnabled = false`.

- Fixes the battery-charger context-menu `IllegalAccessError`: the callback copied into `ISWorldObjectContextMenuLogic.fetch` now delegates to a public bridge, which owns the helper's private state and logging. The focused contract inspects packaged callback bytecode and compiles an external-package caller against the bridge.
- Enables two one-shot bind-success markers for the empty and connected charger models. `[ChilaSeda_ViewpointBatteryCharger3D] event=bind state=... result=bound` confirms Viewpoint selected the resource-pack model; a fallback marker still reports a missing model.
- Locally replaces the Viewpoint Living Props 1.0.3 door-curtain tick callback only after scripts load, matching its workshop file origin and retaining the patched local callback. The copied object lists and nil guards prevent a changing square object list from producing `ArrayList.get` bounds errors or `getProperties` calls on nil. The Workshop original remains untouched. Review `[ChilaSeda_ViewpointLivingPropsDoorCurtains] event=install` for `result=replaced` or `result=original-not-found` (the latter can mean the engine loaded the local script as the winning override); disable the bounded trace by setting `TRACE_INSTALL = false` after confirmation.

## Version 2.0.252

- Fixes the repeated vehicle-entry `IllegalAccessError`: the 2.0.250 math helper was public, but the injected callback still read private trace state directly. `CarController.updateControls` now calls one public bridge; the helper owns its private state. The shared contract inspects packaged bytecode with `javap` to ensure the injected callback only delegates.

## Version 2.0.251

- Replaces a null `Fixing.getRequiredItem()` result with an empty list, so one malformed repair definition no longer aborts every vanilla repair lookup. Valid repair requirements are returned unchanged; `[ChilaSeda_FixingRequiredItemGuard]` traces the bounded fallback.
- Native forage pickup skips an `ISForageAction` when its icon has no character, rather than sending it into the timed-action queue; the bounded pickup trace records `reason=character-null` and `fallback=queue-guard`.

## Version 2.0.250

## Version 2.0.250

- Fixes the keyboard steering hook's `IllegalAccessError`: the injected call from `CarController` now reaches a public method across Java packages. The contract invokes it from an external package and checks the packaged JAR API with `javap`.

## Version 2.0.248

- Halves keyboard vehicle steering input after B42 reads the left/right bindings, smoothing A/D turns in Viewpoint's first-person vehicle view. The change applies only to keyboard-driven vehicles; joypad input is unchanged. Bounded diagnostics use `[ChilaSeda_ViewpointVehicleSteering]`.

## Version 2.0.243

- Recovers the square minimap once at game startup only when sandbox `AllowMiniMap` and saved `MiniMap.StartVisible` both allow it. If the player minimap was not initialized or registered, the local Viewpoint patch creates or re-adds it, clamps its screen position, and emits bounded `[ChilaSeda_ViewpointMinimapVisibility]` diagnostics. The native minimap toggle remains in control after startup.

## Version 2.0.241

- Refreshes `ISBuildingObject:isValid(square)` before Viewpoint handles non-render construction input so a stale green `canBeBuild` value cannot authorize a build attempt. Validation fails closed on a missing square or Lua error. The bounded diagnostic can be disabled with `TRACE_CONSTRUCTION_VALIDITY = false`.

## Version 2.0.240

- Keeps the vanilla furniture orientation ring and arrow visible during Viewpoint placement and builds a multi-tile sprite-grid ghost when Viewpoint's captured ghost list is empty. Adds an on-screen placement hint with the configured Rotate Building key and its Shift reverse direction. Runtime behavior still needs confirmation in Jill.

## Version 2.0.236

- Skips the vanilla `ISPlace3DItemCursor:isValid` call after a placement action has emptied its item list. The preview remains invalid when no item is available, and a bounded `[ViewpointBuildB42.23] validation=skipped reason=placement-item-missing` trace identifies that fallback.

## Version 2.0.235

- Lets a freshly placed `IsoCarBatteryCharger` pass Viewpoint's null-sprite context-fetch guard. The existing texture guard still avoids the vanilla null-sprite dereference, while the native charger options can be built. The focused contract covers sprite-less chargers, ordinary objects, and null input; `[ChilaSeda Viewpoint] Allowed sprite-less IsoCarBatteryCharger through context fetch` confirms the runtime route once per process.

## Version 2.0.234

- Recovers RetroDashboard on the local driver's first ticks when the vanilla vehicle-entry event leaves the dashboard unbound or hidden; waits while the global UI is hidden and reports a bounded result trace.

## Version 2.0.233

- Retries the B42.23 placement surface guard after the vanilla cursor class loads, then removes its temporary tick callback; it still skips unsafe surface-list length checks until a Lua table is ready.

## Version 2.0.232

- Restores Viewpoint's Build 42.23 placement callback through `OnDoTileBuilding2` while keeping the vanilla keyboard and joypad building events intact. The placement tile now reads `ISPlace3DItemCursor:isValid` instead of the unrelated `canBeBuild` field, and bounded startup/callback/preview traces identify the selected tile and validity result.
- Keeps Viewpoint vehicle radial actions available when the installed `BaseVehicle` has no `getBestSeat` method; the fallback skips the incompatible Workshop `seatAt` call and preserves the remaining vehicle actions.

## Version 2.0.231

- Removes only the Workshop TextureFix F10 scanner callback using Build 42.23 `ChunkOrigin.file()` and `ChunkOrigin.filename()`; avoids the removed `Prototype.file` field. The local Ctrl+Alt+F10 scanner stays active and plain F10 remains available for screenshots.

## Version 2.0.230

- Skips the placement surface key handler for a frame if vanilla has not initialized `surfacesPossible`; the bounded `[ChilaSeda_ViewpointPlaceSurfaceGuard]` trace can be disabled by setting `TRACE_ENABLED = false` after confirmation.
- Reads the Canada goose preview model name through its model script getter and never indexes the Java `Model` object as a Lua table.

## Version 2.0.229

- Keeps the transfer queued by `ISPlace3DItemCursor` in the player's root inventory before `ISDropWorldItemAction` runs. The selected-backpack pickup route no longer moves a placement item into a nested bag, which vanilla's drop action cannot validate with its direct root-container `contains`/`containsID` check.
- Adds a bounded `[ChilaSeda_ViewpointSelectedContainer] placement` trace for route selection and placement validation/result. It is enabled for Jill diagnosis and can be disabled by setting `placementTraceEnabled = false` in `ChilaSeda_ViewpointSelectedContainer.lua` after confirmation.

## Version 2.0.228

- Uses a per-window trailer pose and camera for the RRAR Canada goose Animal Info portrait; adds bounded avatar and corpse model-selection traces.

## Version 2.0.227

- Fixes the RRAR Canada goose Animal Info portrait by using its trailer preview pose and camera on that UI instance only; the animal's world model and shared avatar definitions are not changed.
- Adds bounded traces for the Canada goose portrait mode and for selected avatar/corpse model state. Review `[ChilaSeda_GooseAvatarPreview]` (12-line cap) and `[ChilaSeda_ViewpointGooseModel]` (16-line cap); disable each file's `TRACE_ENABLED` after Jill confirms the portrait.

## Version 2.0.226

- Changes Mirage's physical clothing classifier to correct the vanilla `isEquippedClothing` return value on method exit when the temporary ID bridge says the physical item is worn. The contract verifies the bridge lookup is reused by the final return correction.

## Version 2.0.225

- Reuses the single ID set for equipped items; the reference-identity fallback set is allocated only if a worn item has no assigned ID.

## Version 2.0.224

- Recognizes Mirage's temporarily hidden physical clothing by stable item ID in the Java `isEquippedClothing` bridge, with object-identity fallback for items that do not yet have an ID. This lets Project Zomboid keep equipped weight classification while Mirage renders detached clothing, including filled bags, without changing item weights or allowing negative normalization values.
- Keeps the four-message deduplicated normalization fallback diagnostic from 2.0.223 for unexpected bridge failures.

## Version 2.0.223

## Version 2.0.223

- Adds a deduplicated, four-line Mirage weight-normalization diagnostic that identifies whether the Java identity bridge or the physical-weight fallback failed. It only logs on failure while `ChilaSedaViewpointMirageTraceEnabled` is enabled; it does not scan clothing or add per-frame work.

## Version 2.0.222

- Keeps Mirage's bounded render-bridge observation active after a successful snapshot capture so the clothing-change trace can confirm whether the replacement appearance reached the world render bridge. Reserves 16 of the 48 trace lines for clothing, capture and bridge events and deduplicates repeated routine messages, so startup texture retries cannot consume the full budget. This only changes diagnostic state; it adds no per-frame work and does not yet establish the visual-flicker cause.

## Version 2.0.221

- Keeps Mirage snapshot continuity event-driven and temporarily wraps `beginAppearanceRenderBridge` only after a clothing refresh or queued initial capture. The wrapper restores Mirage's original function after a successful bridge or four calls; the contract checks that ordinary render ticks keep the original function installed.

## Version 2.0.220

- Routes the vanilla `Tooltip_CantEatMore` message from a rejected local eating action into Halo Notes while preserving the action's vanilla result. The food trace stays bounded and can be disabled with `ChilaSedaViewpointFoodFullHaloTrace = false`.
- Recognizes Build 42's single-sprite Blue Tent (`camping_04_32`) in Viewpoint's interaction builder so its vanilla rest, sleep and dismantle actions remain available; the tent trace stays bounded and can be disabled with `TENT_TRACE_ENABLED = false`.
- Labels callback-free fire item rows `Tomar: <item>`, sorts wood fuels before other fuels, and orders each group by actual weight descending. Equal weights preserve their original order.
- Replaces Viewpoint's stale English `Equip` fallback with `Equipar`; the bounded diagnostic can be enabled with `ChilaSedaViewpointInventoryLabelTrace = true`.

## Version 2.0.219

- Plant watering displays one source-status row with the container icon, followed by concise `Lleno (N)` and quantity rows with a water-drop icon. The original water actions and quantities are preserved. The bounded trace can be disabled with `ChilaSedaViewpointPlantWaterTraceEnabled = false`.

## Version 2.0.218

- Defers water-fill option groups until after object-specific context actions even when Viewpoint's world-object list omits the water source. Reordering is limited to groups containing the vanilla water callback; labels and callbacks are only reformatted when a water source is present. The bounded trace can be disabled with `ChilaSedaViewpointWaterMenuTraceEnabled = false`.

## Version 2.0.217

- Hides nested key rings from the native inventory's container sections so a key ring stored inside a carried bag is not shown as a separate, nonfunctional container selector. The bounded trace can be disabled with `ChilaSedaViewpointNestedKeyRingTraceEnabled = false`.

## Version 2.0.216

- Reads the active Context Menu Icons pack for Drop and Grab all in the native inventory action bar. Clear keeps its hover label and uses the pack icon when that action is mapped; otherwise it falls back to Viewpoint's vanilla cross. The delete actions reuse the same garbage icon as the contextual delete option. Unavailable pack icons fall back to vanilla textures.

## Version 2.0.214

- Defers the worn-backpack container refresh by one game tick after clothing updates so Viewpoint rebuilds its equipment icons from the completed worn-item state. The trace is bounded and can be toggled with `ViewpointInventory.chilaSedaEquippedBagRefreshTraceEnabled`.

## Version 2.0.213

- Shows Rune Exp gains in the fixed Halo overlay and suppresses Rune Exp's duplicate floating XP number only when that custom notice was successfully queued. If the custom notice is disabled or fails, Rune Exp keeps its original XP drop.

## Version 2.0.212

## Version 2.0.212

- Keeps object-specific context actions ahead of water-fill groups when Viewpoint builds a world menu, while preserving vanilla callbacks, arguments, labels, icons, and within-group order.

## Version 2.0.211

- Promotes the native fence climb option to the front of Viewpoint's stable-sorted ground action list, including when another action is already marked first.

## Version 2.0.210 (local diagnostic build)

- Added up to 48 Mirage snapshot, capture and render-bridge trace lines to diagnose the visual skin flicker during clothing changes. After Jill confirmed the fix, the runtime switch is off by default; set `ChilaSedaViewpointMirageTraceEnabled = true` in `ChilaSeda_DiagnosticTraceFocus_B42.lua` to reactivate it.

## Version 2.0.209

- Prioritizes the native fence climb action ahead of digging when Viewpoint's ground menu already includes it. Skips nearby objects without fence methods to avoid Lua errors during menu construction.

## Version 2.0.208

- Reuse the contextual-menu drop-list icon for Soltar and the contextual-menu garbage icon (or its `Base.Garbagebag` fallback) for selected-item deletion and confirmed Borrar todo. Agarrar keeps Viewpoint's vanilla take icon and Limpiar keeps the tickbox cross. All actions keep their hover labels; unavailable contextual icons fall back to vanilla assets.

## Version 2.0.207

- Show the confirmed `Borrar todo` action on unlocked backpack containers carried in the player's inventory. The root inventory and locked containers remain ineligible.

## Version 2.0.206

- Trust Viewpoint's current reticle-picked hoppable fence even when its IsoGridSquare differs from the ground square used to build the gardening menu. The native climb action now stays first for E in this layout too.

## Version 2.0.205

- When Viewpoint targets a hoppable fence, the native climb action is inserted first for E. Existing fence and tile actions follow it; failure to collect fence-specific options no longer removes the climb action.

## Version 2.0.204

- Ground-tile harvest menus no longer append nearby fire actions; fire actions remain attached to menus built for the fire object itself. Fence targeting accepts Viewpoint's picked thumpable only when it is a same-square hoppable object.
- Viewpoint's nearby `Take all` and inventory footer actions use vanilla B42 icons with their translated labels on hover. The existing confirmed trash actions and callbacks remain intact.

## Version 2.0.203 (local; Jill validation pending)

- Reserves space inside each eligible nearby-container header before Viewpoint lays out its weight, `Tomar todo` button and item count. Own-inventory, locked and empty headers keep their original width, preventing the delete-button layout from shifting or overlapping unrelated header text. The bounded `[ChilaSeda_ViewpointNativeInventoryDelete]` trace includes the reserved header width and can be disabled with `ChilaSedaViewpointNativeInventoryDeleteTraceEnabled = false` after Jill confirms the row layout.

## Version 2.0.202 (local; Jill validation pending)

## Version 2.0.202 (local; Jill validation pending)

- Preserves the equipped-weight classification of Mirage's original physical worn items by object identity while detached appearance snapshots are rendered. This avoids rewriting each item's actual weight; if the injected hook is unavailable, the established normalization fallback remains. Mirage's screenshot capture path is unchanged, and runtime validation is needed to confirm the clothing-change frame and F10 observation.

## Version 2.0.201 (local; Jill validation pending)

- Retries physical clothing weight normalization once immediately when a setter fails transiently during a Mirage outfit refresh. Superseded by 2.0.202's identity-based equipped classification. No runtime diagnostics were added.

## Version 2.0.200 (local; Jill validation pending)

- Adds the vanilla `Pasar por encima` action before other right-click options when the cursor targets a climbable fence. It reuses `ISWorldObjectContextMenu.onClimbOverFence` and keeps existing gardening and dismantle options available.
- Version 2.0.199 closes the Mirage render bridge when physical clothing weight normalization fails, preserving the 2.0.167 fallback and avoiding a temporary full-weight count. Mirage/weight diagnostic traces remain disabled.

<div align="center">

[Repo](../README.md) | [Contribuir](../CONTRIBUTING.md) | [Releases](../docs/releases/README.md)

</div>

---

## Version 2.0.199 (local; Jill validation pending)

- Closes Mirage's render bridge when physical worn-item weight cannot be normalized during a garment refresh. This prevents the detached clothing render window from temporarily counting physical worn items at full inventory weight. The fallback follows the validated 2.0.167 behavior; no runtime traces are enabled.

## Version 2.0.198 (local; Jill validation pending)

- Moves the nearby-container trash icon to the far right of that same container header row. Its per-container scope, confirmation flow and native Viewpoint styling stay intact.

## Version 2.0.197 (local; Jill validation pending)

- Replaces the nearby-container `Borrar todo` text with the vanilla Build 42 `trashIcon.png` in a compact Viewpoint button. The hitbox keeps the translated `Borrar todo` hover hint and preserves the same confirmation flow.

## Version 2.0.196 (local; Jill validation pending)

- Renders the nearby-container `Borrar todo` action with Viewpoint's native subdued fill, light frame and white text, instead of the red error styling. Its position, availability checks, confirmation flow and bounded diagnostics are unchanged.

## Version 2.0.195 (local; Jill validation pending)

- Makes the native-inventory Mod Options trace explicitly runtime-toggleable with `ChilaSedaViewpointNativeInventoryOptionsTraceEnabled`; it stays off unless enabled for diagnosis. Extends the water-fill contract to execute captured vanilla callbacks and verify their exact object, container-list and player arguments.

## Version 2.0.194 (local; Jill validation pending)

- Adds a red `Borrar todo` button beside `Tomar todo` in each unlocked nearby-container header. It collects every item in that container and sends the list to the existing deletion confirmation; own inventory, locked containers and empty sections do not expose the action. Bounded `[ChilaSeda_ViewpointNativeInventoryDelete]` traces report button readiness and confirmation/fallback; disable `ChilaSedaViewpointNativeInventoryDeleteTraceEnabled` after Jill confirms it.

## Version 2.0.193 (local; Jill validation pending)

- Shortens the native Viewpoint campfire, fireplace and BBQ action groups so flattened rows read `AÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â±adir: item` or `Encender: item`, while retaining vanilla item icons and action callbacks. Bounded `[ChilaSeda_ViewpointCampfireMenus]` traces report formatted-row counts or the fallback reason; disable `TRACE_ENABLED` after Jill confirms the menu.

## Version 2.0.192 (local; Jill validation pending)

- Keeps the compact Viewpoint water-source action list, formats its custom fill rows as `Llenar: item` and `Llenar: Todos (n)`, and preserves the original item icons and `ISWorldObjectContextMenu.onTakeWater` arguments. The vanilla right-click menu is unchanged. Bounded `[ChilaSeda_ViewpointWaterMenu]` traces are enabled for Jill validation; disable `TRACE_ENABLED` in `zzzzzzzzzzzz_ChilaSeda_ViewpointWaterMenuFormat.lua` after confirmation.

## Version 2.0.191 (local; Jill validation pending)

- Isolates Viewpoint world menus to the cursor-selected object: tent menus pass only the complete vanilla tent grid, excluding overlapping water or ground objects; when the cursor selects a hoppable fence on a gardening square, its native options replace the obscured ground actions. Bounded `[ChilaSeda_ViewpointTentMenus]` and `[ChilaSeda_ViewpointGardenFencePriority]` traces are enabled for Jill validation and can be disabled with `TENT_TRACE_ENABLED` and `TRACE_ENABLED` in their respective scripts after confirmation.

## Version 2.0.190 (local; Jill validation pending)

- Recipe and tool lookup now includes every unlocked container shown in Viewpoint's native inventory and nearby grids, including nested bags. This lets batch recipes find tools stored beside the items being processed. The bounded `[ChilaSeda_ViewpointInventoryBatch]` trace reports when Viewpoint containers are added; disable `TRACE_ENABLED` in `zzzzzzzzzz_ChilaSeda_ViewpointInventoryBatchMenus.lua` after Jill confirms the batch menu and action work.

## Version 2.0.188 (local; Jill validation pending)

- MiniCompass and Arithmechick's Thermal HUD follow the native HUD visibility toggle. Hiding the HUD hides both widgets; showing it restores each mod's own visibility preference. A bounded `[ChilaSeda_ViewpointExternalHudVisibility]` trace records the transitions and binding fallback.

## Version 2.0.187 (local; Jill validation pending)

- Keeps a physically held right-click available to native Viewpoint combat after camera capture changes or an action cancels the guard. UI-captured clicks and free-camera input keep their existing behavior. The vanilla ground-attack behavior is unchanged. The bounded `[ChilaSeda_ViewpointRightClickCombat]` trace records when held combat intent is restored.

## Version 2.0.186 (local; Jill validation pending)

- When Viewpoint shows ground gardening actions while its 3D cursor targets a hoppable fence on the same square, it prepends the fence's native right-click actions. Version 2.0.191 supersedes that behavior and suppresses the obscured ground actions.

## Version 2.0.185 (local diagnostic build; Jill validation pending)

- Keeps the Vanilla green poison skull for known poisonous items and tints the same skull purple for contaminated food and water containers. Both grid and list views follow Vanilla's poison and tainted-water checks. The bounded `[ChilaSeda_ViewpointNativePoisonIcon]` trace can be disabled with `ChilaSedaViewpointNativePoisonIconTraceEnabled = false` after Jill confirms both colors.

## Version 2.0.184 (local diagnostic build; Jill validation pending)

- Draws Vanilla's `SkullPoison.png` marker on poisonous items in Viewpoint's native grid and list inventory. It follows `player:isKnownPoison(item)`, the Vanilla tainted-food setting, and Vanilla fluid-container poison checks; collapsed stacks show the skull if any item in the stack qualifies. Reactivate the bounded trace with `ChilaSedaViewpointNativePoisonIconTraceEnabled = true`; review `[ChilaSeda_ViewpointNativePoisonIcon]` and disable the trace after Jill confirms the marker.

## Version 2.0.183 (local diagnostic build; Jill validation pending)

- Adds a bounded, read-only trace for Alt-clicks on animals, `OnWeaponHitCharacter` events, and follow-up health/attack samples. It is controlled by `TRACE_ANIMAL_ATTACKS` in `zzzzzz_ChilaSeda_ViewpointCombatGestures.lua`; disable it after Jill confirms the result. Review `[ChilaSeda_ViewpointCombatGestures]` lines marked `animal-alt-click`, `animal-hit`, `animal-attack-sample`, and `animal-attack-result`.
- Shortens campfire ignition/fuel labels, puts fuel information first and extinguish/pickup actions directly after it, and sorts fuel choices by descending actual weight. The contract covers nested fuel menus and keeps callback-free menu headings in their proper position.
- Renames Hearty Appetite and Light Eater notices to `Necesitas comer mas` and `Comes con menos frecuencia` in Spanish. Their arrows now point down for harmful effects and up for benefits; text and arrows use Vanilla Halo green (RGB 137,232,148) and red (RGB 255,105,97). A bounded semantic trace can be re-enabled with `TRACE_TRAIT_SEMANTICS` for Jill validation and should be disabled after confirmation.

## Version 2.0.180 (local performance optimization; Jill validation pending)

- Runs physical worn-weight reads only after Mirage actually installs a render bridge and reuses Mirage's saved physical-item records. This avoids scanning the player's worn items on every `OnTick` when no bridge is installed, removes a duplicate worn-list traversal when it is, and reuses weight-state buffers while refreshing the real values each cycle.

## Version 2.0.179 (local diagnostic shutdown; Jill validation pending)

- Removes the temporary Viewpoint camera handover viewport/scissor trace hook. The compatibility bridge remains as an inert no-op.

- Applies the skin during world startup, before the first world frame, and keeps Mirage's render snapshot installed when physical worn-weight normalization is deferred. The adjustment retries on the next normal render-bridge cycle. Traces are off by default after confirmation; set `ChilaSedaViewpointMirageTraceEnabled = true` temporarily to collect up to 48 startup/bridge lines.

## Version 2.0.177 (local startup appearance fix; Jill validation pending)

- Advances Mirage's already queued first appearance capture from `OnTickEvenPaused` while the normal `OnTick` has not advanced. Mirage's ordinary `OnTick` remains responsible for opening the world render bridge, so capture scheduling and render installation stay on their existing lifecycle boundaries. A bounded trace records arming, completion, and API fallback.

## Version 2.0.176 (local diagnostic build; Jill data pending)

- Adds a bounded `[ChilaSeda_ViewpointMirageSnapshotContinuity]` diagnostic for Mirage apply requests, startup state, clothing updates, world-bridge installation, and capture replacement/fallback, tagged with the verified `viewpoint`, `isometric` or `unknown` camera mode. Its switch, `ChilaSedaViewpointMirageTraceEnabled`, remains independent from the general diagnostic focus. This build gathers evidence in Viewpoint and isometric modes; the earlier cached-snapshot behavior is not yet confirmed as a fix.

## Version 2.0.174 (local; Jill validation pending)

- Reuses the native clothing action's already queued model reset during Mirage's post-change capture. It refreshes textures on the existing model, so Mirage does not discard Jill's current world-model texture a second time while preparing the replacement. The event-driven snapshot continuity fallback remains in place; no tick scans or new runtime traces are added.

## Version 2.0.173 (superseded; Jill confirmed the skin flash remained)

- The first snapshot-continuity attempt relabeled Mirage's previous detached snapshot after `OnClothingUpdated`, but Jill still saw the skin flash in normal Viewpoint. The attempt is retained as a fallback, and 2.0.174 also avoids Mirage's redundant full-model reset during the post-clothing texture capture.

## Version 2.0.172 (local; Jill validation pending)

- Removes the temporary Mirage wardrobe trace, including its clothing/tick hooks and worn-item scans. The 2.0.169 trace produced repeated `expected 1 argument, got 0` errors and severe lag in Jill. The physical weight bridge remains in place; Jill must confirm performance and skin appearance in a new process.

## Version 2.0.171 (local; Jill validation pending)

- Extends the native Viewpoint `Eliminar` footer action to both the player's inventory and nearby loot containers, including floor items. It keeps the existing confirmation dialog, removes only the selected items from their original containers, and leaves the action disabled when there is no selection or the confirmation API is unavailable.

## Version 2.0.168 (local; Jill validation pending)

- Makes the bounded paused-inventory trace helper public because Viewpoint's injected `InventoryScreen.serves` method calls it across package boundaries. This prevents the `IllegalAccessError` that closed the game when opening the native inventory with Tab during pause.

## Version 2.0.167 (Jill validation confirmed; GitHub release pending)

- Keeps Mirage's temporary appearance bridge from changing the physical worn items' contribution to `getInventoryWeight()`. During the render bridge, the original worn items are temporarily assigned an actual weight that preserves their previously equipped contribution; the original weight is restored when Mirage ends the bridge. The native Viewpoint inventory read temporarily restores both the physical worn list and original item weights. If exact normalization is unavailable, the render bridge is ended as a safe fallback. No additional runtime traces are added.

- Keeps Viewpoint's main-inventory weight calculation on Jill's physical worn items while Mirage Wardrobe temporarily installs detached transmog clothing for world rendering. The Mirage render snapshot is restored immediately after the weight read, including when the reader raises an error. This does not add runtime traces.

## Version 2.0.165 (local; Jill validation pending)

- Routes Viewpoint wall-switch toggles to a free adjacent square, then queues the toggle only after arrival. The bounded trace records route selection, arrival, toggle result, and native fallback; re-enable with `ChilaSedaViewpointLightSwitchRouteTraceEnabled = true` and silence with `false` after Jill confirms the fix. Review `[ChilaSeda_ViewpointLightSwitchRoute]` in `DebugLog.txt`.

## Version 2.0.164 (local; Jill validation pending)

- Adds an `Eliminar` button beside `Limpiar` and `Soltar` in Viewpoint's native player-inventory footer. The button is disabled with no selection, sends only the selected stack items to the existing AccessibleActions confirmation, clears selection after the confirmation opens, and records bounded click/fallback results. Reactivate its trace with `ChilaSedaViewpointNativeInventoryDeleteTraceEnabled = true` and the confirmation trace with `ChilaSedaConfirmItemDelete.nativeInventoryDeleteTraceEnabled = true`.

## Version 2.0.163 (local; Jill validation pending)

- Extends Viewpoint's remaining-fuel title, hover detail and native right-click actions from campfires to vanilla fire-interaction objects such as fireplaces and wood/propane BBQs. Propane BBQs without a tank show the vanilla tank requirement. Powered `IsoStove` cook timers are not mislabeled as fuel; the bounded `[ChilaSeda_ViewpointCampfireMenus]` trace records installed menu routes, displayed sources and unavailable fuel getters.
- Registers the battery-charger models as a modern Viewpoint resource pack. The previous legacy registration could never be returned by `ModelPacks.model`, so neither empty nor connected charger received its authored 3D model.
- Resolves both models by the active mod ID, matching Viewpoint 0.1.7's `ModelPacks.model` lookup.
- Exposes `BatteryCharger3DModel.bindFor` because the injected `viewpoint.packs.ModelPacks.bind` calls it across package boundaries. This fixes the `IllegalAccessError` that stopped Viewpoint scene construction.
- Preserves the charger's native Viewpoint interaction actions and routes a click on another object in the same square to the charger. The bounded `[ChilaSeda_ViewpointBatteryCharger]` trace reports the target route and available actions; `[ChilaSeda_ViewpointBatteryCharger3D]` reports model binding or fallback.
- Matches equipment-event characters to Jill before player-only calls when refreshing the native backpack list. Player/page lookups, the secondary-hand accessor and the event callback are protected so a failing lookup cannot escape into Living World; `[ChilaSeda_ViewpointEquippedBagRefresh]` records bounded skips, fallbacks and refresh outcomes. Its trace can be toggled at runtime with `ViewpointInventory.chilaSedaEquippedBagRefreshTraceEnabled`.
- Skips native inventory context-menu requests with a missing or empty item list before calling vanilla `doGrabMenu`; valid selections still preserve Viewpoint's collapsed stack groups.
- Draws the `A reventar` food Halo note with the same green used for positive skill level-ups while preserving its localized label and food icon.
- Translates Viewpoint's native inventory filter categories (`Weapons`, `Ammunition`, `Equipment`, `Medical`, `Food and drink`, `Tools`, `Materials`, `Books and maps`, `Other` and `Trash`) with the existing Mexican Spanish catalog keys. The bounded `[ChilaSeda_ViewpointFilterCategoryTranslation]` trace confirms each translation or its English fallback and can be disabled with `ChilaSedaViewpointFilterCategoryTraceEnabled = false`.
- Audits Viewpoint 0.1.7's native inventory weight path: `ViewpointInvData.load` reads `getInventoryWeight()`/`getMaxWeight()` for the main inventory during grid rendering, and `D.restack` checks container contents weight on its one-second refresh. The installed Viewpoint code and Project Zomboid getter bytecode show reads/sums only; these paths do not set item weights.
- Weight and moodle diagnostics now live in the Lua-only `ChilaSeda_ViewpointCarryWeightDiagnostics_B42` addon so the trace can run without adding another Java mod to ZombieBuddy. It records each isometric/Viewpoint mode transition using the installed `Viewpoint.Loot.viewOn()` API alongside real inventory weight and Heavy Load level changes; it retains optional FixedTick and key-weight probes when Java binding is available. The bounded trace allows 512 total lines and 128 mode, moodle, and weight transitions; turn it off with `ChilaSedaViewpointCarryWeightTraceEnabled = false` after diagnosis.

## Version 2.0.161 (local; Jill validation pending)

- Filters equipment callbacks by local player identity before querying player-only state. Living World NPC hand changes are skipped before any player-only method call. The `[ChilaSeda_ViewpointEquippedBagRefresh]` trace records one bounded non-local skip and refresh outcomes.
- Allows Viewpoint's native inventory to handle its key and sidebar requests while the game is paused, only when the local player, Viewpoint and the integrated inventory UI pass the original safety guards. The bounded `[ChilaSeda_ViewpointPausedInventory]` trace records the route or fallback.
- Localizes the Options page tabs before measuring them and centers the group when it fits; long translated labels keep Viewpoint's native wrapping behavior. The bounded `[ChilaSeda_ViewpointSettingsTabs]` trace records centering or fallback.

## Version 2.0.159

- Shows in-game minutes remaining for active cooking and burning in the vanilla inventory progress row and Viewpoint's native item details. The detail panel keeps the remaining cooking time visible while heat is paused and identifies ready or burnt food.
- Uses guarded Food getters and bounded `[ChilaSeda_ViewpointCookingTime]` traces (16 lines maximum), off by default through `ChilaSedaViewpointCookingTimeTrace`.

## Version 2.0.158

- Adds a Halo Note with `+1` and the animal's display name after `ISPickupAnimal.complete` succeeds for Jill; failed, repeated, and non-local pickups do not add a note.
- Adds one Halo Note when the local Food Eaten moodle enters level 4 (`Moodles_FoodEaten_lvl4`, localized by the game); remaining at level 4 does not repeat it, and leaving then re-entering the state can notify again.
- Both hooks have separate bounded traces, enabled by default for the pending Jill validation and disabled with their corresponding `ChilaSedaViewpointAnimalPickupHaloTrace` and `ChilaSedaViewpointFoodFullHaloTrace` globals.

## Version 2.0.157

- Routes completed local fishing catches into Halo Notes with the item's localized name and fish details. The bounded `[ChilaSeda_ViewpointFishingHalo]` trace records hook installation, successful catch display, and compatibility fallbacks.

## Version 2.0.156

- Binds Viewpoint's native avatar through Mirage Wardrobe's detached appearance-preview API and refreshes the preview after clothing or hand-equipment changes. The bounded `[ChilaSeda_ViewpointMirageAvatar]` trace records successful binding and compatibility fallbacks.

## Version 2.0.155

- Preserves Viewpoint's original inventory stack groups when it opens the vanilla item context menu. This restores stack-based batch actions such as `Dismantle All At Once`; bounded `[ChilaSeda_ViewpointInventoryBatch]` traces report the restored groups and fallback path.

## Version 2.0.154

- Expands the vanilla tent object group before Viewpoint builds its native interaction menu. This preserves the vanilla Rest, Sleep and Pick Up Tent actions for the full tent grid, without duplicating their callbacks. A bounded `[ChilaSeda_ViewpointTentMenus]` trace reports expansion and API fallbacks.

## Version 2.0.153

- Adds the native campfire actions to Viewpoint's world menu and inventory section context menu, with remaining fuel time and lit state in the header and tooltip. A bounded trace reports menu injection, displayed fuel and fallbacks.

## Version 2.0.152

- Refreshes Viewpoint's native backpack container list after either hand or clothing equipment changes. A bounded trace records the event, refresh result, and any missing-container fallback.

## Version 2.0.151

- Adds a translated Viewpoint entry to Options > Mods for the native integrated inventory setting. It controls and saves Viewpoint's existing UI toggle; bounded traces record page registration, apply results and missing-bridge fallback.
- Translates the native inventory settings labels, descriptions and choice values in Viewpoint's own settings window.

## Version 2.0.150

- Groups identical Halo notices received within 750 ms and adds an `xN` count, extending the notice to the latest occurrence. Different text, priority, or display colors stay separate.

## Version 2.0.147

- Prepares the selected vanilla melee attack as soon as a camera gesture is recognized, before the following left-click reaches the vanilla attack handler. Keeps a bounded trace for pre-arm, click acceptance, attack start and vanilla fallback.
- Applies the extra-modifier rejection rule to every key chord and covers Ctrl, Alt, Shift, combined modifiers and modifier keys themselves with a table-driven Java contract.

## Version 2.0.149

- Exposes `traceProjection` and `sceneLift` for calls injected into Viewpoint's `ForageFinds`, preventing `IllegalAccessError` during arrow rendering.

## Version 2.0.148

- Exposes the bounded foraging-arrow fallback trace to Viewpoint's injected renderer. This prevents an `IllegalAccessError` from crashing scene construction while rebusqueda pins are rendered.

## Version 2.0.146

- Extends the bounded Halo diagnostic with the message source, normalized RGB color and a short text sample. This distinguishes vanilla good/bad/neutral calls and caller-supplied colors without changing the displayed color.

## Version 2.0.145

- Keeps the native `Enter Vehicle` choice first in Viewpoint's vehicle menu even when the cursor resolves to a mechanics part. Uses the available seat directly, or the installed `Get In The Damn Car!` safe approach plan when the player needs to move to the vehicle. Adds bounded routing diagnostics.

## Version 2.0.144

- Adds bounded render-path diagnostics for native forage arrows, recording the accepted floor offset and final projected arrow height so panel writes can be distinguished from values used by Viewpoint's draw call.
- Adds a Mod Options switch for XP Halo Notes; turning it off suppresses Rune Exp messages while protected level, trait, and weapon notices remain available.
- Rephrases the positive sleep-trait Halo as "Descansas bien durmiendo menos".
- Routes zombie speech Halo notes through the fixed overlay using each notice's original color.

## Version 2.0.143

- Fixes a `NoSuchMethodError`/`IllegalAccessError` fallback in Viewpoint's forage arrow advice by exposing the reflective field helper to the injected `viewpoint.interact.ForageFinds` caller. Adds a cross-package Java contract for the selected archive.

## Version 2.0.142

- Hooks Project Zomboid 42.22.2's `ISInventoryTransferAction.perform` for butcher overflow dropped to the floor. The previous `ISDropItemAction` hook targeted a class that is not present in this build, so its destination Halo notice never installed.

## Version 2.0.141

- Fixes another `IllegalAccessError` in the Viewpoint handover viewport trace by exposing every field, nested sample type and entry point that the injected renderer touches. The contract now compiles from Viewpoint's `viewpoint.render` package to catch cross-package access regressions.

## Version 2.0.140

- Draws camera gesture feedback above the scene and keeps the last recognized strike when camera motion adds a noisy tail.
- Maps BOLADO, VERTICAL and REVES to distinct vanilla melee attack types instead of silently falling back to DEFAULT.

## Version 2.0.139

- Fixes an `IllegalAccessError` in the graphics settings trace by exposing members accessed from Viewpoint's injected `Graphics.changed` advice. The settings apply trace can no longer crash startup while loading a save.

## Version 2.0.138

- Reserves plain F10 for Project Zomboid screenshots. The replacement TextureFix diagnostic scan now runs only on Ctrl+Alt+F10 and logs its start and outcome.

## Version 2.0.137

- Adds bounded DebugLog traces for daylight rain tint adjustment, skipped conditions, and safe fallback. The trace records daylight, rain intensity, number of drops changed, boost and resulting tint; it does not alter the tint outside the existing daylight rain condition.

## Version 2.0.136

- Keeps weapon suggestions, level-ups and trait changes in the protected Halo queue for at least 15 seconds, above transient XP notices. XP cannot evict these notices or change their expiration times; excess XP notices are capped separately.
- Adds bounded `notice event=queued/evicted` traces with source, priority and display duration.

## Version 2.0.135

- Sets Alt as the default modifier for forage and animal corpse shortcuts, matching the tested chord that avoids the reported Ctrl interaction conflict. Existing ModOptions selections remain user-controlled.
- Routes close forage pins through vanilla `ISForageIcon:doForage` and `luautils.walkAdj`, removing the custom action path that skipped adjacency validation and could start then stop without completing. DebugLog now records the adjacency result and the first/failed `ISForageAction:isValid` result.

## Version 2.0.133

- Keeps camera gesture strokes visible while Ctrl is held, even before classification, and leaves an unrecognized trace briefly on screen for feedback.
- Accepts deliberately slower strokes without a one-second cutoff, gives the follow-up attack click one second, and logs capture duration with the classification result.

## Version 2.0.132

- Adds a bounded butchering trace that records whether the weapon restore hook loads, the primary and secondary items with IDs and containers, queue additions, and isValid/start/perform/complete/stop results for butcher and equip actions. It records actual hand state after each stage so a queued restoration is not mistaken for a completed one.

## Version 2.0.131

- Adds a read-only, bounded trace around Viewpoint's camera handover compositor. It records the OpenGL viewport, scissor box, draw framebuffer, blend state, and screen/offscreen dimensions before and after composition. It samples at most once every 5 seconds, for at most 120 samples, and does not change rendering state.

## Version 2.0.130

- Restores the weapon that was in the primary hand after vanilla queues an animal butchering action. The restore is queued only when `ISButcherAnimal` was actually added, and the log records the item and safe fallback.
- Adds bounded `graphics.apply` entry/exit traces with settings-window visibility, elapsed time, return state, and Java failure type. A missing Viewpoint state is logged as unavailable.

## Version 2.0.129

- Adds bounded DebugLog traces for accepted and modifier-rejected Ctrl+D/Ctrl+G input, animal-corpse search and projection distances, forage-pin rejection reasons, action queue results, and forage action lifecycle. This build is diagnostic; it does not claim to correct the intermittent close-action failure.

## Version 2.0.128

- Adds an independent, per-area height control for Viewpoint's projected floor arrows. It applies live, saves with each area anchor, and stays separate from the forage pin height.

## Version 2.0.127

- Preserves an explicit destination chosen in the vanilla forage-icon submenu, including the main inventory when a different backpack is selected in the inventory pane. Direct forage clicks still inherit the selected pane container.
- Adds `Put in container` destination choices to native Viewpoint interactions for forage loot, butchering, bones, corpse pickup, and ground pickup. The selected container is applied before the original action callback runs.

## Version 2.0.126

- Colors unclassified downward trait arrows red while preserving trait-specific semantic colors and the existing sleep-trait direction rules. Bounded `generic-trait-arrow` DebugLog entries identify the trait and applied direction color.

## Version 2.0.125

- Adds only `Base.Dung_Rat` world-object icons to Viewpoint's native 3D forage-pin provider. The shortcut could already target the ground item through `worldObjectIcons`, while Viewpoint's pin provider only serialized `activeIcons`; unrelated floor objects remain excluded. Bounded DebugLog traces record bridge installation, appended pin coordinates/state, empty results, or fallback.

## Version 2.0.124

- Makes the fixed Halo notification overlay follow vanilla `Toggle UI`: inventory-destination and trait notices hide with the HUD and return only while still active. Notifications expire during hidden-HUD time; bounded DebugLog traces record HUD state and overlay visibility.

## Version 2.0.123

- Scans registered timed-action queues instead of relying on a single Java-character table key. Repeated Ctrl+D and bone shortcuts now match the queued player and corpse by player number and stable corpse ID; Ctrl+G matches the same active forage pin across registered queues. Bounded lifecycle traces distinguish a forage action that only starts and plays its sound from one that completes or stops.
- Moves the animal corpse prompt farther above the target so the action rows clear Viewpoint's native tree-search menu.

## Version 2.0.122

- Shows `Necesitas dormir menos` or `Necesitas dormir mÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡s` according to the resulting Insomne/DormilÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n change in Spanish and English. Sleep trait arrows consistently point up in green for beneficial changes and down in red for harmful changes; bounded DebugLog traces report the input direction, resulting sleep need, effect, color and translation source.

- Scales the floating corpse loot panel's rows, icons and text, and includes the scaled rows in the panel's content height so growing loot panels do not clip items. Bounded DebugLog entries record the selected scale and the font, row and tile dimensions before and after scaling.
- Adds separate animal corpse shortcut modifier and wear indicator selectors. The corpse panel can show its existing colored wear bar or a frame in the same wear color. Renames the native forage settings section to `Hallazgos con pin de rebusqueda`.
- Connects combat gesture capture to Project Zomboid and ZombieBuddy through an exposed Java bridge and records bounded stroke, classification and attack-selection diagnostics.

## Version 2.0.120

- Prevents repeated Ctrl+butcher or Ctrl+bones input from calling vanilla `walkAdj` again while that same action is queued for the same animal. Since `walkAdj` clears the current timed-action queue, retries could restart the action before completion. Moves the animal prompt upward to keep its action rows clear of the native Viewpoint tree menu.

## Version 2.0.119

- Prevents the modifier-key hook from querying `GameKeyboard.isKeyDownRaw` with Project Zomboid's unsupported key sentinel `10000`. Out-of-range binding codes preserve the original base-key decision and emit one bounded fallback diagnostic.

## Version 2.0.118

- Fixes a Viewpoint crash while drawing 3D forage arrows. ZombieBuddy injects the camera projection hook into `viewpoint.interact.ForageFinds`, so the transformed caller needs public access to the one-time warning flag. Projection failures now reach the existing bounded fallback diagnostic instead of disabling Viewpoint with `IllegalAccessError`.

## Version 2.0.117

- Removes TextureFix (Viewpoint)'s F10 scan callback from Project Zomboid's Java event registry before installing the bounded local replacement. The Lua event table exposes only `Add` and `Remove`, so the earlier 2.0.113 lookup through `event.callbacks` left the Workshop callback active. The local replacement avoids the Kahlua `getSimpleName` failure and logs the number of callbacks removed.

## Version 2.0.116

- Keeps fire-lighting tinder, kindle, and petrol transfers in the character's root inventory while their vanilla actions are queued. The selected-backpack routing no longer sends an ingredient into a nested bag that `ISLightFromLiterature` rejects on the first attempt. Bounded DebugLog traces record the callback, item type, and source container.

## Version 2.0.115

- Uses the animal corpse currently shown in the Viewpoint prompt if a fresh camera projection fails during the shortcut press. Bounded traces record the configured modifier, selected target, vanilla `walkAdj` result, and whether the expected butcher, bones, or corpse pickup action entered the queue.

## Version 2.0.114

- Opens native forage pin height calibration with F6 or Ctrl+F6 through a local Java bridge to Viewpoint's tuning fields. The bridge retries while Viewpoint loads and writes one bounded diagnostic when unavailable.
- Lets Ctrl+G collect a seen forage pin directly when Jill is already within 1.5 tiles and the vanilla forage action is valid there. Farther pins keep vanilla's `walkAdj` route. Bounded DebugLog traces record whether the forage action entered the queue.

## Version 2.0.113

- Adds a bounded local replacement for TextureFix (Viewpoint)'s broken F10 object scan. Version 2.0.117 fixes removal of the original Workshop callback; the replacement uses `getObjectName()` and sprite names, caps output at 64 objects, and logs failures only once.

## Version 2.0.112

- Records Ctrl/Alt/Shift left/right key transitions and logs each suppressed base-key binding once per physical press, including held modifier values and the binding's required modifiers. These bounded DebugLog entries help diagnose modifier shortcuts without logging every keyboard poll.

## Version 2.0.111

- Repairs Ctrl-drawn combat gesture selection. Vanilla `CombatManager.pressedAttack()` chooses from `WeaponType.getPossibleAttack()` through `WeightedList.getRandom()`; the prototype treated that weighted list as if it had `size()` and `get()`, so it rejected every gesture. The local patch temporarily narrows the vanilla choices to the gesture variant for the next click, then restores the original list.
- Uses Viewpoint availability for gesture sampling in first and third person. The stroke overlay can draw with a solid-dot fallback if the white texture is unavailable, and the DebugLog records recognition, arming, and vanilla fallback details.
- Fixes a startup `IllegalAccessError` in the strict modifier-key patch: the injected hook in `zombie.core.Core` calls `StrictModifierKeyBindings.isDown`, so that helper is public in the packaged 2.0.111 Java archive.

## Version 2.0.104

- Detects Ctrl+Shift+Delete directly on key start/press using the event's Delete key, so the shortcut does not depend on the Delete key still appearing held during the callback. The held-key polling remains as a fallback.

## Version 2.0.103

- Fixes Viewpoint native-tooltip pickup of ground logs, branches, and stones. The selected-container resolver compared the selected pane with `page.inventory`, but Build 42 updates both to the selected bag; it therefore mistook that bag for the root inventory. The resolver now compares against the character's actual root inventory. Items go to the selected bag first, overflow falls back per item to the main inventory, and a Halo explains why.

## Version 2.0.102

- Draws trait-change direction with a filled up/down triangle, matching the compact direction marker used by skill level-up notices. Trait notices keep their positive or negative colors.

## Version 2.0.101

- Removes the redundant Jill appearance renderer adapter. MirageWardrobe already cleans detached render snapshots according to its saved options; the extra adapter ignored those options and also altered the live HumanVisual during texture capture.

## Version 2.0.100

- Routes Viewpoint floor and forage pickups to the selected backpack when the native menu initially supplies the main inventory as its destination.
- Keeps the Viewpoint search-fog option labels and help text in Spanish even when a translation key is not resolved during page creation.
- Brightens native 3D raindrop tint from the base rain color when ClimateManager reports strong daylight; the adjustment is skipped at night and leaves the native tint values untouched.

## Version 2.0.99

- Sets native search fog intensity to 0.9 by default and expands its slider to 2.0. Values above 1 strengthen the fog opacity without changing the search radius.
- Translates the fog styles as `Oscuridad` and `Neblina`.

## Version 2.0.98

- Uses the native `ArrowUp` texture with the green `+1` text for skill level-ups, without a redundant skill icon. XP notices use the Carpentry icon for Woodwork and the B42 DumbBell item icon for Strength.

## Version 2.0.97

- Preflights Viewpoint floating-loot single-item and take-all actions. When the selected backpack cannot hold the pickup, it opens the alternate-destination menu instead of silently moving the item to the main inventory.

## Version 2.0.96

- Passes formatted arguments to the translator for item destination Halo notes, avoiding missing-argument warnings and preserving the item and destination names.
- Exposes the floor-destination Halo helper so animal-yield outputs can report each item's actual destination.

## Version 2.0.95

- Adds Mod Options sliders for the floating corpse-loot panel zoom and item wear marker size. Panel zoom also enlarges text and icons.

## Version 2.0.94

- The native search `Dark` depth layer now uses black instead of Viewpoint's gray scene-fog color. `Mist` keeps the scene color. The Spanish Mod Options page is titled `Ajustes de rebusqueda Viewpoint`.
- Butchered animal items now show a Halo with each item's backpack or floor destination.

## Version 2.0.93

- Adds aimed prompts and configurable keys for butchering, picking up animal corpses, and extracting bones from animal skeletons in Viewpoint. Bone extraction calls the vanilla `AnimalContextMenu.onGetAnimalBones` action; butchered items go to the selected backpack, and items that do not fit are dropped on the floor.

## Version 2.0.92

- The native forage height panel now opens with configurable F6 by default, with `Ctrl+Shift+Delete` retained. It uses Viewpoint's public tuning fields even when the Lua forage projection API is unavailable.

## Version 2.0.91

- Translates observed native and Workshop timed actions through the local Spanish overlay instead of showing their internal English class names.
- Adds Spanish labels for entering and exiting vehicles, changing seats, engine and door controls, windows, trailers, washing, and fuel transfers.
- Keeps the native forage pickup prompt synchronized with Viewpoint's projected pin and shows its key hint and identified item name above it.

## Version 2.0.90

- Routes custom progress, XP, level-up, and destination Halo text through the Spanish translation overlay. AutoMoveTo cursor travel now uses its localized action label.

## Version 2.0.89

- Translates the Viewpoint "Zombies nearby - slowing down" Halo notice into Spanish even when the custom translation key is not available at hook time.

## Version 2.0.88

- Adds context-matched vanilla B42 icons to XP and level-up notes, item destination notes, and recognized trait notices. Skill icons map to the closest matching B42 activity; unrecognized perks use the B42 skill-progress tile. Generic notices without a clear visual meaning stay text-only.

## Version 2.0.87

- Colors level-up text and its direction arrow green. Trait changes use the native arrow direction as a graphic shape instead of `+`/`-` text; beneficial traits are green and harmful traits pink-red, with matching arrow color.

## Version 2.0.86

- Shows one Halo note after each successful ground pickup, native forage pickup with G, or fish catch. Each note names the item and its actual destination, such as the selected backpack or main inventory; the catch note appears after vanilla fishing bookkeeping and any selected-backpack move.

## Version 2.0.85

- Routes vanilla `ISGrabItemAction` ground pickups, including stones, branches, and twigs, into the selected backpack when the item is allowed and fits. The destination is set on the timed action before it validates or queues; if it does not fit, the main inventory remains the destination. Caught fish use the same priority after vanilla catch bookkeeping.

## Version 2.0.84

- Replaces Viewpoint 0.1.7's thin condition strip in inventory-list rows with a compact square while preserving its wear colors and selection behavior, including floating corpse-loot lists.

## Version 2.0.83

- Centers the configured pickup key label above the native 3D forage pin targeted by the crosshair, with a small gap and screen-edge clamping.

## Version 2.0.82

- Shows the configured pickup key in a small label beside the native 3D forage pin targeted by the crosshair. The prompt uses the same pin selection and key binding as pickup, and hides when no eligible pin is aimed.

## Version 2.0.81

- Ports Viewpoint Foraging's default level-based search-bubble formula: the visible radius grows from the search minimum to maximum with Foraging level, applies profession/trait bonuses and visibility effects, and lets stacked penalties shrink it only to half of the level-based radius. It does not change the game's actual detection radius, search penalties, or item rolls. If manager modifiers are unavailable, it falls back to the exact game radius.

## Version 2.0.80

- Ports Viewpoint Foraging's separate circular depth-buffer fog renderer into this local fix.
  It draws a round search-radius layer over Viewpoint's 3D scene and reads the active Viewpoint
  depth/projection data, including the Iris path used by shader packs. The new `Round depth fog
  layer` option defaults on; turn it off to keep only Viewpoint's built-in fog. Viewpoint
  Foraging itself remains optional and is not enabled by this port.
- Keeps the fog layer tied to the existing native search-mode state, radius, style, intensity,
  and feather settings. Local compile and archive checks passed; Jill runtime behavior still
  needs confirmation.

## Version 2.0.79

- Retargets the assignable forage key to the closest seen native 3D search pin around
  the screen centre, using Viewpoint's own camera projection. Pressing the key delegates to the
  pin's normal `ISForageIcon` pickup callback; it does not enable Viewpoint Foraging.
- Uses the addon's former targeting limits as defaults: within 110 screen pixels and 12 tiles.

## Version 2.0.78

- Adds local controls for native search fog: enable/disable, Dark or Mist style, intensity,
  and edge feather. These options feed the existing Viewpoint fog bridge without enabling
  Viewpoint Foraging.

## Version 2.0.77

- Adds an assignable key in the local fix options to pick up the identified native forage pin
  under the cursor through the vanilla `ISForageIcon` action.
- Labels the fog and search-pin bridges as Viewpoint 0.1.7 native API integrations; the separate
  Viewpoint Foraging addon remains optional and is not needed for these functions.

## Version 2.0.76

- Fixes the 2.0.75 guard crash by exposing all injected helper state/methods to Viewpoint's package; the DebugLog showed an IllegalAccessError at the first game tick.

## Version 2.0.75

- Adds a null-slot guard for Viewpoint's zombie skeleton batch; if a batch is incomplete, the local patch clears it so animation falls back to the game's normal path.

## Version 2.0.74

- Fixes Viewpoint disabling its settings window when `SettingsPages` opens. The `@Patch` entry and exit advice now call public bridge methods, keeping private state access inside the patch class.

## Version 2.0.73

- Adds a temporary diagnostic hook around the Lua compiler. If parsing a script throws, it prints the active source path and chunk basename to `DebugLog.txt`; it does not suppress or alter the error.

## Version 2.0.72

- Adds a local Viewpoint model-pack provider for `IsoCarBatteryCharger`. It selects an empty or battery-connected 3D model from the charger's live battery state; the isometric sprite and the Viewpoint Workshop files remain untouched.
- Fixes the battery-charger texture guard advice so ZombieBuddy can apply it. The previous hook put `@Patch.Return` on `OnEnter`; the DebugLog showed ZombieBuddy rejecting it, which left the original null-sprite crash unguarded. The entry hook now skips `getTexture()` when the charger has no sprite, naturally returning null for the reference type.

## Version 2.0.70

- The Jill appearance adapter now respects MirageWardrobe's saved Clean Appearance state and per-option settings. Its renderer cleanup runs only while the setting is enabled, so the wardrobe can read, toggle, and verify the setting without showing the change-failed message.

## Version 2.0.69

- Prevents a Viewpoint battery charger menu error when `IsoCarBatteryCharger.chargerSprite` is null. The Java getter returns a null texture in that case, allowing the vanilla menu to omit only its icon and continue building the charger's actions.

## Version 2.0.68

- Fixes an `IllegalAccessError` that disabled Viewpoint's settings window: helper methods used by injected settings-page hooks are now public across the Viewpoint package boundary.

## Version 2.0.67

- Localizes Viewpoint settings page titles, descriptions, section captions, subtab labels, and window button tooltips through the Spanish catalog. Page widget IDs remain unchanged: title hooks translate only the visible read, and tab IDs use page plus index while the label array is translated. Top-level header literals drawn directly through native ImGui calls remain outside these hooks.

## Version 2.0.66

- Adds a Jill-only appearance adapter for MirageWardrobe. Render snapshots use detached, dry clothing copies with blood, dirt, holes, and patches removed; the real worn items and character visual values remain available to gameplay. The patch is ordered after MirageWardrobe42. Runtime validation in Jill is pending.

## Version 2.0.65

- Calls Viewpoint graphics settings and movable-camera state through the existing ZombieBuddy-exposed Java bridge. The bridge resolves and caches `SettingsWindow.update` and `FreeCam.active`, so the Lua code does not depend on the unavailable `luajava.bindClass` global.

## Version 2.0.64

- Waited quietly for the Lua Java bridge during startup and movable-camera monitoring. Version 2.0.65 now uses the existing ZombieBuddy-exposed bridge instead.

## Version 2.0.63

- Detects the transition into Viewpoint's movable-camera state, not the key press itself. It closes visible unpinned windows and collapses pinned windows, including vanilla inventory pages and Inventory Tetris windows/popups. If hiding an unpinned inventory page would also close a pinned Tetris popup, that page is collapsed to preserve the pinned popup. Pin states are preserved; windows stay closed or collapsed after the camera is released.
- Uses Viewpoint's `FreeCam.active` state from its local 0.1.7-rc4 JAR. No key bindings or Workshop files are changed.

## Version 2.0.62

- Schedules Viewpoint's graphics settings initialization once on the first game tick after OnGameStart, using its regular SettingsWindow.update path. This loads the saved live properties and links the selected shader pack before the player needs to open the panel with Delete. The bridge retries for up to 120 ticks if the Java class is not ready; runtime validation in Jill is pending.

## Version 2.0.61

- Adds a local adapter for Wall Texture Fix's `WallMesher.wall` hook on Viewpoint 0.1.7, whose new `IsoGridSquare` argument shifted the addon's expected float argument. The adapter calls the addon's renderer with its original argument layout and leaves Viewpoint's renderer in control when the addon is absent or the adapter cannot run.
- Orders this patch after Wall Texture Fix and PV Map Fix. The latter remains self-disabled until its Viewpoint 0.1.7 compatibility can be verified safely.
- Does not bridge `WallMesher.back`: Wall Texture Fix `PatchBack.enter` expects six object arguments, boolean/int/boolean, five floats, and a flags array; Viewpoint 0.1.7 supplies a `HiddenFaces.Face`, three other objects, five floats, and flags. No safe one-to-one mapping is documented, so the adapter only covers `wall`.

## Version 2.0.60

- Adds Spanish action labels for the logged `ISOpenMechanicsUIAction` and `ISDetachItemHotbar` classes.

## Version 2.0.59

- Localizes the native search-fog controls and Viewpoint's menu framerate labels in Spanish.

## Version 2.0.58

- Offers the alternate destination menu for mixed Viewpoint loot batches whenever any item exceeds the selected container's capacity, while retaining items that already fit there.


> **Resumen:** paquete local de compatibilidad para Viewpoint y sus integraciones. Cada ajuste comprueba si existe la API correspondiente; las funciones que dependen de una API aÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âºn no publicada permanecen inactivas.

## Version 2.0.49

- Adds the same heap-pressure fallback to `TownPaving.join`, where six temporary float arrays caused the next OOM after the relief sweep guards ran.

## Version 2.0.48

- Extends the heap-pressure guard to `ReliefSweeps.between` and `bank`, whose scratch arrays run after `graded`. It also skips `blurred` allocations under pressure and reuses that method's input array as the fallback. This keeps the relief build from immediately moving the same OOM to the next allocation-heavy step.

## Version 2.0.47

- Fixes access to the heap guard's warning state from Viewpoint's inlined advice. The state is public so the transformed `ReliefSweeps.graded` method can use it without `IllegalAccessError`.

## Version 2.0.46

- Adds a heap-pressure guard to every `ReliefSweeps.graded` overload. Advice without argument binding avoids overload ambiguity; it skips grading below 1.5 GiB of heap headroom (scaled down for smaller heaps), leaves the incoming relief field unchanged, and logs the fallback once. Other Viewpoint features remain available; distant relief may be less graded in that session.

## Version 2.0.44

- Dibuja todos los Halo Notes del parche detras de ventanas, inventarios y tooltips, con texto compacto del mismo tamano que la etiqueta de la barra de progreso.

## ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â°ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¸ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â§ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â­ En esta pÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡gina

- [Cambios recientes](#version-2065)
- [Barra de progreso](#barra-de-progreso-2036)
- [RebÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âºsqueda, pines y neblina](#neblina-del-radio-de-rebÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âºsqueda-integrada)
- [ProtecciÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n del menÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âº del mundo](#objetos-sin-nombre-de-sprite-en-el-menÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âº-del-mundo)
- [Funciones del paquete](#halo-de-subida-de-habilidad-y-colores-de-rasgos)
- [Historial de versiones](#cambios-de-202025)


## Equipar desde cadÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡ver

- Mantiene las armas tomadas de cadÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡veres en el inventario principal durante la transferencia para que `ISEquipWeaponAction:isValid()` las encuentre antes de equiparlas; no las desvÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â­a a la mochila seleccionada.

## Version 2.0.42

- El zoom conjunto de pin, circulo e icono es global en toda la rebusqueda, haya anclas guardadas o no. Aplicar un cambio actualiza todas las zonas en la sesion; Guardar aqui lo conserva en `Zomboid/Lua`. Las anclas solo determinan la altura por ubicacion. Los archivos antiguos sin una linea global migran el ultimo zoom guardado.

## Version 2.0.41

- La barra naranja lee la cola temporizada vanilla de B42, se coloca al 57% de la altura de pantalla y no consulta el estado de Viewpoint ni depende de ViewpointUI. Chila confirmo que queda alineada con la barra vanilla y que esta ultima se oculta.
- Cada tipo de accion visto en la cola deja una linea `[ACTIVATION]` en `DebugLog.txt`, una sola vez por sesion. La linea incluye clase, modo, si quedo cubierta por la barra custom, etiqueta usada, si la etiqueta es especifica y los flags vanilla originales; sirve para encontrar clases nuevas y completar sus textos.

## VersiÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n 2.0.36

## Barra de progreso 2.0.36

- Elimina la dependencia de `Controller` y `Executor` de ViewpointUI para la barra de progreso.
- No consulta `Viewpoint.Loot.viewOn()` ni necesita que ViewpointUI este activo. Lee `ISTimedActionQueue` y dibuja el overlay local sin depender del estado de Workshop.
- Sigue las acciones temporizadas mediante `ISTimedActionQueue`, toma la etiqueta de sus metadatos o tipo y usa `OnPostUIDraw` si UIManager omite el render de la barra naranja. Solo oculta la barra vanilla despuÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â©s de dibujar la personalizada. Incluye la rebÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âºsqueda porque vanilla desactiva su barra para `ISForageAction`.
- La barra local no modifica archivos de Workshop. Las demas compatibilidades opcionales siguen disponibles cuando sus respectivos mods estan activos.

## Barra de progreso

- 2.0.34 synchronizes the custom overlay's Lua visibility flag with its Java UI
  element. Version 2.0.33 changed only Java visibility; the overlay renderer
  still returned early because `self.visible` remained false.

## RecolecciÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n de cristales sin Isometric No More

- Keeps the Viewpoint broken-glass action labeled `Juntar cristales rotos` and
  prioritizes the functional pickup action, removing duplicate pickup entries.
- The Viewpoint core action hook works without Isometric No More. The optional
  Viewpoint UI registry hook installs only when that API is present.
- The existing glass destination hook sends picked-up glass to the selected
  inventory when the native moveable pickup callback creates it.
- Accessible Actions already handles recipe completion and queued thread batches;
  Animal Balance already routes animal products to the selected container or floor.

## Neblina del radio de rebÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âºsqueda integrada

- Ports the Workshop search fog behavior into this patch's Java bridge. When Viewpoint's
  integrated `ViewpointForage.found` API and search mode are active, it narrows the frame's
  depth-fog start/end to the live `ISSearchManager` radius and fades the vanilla 2D overlay.
- The fog radius eases between updates; the fog color and desaturation use the active search
  overlay values. The patch has its own guarded renderer hook and does not require enabling the
  separate Viewpoint Foraging mod.
- `Options > Mods > ChilaSeda Viewpoint Fix` includes an enable toggle, `Dark`/`Mist` style,
  intensity slider from 0 to 1, and edge feather slider. These adjust native search fog without
  changing the manual pin zoom.
- The bridge and options use Viewpoint 0.1.7's native `ViewpointForage.found` API; the separate
  Viewpoint Foraging addon is not required or activated. Minecraft shader-pack radius overlays
  still need a separate depth-buffer layer; the addon source that implements it is not installed
  in this workspace.

## Recoleccion de hallazgos nativos por tecla

- `Options > Mods > ChilaSeda Viewpoint Fix` includes an assignable `Pick up aimed find` key
  (default G). During native search mode, aim the cursor at a visible, identified forage pin and
  press the key. The patch calls the vanilla `ISForageIcon` double-click path, which queues the
  normal `ISForageAction`, validates container space and walks to the find as usual.
- This binding reads only native `ISSearchManager.forageIcons`; it does not load or require
  `ViewpointForaging/VPF_Core`, nor does it change vanilla collection behavior when the key is not
  pressed. Runtime confirmation in Jill is pending.

## CalibraciÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n de la rebÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âºsqueda integrada

- The calibration panel opens with a configurable key in `Options > Mods > ChilaSeda Viewpoint Fix`
  (F6 by default); `Ctrl+Shift+Delete` remains available as a shortcut.
- Applies saved area height offsets to the native `findPinUp` tuning and visual zoom to
  `findPinHeight`. The current native renderer uses one scale for the pin and item image, so the
  panel's pin, circle, and icon zoom values are averaged into that shared scale.
- The panel requires Viewpoint's public `Tuning` fields, but does not require the Lua
  `ViewpointForage.found` API. When that API is available, the Java projection bridge also corrects
  the arrow orientation; otherwise Viewpoint keeps drawing its native arrow while the height and
  scale controls still apply.
- Uses Viewpoint's own relief lift; it no longer requires the separate `ViewpointForaging` or
  `ViewpointRollingHills` projection hooks. The renderer orientation fix also accounts for the
  active camera shot's yaw, pitch, and roll.
- The shortcut, stored offsets, and tuning bridge are checked locally by source review only. They
  still need confirmation in Jill with the active Viewpoint release.
- Pin zoom remains the manually selected global value. The native renderer reads the shared tuning
  before drawing each frame; calibration writes only when that value changes, so routine pin draws
  do not reset the selected zoom.
- Its calibrator now has a unique Lua module name and separate config/report files from the
  Viewpoint Foraging calibrator. This prevents `require` caching and shortcut handling from
  crossing between the two patches. It does not require the `ViewpointForaging` addon ID. If the
  public `Tuning` fields are unavailable, calibration stays inactive; if only the Lua forage API is
  unavailable, height and scale calibration remain available and arrow projection stays native.

## Zoom global para pines

- Guardar aplica el zoom elegido de pin, circulo e icono a todas las anclas guardadas. La altura manual del pin se conserva por ubicacion.
- La altura de la flecha del piso es un unico valor global compartido por todas las zonas. El formato v4 guarda ese valor en la linea `global`; las configuraciones anteriores migran la altura de flecha del ancla guardada mas recientemente.

## Flechas de rebusqueda 3D de Viewpoint

- Reorients the native 3D find arrow using Viewpoint's active camera yaw/pitch and the pin's raised
  position, so the arrow follows the pin's projected direction while leaving the pin coordinates
  and marker placement unchanged. If the camera or pin data is unavailable, the native calculation
  remains as fallback.
- The Java arrow projection is gated by Viewpoint 0.1.7's native `ViewpointForage.found` API. If
  that API is absent, the patch leaves Viewpoint's original `ForageFinds.arrow` implementation
  untouched. This gate is independent of the separate Viewpoint Foraging addon ID.
- Requires Viewpoint and ZombieBuddy 2.3.4. Runtime confirmation in Jill is pending.

## Objetos sin nombre de sprite en el menÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âº del mundo

- Guards the vanilla `ISWorldObjectContextMenuLogic.fetch` call used while Viewpoint builds its
  interaction and loot menus. If the current `IsoObject` is null or has no sprite name, the patch
  skips only that object so the vanilla fetch does not throw on `spriteName.equals(...)`.
- Objects with a valid sprite continue through the original menu code. The guard logs only the first
  skipped object in a session.

## Cambios de 2.0.20

- Prevents a null sprite name on one world object from breaking Viewpoint's world interaction menu.

## Cambios de 2.0.32

- Persists the selected pin, circle, and icon zoom across all saved anchors while keeping height corrections location-specific.

## Cambios de 2.0.33

- Toggles the standalone orange progress overlay with `ISUIElement:setVisible`, updating the Java UI object that UIManager renders.

## Cambios de 2.0.36

- Adds an `OnPostUIDraw` fallback for the labeled orange overlay. Some B42/Viewpoint
  UI stacks showed the native progress bar while the registered overlay's `render`
  callback never ran; the fallback draws it once per frame and suppresses vanilla
  only after that draw. Marks foraging as a required custom-bar action because
  vanilla disables its own bar for `ISForageAction`.

## Cambios de 2.0.31

- Draws a dedicated orange progress overlay regardless of ViewpointUI HUD registration; the vanilla bar is suppressed only after the orange bar actually renders.

## Cambios de 2.0.28

- Replaces Viewpoint timed actions' native green progress bar with the labeled orange bar and
  restores each action's original progress-bar flags when Viewpoint is inactive.
- Makes the Java search-fog renderer bridge public so ZombieBuddy's `IsoCell.render` advice can
  call it without `IllegalAccessError`.

## Cambios de 2.0.19

- Ports the projected-direction correction to Viewpoint 0.1.7's native 3D foraging renderer.

## Halo de subida de habilidad y colores de rasgos

- Intercepts the native Java `HaloTextHelper` call used by `IsoGameCharacter.LevelPerk`;
  skill level-ups now appear in the fixed Viewpoint overlay instead of the vanilla halo.
- Colors the shown beneficial traits green and harmful traits pink-red, including Low Thirst,
  Slow Healer, and Prone to Illness, regardless of the direction arrow. The overlay draws direction
  arrows as graphics and applies the same semantic color to both arrow and message. Thirst, injury,
  illness, and sleep traits use their matching vanilla Moodle icons; unmatched messages do not get
  a generic decorative icon.
- Requires ZombieBuddy 2.3.4 for the narrow Java hook.
- Accessible Actions calls to `HaloTextHelper` use the same fixed notice overlay; its food-purge
  notices use the direct `showFixed` route to preserve each removed item's icon.

## Barras de progreso de transferencia

- Shows the labeled orange Viewpoint action bar in place of the native green timed-action
  bar. The original `useProgressBar` and `forceProgressBar` values are saved and restored
  when Viewpoint is inactive; the orange bar retains its Spanish action label.
- Labels Accessible Actions' timed washing and fat-combining jobs as `Lavando vendaje` and
  `Combinando grasas`; these labels are added only when those queued actions run.

## Correcciones de caracteres compatibles con Jill

- Selected-container notices use "esta" without an accent, and trait-change
  notices use `+` and `-` instead of Unicode arrows because Jill displayed those
  characters as `?`.

## Cambios de 2.0.16

- Traduce la etiqueta explÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â­cita de progreso `Remove Broken Glass` que usa el
  menÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Âº de Viewpoint UI, ademÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¡s del nombre de la acciÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³n vanilla.

## Cambios de 2.0.15

- Traduce la etiqueta de progreso de Viewpoint para apagar una fogata como
  "Apagando fogata,ÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬" whether the label comes from the action type or its text.

## Cambios de 2.0.14

- When the selected bag cannot accept all requested loot, stops routing overflow
  into other worn bags and opens a menu of destinations that can accept the
  remaining items. Choosing a destination updates the selected inventory; the
  player can then retry the transfer.
- Keeps partial take-all batches within the selected bag and leaves items that
  do not fit in their source container.

## Cambios de 2.0.13

- Resolves transfer destination container names from their owning item and
  localized item key before falling back to an internal type ID.
- Wraps multiline action labels into variable-height rows and reserves enough
  room for the footer so trailer options no longer overlap.
- Replaces corrupted up/down arrow text in Halo trait notices with readable
  arrows. Accepts vanilla inventory textures for food purge notices.

One local package contains the fixes for Viewpoint and its UI integration. Each
feature uses protected module loading and checks for the API it patches. The
package can load without any of these Workshop mods; a missing or incompatible
API skips only its related fix.

- **Selected loot destination:** routes Viewpoint pickups from floors and
  containers to the selected player container. If it is full, the transfer
  stops and offers only destinations with enough space; choosing one changes
  the selected inventory before the player retries.
- **Foraging pickup routing:** uses the selected container only while
  Viewpoint Foraging is active.
- **Corpse loot:** routes corpse transfers into the selected container when
  possible; refreshes cached loot after inventory changes and sorts weapons
  first, other items next, and clothing last.
- **Seated rotation:** restores manual rotation while seated.
- **Action progress:** uses the labeled orange progress bar for queued
  Viewpoint actions, with a slim 3-pixel minimum matching Chila's preferred
  screenshot reference, while keeping the native action and inventory bars visible.
- **Broken-glass pickup:** routes the animated Viewpoint glass-gather action to
  the selected container when it has room; if it cannot accept the glass, the
  item stays in the main inventory and a Halo notice explains the fallback.
- **Quick dismantling:** prioritizes movable furniture and invokes the selected
  dismantling action through Viewpoint UI.
- **Halo notices:** preserves inline item icons and directional arrows and
  displays local notices as fixed-screen subtitles. These are passive overlays
  and do not accept mouse input. Trait-change notices use a plain style and a
  vanilla B42 moodle icon, selected for thirst/sleep messages when recognizable.
- **Food purge notices:** accepts a vanilla inventory texture as an inline icon
  so Accessible Actions can show each deleted food type in its Halo notice.

## Cambios de 2.0.1

- Explicitly loads after the local Accessible Actions package so its action and
  transfer hooks compose in the profile's intended order.
- Reviewed the 2026-11-06 console and DebugLog: the Viewpoint package loaded its
  seven scripts without a Lua exception. Logged cursor warnings point to the
  separate Foraging calibration window and passive halo overlay; no proven
  Viewpoint exception was available to justify a speculative behavioral change.

## Cambios de 2.0.2

- Draws the action bar with a saturated orange fill at a real minimum thickness
  of 10 pixels. The prior code raised the widget height but ViewpointUI's own
  renderer still drew a 3-pixel fill.

## Cambios de 2.0.3

- Preserves the `QuickLoot.tick` argument order while checking for corpse loot
  content changes. The prior wrapper passed the timestamp as the entries table,
  causing `ipairs` to fail and Viewpoint UI to stop after five ticks.

## Cambios de 2.0.4

- Forces the orange labeled bar for dismantling, drinking, and animal butchering
  actions even if a mod disables the vanilla progress flag. Adds a Spanish label
  for dismantling and caps per-action diagnostics at three lines per action type.

## Cambios de 2.0.5

- Keeps Viewpoint UI's controller running if the QuickLoot hook receives malformed
  entries. It retries the supported `QuickLoot.wants` lookup, resets only the loot
  panel when the list is still invalid, and logs the condition once until recovery.

## Cambios de 2.0.6

- Styles Dynamic Traits arrow notices as framed cards and adds a reused vanilla
  moodle icon; thirst and sleep labels use their matching B42 icons.

## Cambios de 2.0.7

- Reduces the custom orange progress fill from 10 to 5 pixels so it remains
  legible without looking heavy, matching Chila's preferred screenshot reference.

## Cambios de 2.0.8

- Routes vanilla `ISPickupBrokenGlass` results after `ISMoveableSpriteProps` adds
  them directly to the main inventory, using the selected container when
  possible and showing a notice when it is full or the transfer cannot start.

## Cambios de 2.0.9

- Translates the vanilla `ISRemoveBrokenGlass` progress label and recipe labels
  for `MakeSalad` / `MakeFruitSalad`; composite "complete recipeÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€¦Ã‚Â¡ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¬" labels resolve
  their recipe name too.

`Viewpoint`, `ViewpointForaging`, `ViewpointUI`, and NeatUI integrations are
optional. `loadModAfter` supplies ordering hints when those mods are present;
none is a hard requirement. The two Viewpoint corpse-transfer wrappers are
kept together and composed in load order. Their inventory page changes are
restored after the wrapped transfer returns.

Workshop files are unchanged. The unified local mod ID is
`ChilaSeda_Fix_Viewpoint_B42`.

## Cambios de 2.0.25

- Keeps the broken-glass pickup filter available with Viewpoint core alone and
  promotes the native disassemble action for moveable objects without requiring
  ViewpointUI or Isometric No More.
- Draws the labeled orange action bar for timed actions with native progress, without checking `Viewpoint.Loot.viewOn()` or depending on ViewpointUI. The vanilla bar is suppressed only after the local orange bar renders for that action.
- Routes OSRS Experience Bar (`RUNE-EXP`) fractional XP drops through the fixed
  Halo notes overlay while leaving its own XP bar and drops intact.
- Batch crafting, selected-container transfers, and butcher output routing
  already come from active local patches and do not depend on ViewpointUI.

## Cambios de 2.0.26

- Registers the standalone pure-Viewpoint progress overlay with
  `ISUIElement:addToUIManager()` so the UI manager receives its native element
  instead of the Lua wrapper table.
- Keeps the vanilla action bar visible until the orange labeled overlay has
  actually rendered for that timed action. The pure-Viewpoint overlay updates
  on `OnTick`; if the custom widget is absent or fails to draw, the native
  progress bar remains available.

## Cambios de 2.0.27

- Makes the search-fog bridge entry point public so ZombieBuddy's inlined
  `IsoCell.render` advice can call it without `IllegalAccessError` every frame.

## Cambios de 2.0.30

- Does not disable an action's native progress until the orange labeled renderer
  has actually drawn that action. This keeps a visible fallback if the custom UI
  is not initialized or fails to render.
- Drives the pure-Viewpoint overlay from `OnTick` before UI rendering and logs
  the first successful custom draw so the next Jill session can verify which
  renderer is active.


---

### ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â°ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¸ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Otros enlaces de interÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â©s

- [Viewpoint UI Workshop Fixes](Documentacion/ViewpointUI_0.5.0_README.md)
- [ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â°ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¸ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚ÂÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â  Inicio del repositorio](../README.md)
- [ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â°ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¸ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â¤ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â CÃƒÆ’Ã†â€™Ãƒâ€ Ã¢â‚¬â„¢ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³mo contribuir](../CONTRIBUTING.md)
- [ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â°ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¸ÃƒÆ’Ã¢â‚¬Â¦Ãƒâ€šÃ‚Â¡ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Releases de mods](../docs/releases/README.md)


## 2.0.52 - Fishing cursor retention

While the native FishingState is active, the local fix marks the active fishing interaction as a temporary Viewpoint QOL device state so its existing cursor-unlock path does not recapture the mouse. The marker clears as soon as fishing ends. The patch loads after ProjectViewpointQOL when that mod is installed.


## 2.0.53 - Fishing action labels

Adds named orange progress labels for the vanilla BBQ add-fuel and extinguish actions, fish pickup, and lure attachment actions reported by Chila.


## 2.0.54 - More BBQ and fishing labels

Adds named orange progress labels for the other native fishing net, bait, chum, rod, and BBQ propane actions found in B42 source.


## 2.0.55 - Name drainable items in consolidation progress

Consolidation progress uses the destination item name, such as Consolidando Hilo, rather than calling every drainable item a liquid.

## 2.0.56 - Keep vanilla selected-container pickup routing available

The selected-container patch no longer exits when the optional `Viewpoint_Loot` API is absent. Vanilla inventory transfers from floor items still route through the selected-container hook; Viewpoint-specific hooks remain conditional on their API.


## 2.0.57 - Name the consolidation destination

The consolidation progress label now uses intoItem:getName() first, with the consumed item name as a fallback. This identifies the object being consolidated, including thread and other non-liquid items.


## 2.0.105 - Require Ctrl for forage and animal actions

Native Viewpoint forage pickup now requires Ctrl plus its configured key (G by default). Animal butchering, bone extraction, and corpse or skeleton pickup also require Ctrl plus their configured keys. The on-screen prompts and Mod Options help identify the modifier; existing key choices remain configurable.


## 2.0.107 - Use Ctrl gestures before the attack click

Hold Ctrl while moving the camera to draw a gesture, then click to attack (the click can happen before releasing Ctrl). The stroke is drawn live and can be made at a deliberate pace; the matching vanilla-supported melee variant is consumed by that attack only. A right-to-left stroke requests a swing, a downward stroke an overhead attack, an ascending diagonal an uppercut or swing, and a curved ascending C requests a floor attack when allowed by the held weapon. Without a compatible gesture, vanilla combat remains in control.


## 2.0.106 - Add camera gesture melee prototype

Initial prototype, superseded by 2.0.107: the detector required holding right mouse while drawing. No runtime confirmation was recorded for that input scheme.


## 2.0.108 - Avoid the vanilla H panel shortcut for animal bones

The first local workaround moved the bone key to F8 because base H shortcuts still fired with Ctrl held. Version 2.0.110 restores H and corrects the shared input dispatch so modifiers form strict chords.


## 2.0.109 - Configure modifiers for Viewpoint action shortcuts

Mod Options now lets the player choose Ctrl, Alt, Shift, or combinations of these modifiers for native forage pickup and animal corpse actions. Each action keeps its own configurable base key, and the on-screen prompts show the selected chord. The default remains Ctrl.


## 2.0.110 - Treat modifier shortcuts as strict chords

The game now suppresses an unmodified key binding whenever its base key is pressed with Ctrl, Alt, or Shift. The custom chord action runs on key-down and consumes the matching key-up event, so `Ctrl+H` can collect bones without opening the Health panel or Hunter Expansion info. The default bone key is H again.


## 2.0.170 - Focus diagnostics on Mirage world appearance

The shared diagnostic focus flag silences the old inventory-preview trace, Viewpoint carry-weight diagnostics, and unrelated Audit Suite diagnostic output/scans. The temporary Mirage wardrobe trace from 2.0.169 was removed in 2.0.172 after it caused repeated read errors and severe lag. Error Magnifier remains enabled. Set `ChilaSedaDiagnosticTraceFocusMode = false` in `media/lua/shared/ChilaSeda_DiagnosticTraceFocus_B42.lua` and restart Project Zomboid to restore the silenced diagnostics.

## Build 42.23 Viewpoint building events

The local override for Viewpoint_Build.lua uses OnDoTileBuilding_Keyboard and OnDoTileBuilding_Joypad when the removed OnDoTileBuilding2 event is absent. It retains the old event path for earlier builds. Runtime marker: [ViewpointBuildB42.23] event-route=split keyboard=true joypad=true. Disable TRACE_BUILD_EVENT after Chila confirms the build cursor works.

## Viewpoint target model footprints

Version 2.0.239 extends Viewpoint's world-object pick across the model bounds and every tile in a sprite grid, measuring model footprint on the horizontal X/Y plane and retaining Viewpoint's selected object whenever its footprint already covers the reticle. Short miss caches avoid repeating the 11-by-11 scan every frame, and cached targets are rechecked against the current reticle point. Animal corpse targeting also uses animal size and loaded model bounds for both the body picker and the screen-space butchering prompt. The battery charger menu checks the tile under the reticle and its immediate footprint neighbors; tent menu construction keeps the complete sprite-grid group. Bounded runtime markers are `[ChilaSeda_ViewpointModelFootprint]`, `[ChilaSeda_ViewpointAnimalBodyFootprint]`, and `[ChilaSeda_ViewpointBatteryCharger]`.

## Vehicle fuel menu guard

Version 2.0.242 hides the vehicle siphon option when the tank is empty and rechecks fuel immediately before the timed action is queued. If the fuel amount API is unavailable, vanilla behavior is preserved and a bounded fallback trace is recorded. Marker: [ChilaSeda_ViewpointVehicleFuel].

## Moveable placement preview

Version 2.0.242 restores the orientation ring and arrow during Viewpoint placement and creates the sprite-grid ghost if the native preview is empty. The prompt uses the configured Rotate Building key and Shift plus that key for the reverse turn. Validate the bag ghost, arrow direction and both turns together in Jill.


## Halo Notes for Callouts and climb refusals

Version 2.0.242 routes the local shout key, radial shout emote and D-pad shout Callout text into Halo Notes. Kinetics Parkour's overweight climb refusal is translated to clear Spanish before it is queued. Blocked-eating and level-4 fullness notices remain routed through the same overlay. Runtime markers: [ChilaSeda_ViewpointHaloNotifications] and [ChilaSeda_ViewpointFoodFullHalo].

## Forage pickup prompt performance

Version 2.0.245 refreshes the projected native forage pickup prompt every 100 ms instead of every 16 ms, avoiding a full scan and camera projection of forage icons at render rate. Pressing the pickup key still calculates the aimed pin immediately, so only the visual prompt can lag during camera movement by up to 100 ms.

## Square minimap after live sandbox changes

Version 2.0.244 keeps a bounded OnTick check until AllowMiniMap is enabled and the saved MiniMap.StartVisible preference requests the square minimap. It initializes the missing player UI once and leaves an existing hidden minimap alone. Marker: [ChilaSeda_ViewpointMinimapVisibility].

## Companion Dogs menus in Viewpoint

Version 2.0.276 dispatches the game's `OnClickedAnimalForContext` event after Viewpoint builds a context menu for a targeted Companion Dogs dog. This lets Companion Dogs and vanilla animal handlers add their normal options to the floating Viewpoint menu. The bridge ignores non-dog targets, deduplicates the target list, preserves Viewpoint's original build results, and records at most 16 diagnostic lines under `[ChilaSeda_ViewpointCompanionDogs]`. Disable `ChilaSedaViewpointCompanionDogsTraceEnabled` after runtime confirmation.

## Toggle UI with a nearby Companion Dog

Version 2.0.277 gives the configured Toggle UI key priority over the animal radial shortcut when a Companion Dogs animal is the nearby interaction target and no vehicle is available. It suppresses the radial menu on key start, toggles the HUD on key release, and keeps vanilla handling for other animals and vehicles. Runtime markers: `[ChilaSeda_ViewpointCompanionDogHudToggle]`; disable `ChilaSedaViewpointCompanionDogHudToggleTraceEnabled` after confirmation.

## 2.0.247 - Separate fridge and freezer power

On appliances with both `fridge` and `freezer` containers, the context menu exposes independent plug/unplug actions. Their power states are saved in the appliance ModData and transmitted with `transmitModData`; other appliances retain the vanilla action. The Java diagnostic logs each compartment power state once, bounded to 24 unique states. Marker: `[ChilaSeda_ViewpointFridgePower]`.


## Square minimap after live sandbox changes

Version 2.0.244 keeps a bounded OnTick check until AllowMiniMap is enabled and the saved MiniMap.StartVisible preference requests the square minimap. It initializes the missing player UI once and leaves an existing hidden minimap alone. Marker: [ChilaSeda_ViewpointMinimapVisibility].

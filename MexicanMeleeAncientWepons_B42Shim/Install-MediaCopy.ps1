$ErrorActionPreference = 'Stop'

$shimRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$modsRoot = 'J:\SteamLibrary\steamapps\workshop\content\108600\2861943662\mods'
$workshopRoot = $null

if (-not (Test-Path -LiteralPath $modsRoot -PathType Container)) {
	throw "Workshop mod directory not found: $modsRoot"
}

foreach ($candidate in Get-ChildItem -LiteralPath $modsRoot -Directory) {
	$info = Join-Path $candidate.FullName 'mod.info'
	if ((Test-Path -LiteralPath $info -PathType Leaf) -and
		(Select-String -LiteralPath $info -Pattern '^id=MexicanMeleeAncientWepons$' -Quiet)) {
		$workshopRoot = (Resolve-Path -LiteralPath $candidate.FullName).Path
		break
	}
}

if (-not $workshopRoot) {
	throw "Workshop ID MexicanMeleeAncientWepons was not found below: $modsRoot"
}

$sourceMedia = Join-Path $workshopRoot 'media'
$commonRoot = Join-Path $shimRoot 'common'
$destination = Join-Path $commonRoot 'media'
$stage = Join-Path $commonRoot '.mexican-media-stage'
$ownerMarker = Join-Path $commonRoot '.mexican-media-copy-owner'
$patchScripts = Join-Path (Split-Path -Parent $shimRoot) 'ChilaSeda_MexicanMeleeAncientWepons_B42\42\media\scripts'
$patchClothing = Join-Path (Split-Path -Parent $shimRoot) 'ChilaSeda_MexicanMeleeAncientWepons_B42\42\media\clothing'
$patchModels = Join-Path (Split-Path -Parent $shimRoot) 'ChilaSeda_MexicanMeleeAncientWepons_B42\42\media\models_x'
$scriptOverrides = @(
	'MexicanMeleeAncientWepons_recetas.txt',
	'MexicanMeleeAncientWepons_reparado.txt',
	'MexicanMeleeAncientWepons_armas.txt',
	'MexicanMeleeAncientWepons_modelos.txt',
	'MexicanMeleeAncientWepons_items.txt',
	'MexicanMeleeAncientWepons_literature.txt',
	'clothing\MexicanMeleeAncientWepons_clothing_hats.txt',
	'clothing\MexicanMeleeAncientWepons_clothing_shoes.txt',
	'clothing\MexicanMeleeAncientWepons_clothing_suits.txt'
)
$clothingOverrides = @('clothing.xml')
$modelOverrides = @(
	'weapons\1handed\armamaya.x',
	'weapons\1handed\cuchillotecpal.x',
	'weapons\1handed\hachadesilex.x',
	'weapons\1handed\hachaobsidiana.x',
	'weapons\1handed\macuahitultdemano.x',
	'weapons\2handed\bateconobsidiana.x',
	'weapons\2handed\bateconsilex.x',
	'weapons\2handed\espadamacuahuitl.x',
	'weapons\2handed\espadaezilacatzin.x',
	'weapons\2handed\lanzateputzopilli.x'
)
$luaCompatibilityPatches = @(
	@{
		RelativePath = 'lua/shared/Foraging/MexicanMeleeAncientWepons_forageDefinitions.lua'
		Marker = 'if not forageDefaultDefs.defaultItemDef.itemHands then'
		Replacement = @'
forageDefaultDefs = forageDefaultDefs or forageSystem.defaultDefinitions
forageCategories = forageCategories or forageSystem.categoryDefinitions
forageDefs = forageDefs or forageSystem.forageDefinitions

if forageDefaultDefs and forageDefaultDefs.defaultItemDef and not forageDefaultDefs.defaultItemDef.itemHands then
'@
	}
	@{
		RelativePath = 'lua/shared/Foraging/MexicanMeleeAncientWepons_forageDefinitions.lua'
		Marker = 'if not forageDefaultDefs.defaultItemDef.weaponHands then'
		Replacement = 'if forageDefaultDefs and forageDefaultDefs.defaultItemDef and not forageDefaultDefs.defaultItemDef.weaponHands then'
	}
	@{
		RelativePath = 'lua/server/items/MexicanMeleeAncientWepons_Distributions.lua'
		Marker = "require 'Items/ProceduralDistributions'"
		Replacement = @'
require 'Items/ProceduralDistributions'

local distributionLists = ProceduralDistributions and ProceduralDistributions.list
if distributionLists and not distributionLists.BedroomSideTable and distributionLists.BedroomSidetable then
	distributionLists.BedroomSideTable = distributionLists.BedroomSidetable
end
'@
	}
	@{
		RelativePath = 'lua/server/items/MexicanMeleeAncientWepons_Distributions.lua'
		Marker = 'MexicanMeleeAncientWepons.mazoquahololli'
		Replacement = 'MexicanMeleeAncientWepons.cuauhololli'
		ExpectedCount = 8
		RejectMarker = 'MexicanMeleeAncientWepons.mazoquahololli'
	}
	@{
		RelativePath = 'lua/server/items/MexicanMeleeAncientWepons_Distributions.lua'
		Marker = 'AttachedWeaponDefinitions.attachedWeaponCustomOutfit = {}'
		Replacement = 'AttachedWeaponDefinitions.attachedWeaponCustomOutfit = AttachedWeaponDefinitions.attachedWeaponCustomOutfit or {}'
	}
	@{
		RelativePath = 'lua/server/items/MexicanMeleeAncientWepons_Distributions.lua'
		Marker = '"UpperRight_L"'
		Replacement = '"UpperLeg_R"'
		ExpectedCount = 2
	}
	@{
		RelativePath = 'lua/server/items/MexicanMeleeAncientWepons_Distributions.lua'
		Marker = "-- random knife (low quality weapon) in the right leg`r`nAttachedWeaponDefinitions.MexicanMeleeAncientWeponsknifeLowQualityLeftLeg = {"
		Replacement = "-- random knife (low quality weapon) in the right leg`r`nAttachedWeaponDefinitions.MexicanMeleeAncientWeponsknifeLowQualityRightLeg = {"
	}
	@{
		RelativePath = 'lua/server/items/MexicanMeleeAncientWepons_Distributions.lua'
		Marker = 'AttachedWeaponDefinitions.MexicanMeleeAncientWeponsnightstick'
		Replacement = 'AttachedWeaponDefinitions.nightstick'
		ExpectedCount = 4
	}
	@{
		RelativePath = 'lua/server/items/MexicanMeleeAncientWepons_Distributions.lua'
		Marker = 'AttachedWeaponDefinitions.MexicanMeleeAncientWeponshammerBelt'
		Replacement = 'AttachedWeaponDefinitions.hammerBelt_Bandit'
	}
)

if (-not (Test-Path -LiteralPath $sourceMedia -PathType Container)) {
	throw "Workshop mod has no media directory: $sourceMedia"
}
foreach ($scriptName in $scriptOverrides) {
	$override = Join-Path $patchScripts $scriptName
	if (-not (Test-Path -LiteralPath $override -PathType Leaf)) {
		throw "Local script override not found: $override"
	}
}
foreach ($clothingName in $clothingOverrides) {
	$override = Join-Path $patchClothing $clothingName
	if (-not (Test-Path -LiteralPath $override -PathType Leaf)) {
		throw "Local clothing override not found: $override"
	}
}
foreach ($modelName in $modelOverrides) {
	$override = Join-Path $patchModels $modelName
	if (-not (Test-Path -LiteralPath $override -PathType Leaf)) {
		throw "Local model override not found: $override"
	}
}
if (Test-Path -LiteralPath $stage) {
	throw "Temporary media copy already exists; inspect before continuing: $stage"
}

New-Item -ItemType Directory -Path $commonRoot -Force | Out-Null
New-Item -ItemType Directory -Path $stage | Out-Null
try {
	Get-ChildItem -LiteralPath $sourceMedia -Force | ForEach-Object {
		Copy-Item -LiteralPath $_.FullName -Destination $stage -Recurse -Force
	}
	foreach ($scriptName in $scriptOverrides) {
		$relativeScript = Join-Path 'scripts' $scriptName
		$stagedScript = Join-Path $stage $relativeScript
		$override = Join-Path $patchScripts $scriptName
		if (-not (Test-Path -LiteralPath $stagedScript -PathType Leaf)) {
			throw "Workshop script not found in staged media: $stagedScript"
		}
		Copy-Item -LiteralPath $override -Destination $stagedScript -Force
	}
	foreach ($clothingName in $clothingOverrides) {
		$stagedClothing = Join-Path $stage (Join-Path 'clothing' $clothingName)
		$override = Join-Path $patchClothing $clothingName
		if (-not (Test-Path -LiteralPath $stagedClothing -PathType Leaf)) {
			throw "Workshop clothing metadata not found in staged media: $stagedClothing"
		}
		Copy-Item -LiteralPath $override -Destination $stagedClothing -Force
	}
	foreach ($modelName in $modelOverrides) {
		$stagedModel = Join-Path $stage (Join-Path 'models_x' $modelName)
		$override = Join-Path $patchModels $modelName
		if (-not (Test-Path -LiteralPath $stagedModel -PathType Leaf)) {
			throw "Workshop model not found in staged media: $stagedModel"
		}
		Copy-Item -LiteralPath $override -Destination $stagedModel -Force
	}
	foreach ($patch in $luaCompatibilityPatches) {
		$stagedLua = Join-Path $stage $patch.RelativePath
		if (-not (Test-Path -LiteralPath $stagedLua -PathType Leaf)) {
			throw "Workshop Lua file not found in staged media: $($patch.RelativePath)"
		}
		$text = [IO.File]::ReadAllText($stagedLua)
		$count = ([regex]::Matches($text, [regex]::Escape($patch.Marker))).Count
		$expectedCount = if ($patch.Contains('ExpectedCount')) { [int]$patch.ExpectedCount } else { 1 }
		if ($count -ne $expectedCount) {
			throw "Expected $expectedCount compatibility marker(s) in $($patch.RelativePath), found $count"
		}
		$text = $text.Replace($patch.Marker, $patch.Replacement.Trim("`r", "`n"))
		[IO.File]::WriteAllText($stagedLua, $text, [Text.UTF8Encoding]::new($false))
	}

	$sourceFiles = @(Get-ChildItem -LiteralPath $sourceMedia -Recurse -File -Force)
	$stageFiles = @(Get-ChildItem -LiteralPath $stage -Recurse -File -Force)
	if ($stageFiles.Count -ne $sourceFiles.Count) {
		throw "Staged media file count differs from Workshop: $($stageFiles.Count) vs $($sourceFiles.Count)"
	}

	if (Test-Path -LiteralPath $destination) {
		$existing = Get-Item -LiteralPath $destination -Force
		if ($existing.LinkType -eq 'Junction') {
			$expected = [IO.Path]::GetFullPath($sourceMedia).TrimEnd('\')
			$actual = [IO.Path]::GetFullPath([string]@($existing.Target)[0]).TrimEnd('\')
			if ($actual -ne $expected) {
				throw "Refusing to remove unexpected media junction: $actual"
			}
			[IO.Directory]::Delete($destination, $false)
		} elseif ($existing.PSIsContainer) {
			$commonResolved = (Resolve-Path -LiteralPath $commonRoot).Path.TrimEnd('\') + '\'
			$destinationResolved = (Resolve-Path -LiteralPath $destination).Path
			$owner = if (Test-Path -LiteralPath $ownerMarker -PathType Leaf) {
				[IO.File]::ReadAllText($ownerMarker).Trim()
			} else { '' }
			if (-not $destinationResolved.StartsWith($commonResolved, [StringComparison]::OrdinalIgnoreCase) -or
				$owner -ne 'MexicanMeleeAncientWepons') {
				throw "Refusing to replace media directory not owned by this installer: $destinationResolved"
			}
			Remove-Item -LiteralPath $destination -Recurse -Force
		} else {
			throw "Refusing to replace non-directory media path: $destination"
		}
	}

	Move-Item -LiteralPath $stage -Destination $destination
	[IO.File]::WriteAllText($ownerMarker, 'MexicanMeleeAncientWepons', [Text.UTF8Encoding]::new($false))
	$final = (Resolve-Path -LiteralPath $destination).Path
	$commonResolved = (Resolve-Path -LiteralPath $commonRoot).Path.TrimEnd('\') + '\'
	if (-not $final.StartsWith($commonResolved, [StringComparison]::OrdinalIgnoreCase)) {
		throw "Final media path escapes the shim folder: $final"
	}
	foreach ($scriptName in $scriptOverrides) {
		$finalScript = Join-Path $destination (Join-Path 'scripts' $scriptName)
		$override = Join-Path $patchScripts $scriptName
		if ((Get-FileHash -LiteralPath $finalScript -Algorithm SHA256).Hash -ne
			(Get-FileHash -LiteralPath $override -Algorithm SHA256).Hash) {
			throw "Local script override copy verification failed: $scriptName"
		}
	}
	foreach ($clothingName in $clothingOverrides) {
		$finalClothing = Join-Path $destination (Join-Path 'clothing' $clothingName)
		$override = Join-Path $patchClothing $clothingName
		if ((Get-FileHash -LiteralPath $finalClothing -Algorithm SHA256).Hash -ne
			(Get-FileHash -LiteralPath $override -Algorithm SHA256).Hash) {
			throw "Local clothing override copy verification failed: $clothingName"
		}
	}
	foreach ($modelName in $modelOverrides) {
		$finalModel = Join-Path $destination (Join-Path 'models_x' $modelName)
		$override = Join-Path $patchModels $modelName
		if ((Get-FileHash -LiteralPath $finalModel -Algorithm SHA256).Hash -ne
			(Get-FileHash -LiteralPath $override -Algorithm SHA256).Hash) {
			throw "Local model override copy verification failed: $modelName"
		}
	}
	foreach ($patch in $luaCompatibilityPatches) {
		$finalLua = Join-Path $destination $patch.RelativePath
		$finalText = [IO.File]::ReadAllText($finalLua)
		if (-not $finalText.Contains($patch.Replacement.Trim("`r", "`n"))) {
			throw "Local B42 Lua compatibility patch verification failed: $($patch.RelativePath)"
		}
		if ($patch.Contains('RejectMarker') -and $finalText.Contains($patch.RejectMarker)) {
			throw "Local B42 Lua compatibility patch left a stale item reference: $($patch.RejectMarker)"
		}
	}
	Write-Output "Copied $($stageFiles.Count) Workshop media files to $destination; applied $($scriptOverrides.Count) script overrides, $($clothingOverrides.Count) clothing overrides, $($modelOverrides.Count) model overrides, and $($luaCompatibilityPatches.Count) checked Lua compatibility edits."
} catch {
	if (Test-Path -LiteralPath $stage -PathType Container) {
		$stageResolved = (Resolve-Path -LiteralPath $stage).Path
		$commonResolved = (Resolve-Path -LiteralPath $commonRoot).Path.TrimEnd('\') + '\'
		if ($stageResolved.StartsWith($commonResolved, [StringComparison]::OrdinalIgnoreCase)) {
			Remove-Item -LiteralPath $stage -Recurse -Force
		}
	}
	throw
}

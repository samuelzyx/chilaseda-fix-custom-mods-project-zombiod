$ErrorActionPreference = 'Stop'

$shimRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$modsRoot = 'J:\SteamLibrary\steamapps\workshop\content\108600\2861943662\mods'
$targetRoot = $null

if (-not (Test-Path -LiteralPath $modsRoot -PathType Container)) {
	throw "Workshop mod directory not found: $modsRoot"
}

foreach ($candidate in Get-ChildItem -LiteralPath $modsRoot -Directory) {
	$info = Join-Path $candidate.FullName 'mod.info'
	if (-not (Test-Path -LiteralPath $info -PathType Leaf)) { continue }
	if (Select-String -LiteralPath $info -Pattern '^id=MexicanMeleeAncientWepons$' -Quiet) {
		$media = Join-Path $candidate.FullName 'media'
		if (-not (Test-Path -LiteralPath $media -PathType Container)) {
			throw "Workshop mod has no media directory: $media"
		}
		$targetRoot = (Resolve-Path -LiteralPath $media).Path
		break
	}
}

if (-not $targetRoot) {
	throw "Workshop ID MexicanMeleeAncientWepons was not found below: $modsRoot"
}

$commonRoot = Join-Path $shimRoot 'common'
$linkPath = Join-Path $commonRoot 'media'
New-Item -ItemType Directory -Path $commonRoot -Force | Out-Null

if (Test-Path -LiteralPath $linkPath) {
	$link = Get-Item -LiteralPath $linkPath -Force
	if ($link.LinkType -ne 'Junction' -or $link.Target -ne $targetRoot) {
		throw "Refusing to replace existing common/media path: $linkPath"
	}
	Write-Output "Media junction already points to $targetRoot"
	exit 0
}

New-Item -ItemType Junction -Path $linkPath -Target $targetRoot | Out-Null
$created = Get-Item -LiteralPath $linkPath -Force
if ($created.LinkType -ne 'Junction' -or $created.Target -ne $targetRoot) {
	throw "Media junction validation failed at $linkPath"
}

Write-Output "Created $linkPath -> $targetRoot"

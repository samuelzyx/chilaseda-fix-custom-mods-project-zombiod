# Mexican Ancient Armory B42 layout shim

The subscribed Workshop item `2861943662` has only a Build 41 root `mod.info` and root `media/`. Build 42 scans `42/mod.info` or `common/mod.info`, so it does not discover the Workshop ID by itself.

This local shim supplies `42/mod.info` with the original ID `MexicanMeleeAncientWepons` and links `common/media` to the subscribed Workshop `media` directory. It does not edit or copy any Workshop files. Keep `ChilaSeda_MexicanMeleeAncientWepons_B42` enabled as well; its `loadModBefore` order installs the B42 foraging bridge before this ID's shared files load.

## Install or repair the media link

Run `Install-MediaLink.ps1` from this folder. It resolves the Workshop item under `J:\SteamLibrary\steamapps\workshop\content\108600\2861943662\mods` by checking each `mod.info` for the exact ID, then creates the local `common/media` directory junction. If the target is missing or an existing link points somewhere else, the script stops without replacing it.

After the link exists, fully restart Project Zomboid and load Jill. Validate that the game recognizes the original ID, loads without Lua errors, and exposes Obsidiana/Silex foraging. The first-person and third-person models still need runtime checking.

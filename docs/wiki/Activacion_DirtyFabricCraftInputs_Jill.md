# Dirty Fabric Craft Inputs en Jill

## Parche y alcance

`ChilaSeda_DirtyFabricCraftInputs_B42` 1.0.0 carga despues de `KnoxPacks` y `TerziMasasi`. En `OnGameBoot` reconstruye las entradas de estas recetas con sus lineas originales, agregando `Base.RippedSheetsDirty` como alternativa cuando la entrada contiene `Base.RippedSheets`:

- KnoxPacks: `KnoxPacks_CraftClothPouches`.
- TerziMasasi: `TM_SewSheet`, `TM_PickThreadBench`, `TM_PracticeStitch`, `TM_RipClothingBenchCotton`, `TM_SewGhillieTop`, `TM_SewGhillieTrousers`, `TM_SummerLining`, `TM_WinterLiningSmall`, `TM_RemoveSummerLining`, `TM_RemoveWinterLining`, `TM_BraidRope` y `TM_RefurbishCotton`.

`TM_DisinfectRagsBatch` y `TM_MakeSterileCompressSet` quedan excluidas. La traza acotada `[ChilaSeda_DirtyFabricCraftInputs]` informa receta ausente, sin cambio, alternativa agregada y rollback tras error.

## Verificacion local

El contrato `ChilaSeda_DirtyFabricCraftInputs_B42/tests/dirty-fabric-inputs-contract.test.mjs` pasa 3/3, incluyendo ejecucion Kahlua que comprueba alternativas, conservacion de herramientas/ingredientes y rollback. El API usado (`ScriptManager.getCraftRecipe`, `CraftRecipe.getInputs/Load`, `InputScript.getOriginalLine`) aparece en el API de B42.23 y en el JAR instalado. No se ha confirmado aun en Jill.

## Orden y perfiles

El parche queda despues de KnoxPacks y TerziMasasi y antes de `ZeroWeightKeys_B42`; el save contiene 219 IDs y la plantilla 272. Ambos `mods.txt` conservan UTF-8 sin BOM, empiezan con `VERSION = 1,`, tienen IDs unicos y dejan `ZeroWeightKeys_B42` al final.

- Save activo: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_21_12_2026_11PM\mods.txt`
- Save backup: `backups/2026-12-21_13-38-02_-0600/Saves/Sandbox/Jill_Valantine_21_12_2026_11PM/mods.txt`
- SHA previo / backup: `5DAF91E52C6F8E0DF428C665ACD59DB5BAF9EB2722607A17483CA91B688C6226`
- SHA resultante: `C7E702338A8ABADA008C9C7414F2687B6A49E1894B5653E7A86F78C8EC47DC87`
- Plantilla: `kits/Zombicidio_Jill_B42/mods.txt`
- Plantilla backup: `backups/2026-12-21_13-38-02_-0600/kits/Zombicidio_Jill_B42/mods.txt`
- SHA previo / backup: `E8272C0412542FC841429E5EBB073DBE1A45F2BC5137BB98C329366D354AF0C6`
- SHA resultante: `CA7B1E169E34A068F6A51E2C3D0CA713928CF057CEDAEC27EBE34D9BD4107DFF`

## Rollback

Con Project Zomboid cerrado, restaura cada backup solo sobre su destino correspondiente y solo si el archivo no tuvo cambios posteriores. Si tuvo cambios, retira unicamente `ChilaSeda_DirtyFabricCraftInputs_B42` y conserva los demas IDs y el orden local.

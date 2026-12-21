# Vac's Drinks en Jill

## Versiones y dependencias

Workshop 2689863681 contiene dos mods: `vacsdrinks` y `vacsdrinksaddon`. El addon declara `require=vacsdrinks`; ambos IDs se agregaron juntos y en ese orden despues de `AlcoholPlus`. El paquete instalado contiene las variantes B42 `42.14` y `42.15`; para el juego B42.23 se carga la variante mas cercana que no excede la version actual, 42.15. Steam describe la edicion publicada como B42.18, aunque el articulo aparece retirado e incompatible en su pagina actual y los `mod.info` instalados no declaran `versionMin`.

No se encontraron parches locales que reemplacen los scripts/distribuciones de estas bebidas. El contenido agrega sodas y cervezas y cambia la distribucion vanilla de bebidas; el orden de otros mods que toquen esas listas debe revisarse si aparecen fallos. No se modifico ningun archivo Workshop.

## Activacion y verificacion

Save activo: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_21_12_2026_11PM\mods.txt`. Los dos IDs son adyacentes despues de `AlcoholPlus`; el save queda UTF-8 sin BOM, con `VERSION = 1,`, 223 IDs unicos y `ZeroWeightKeys_B42` al final.

- Backup: `backups/2026-12-21_13-47-42_-0600/Saves/Sandbox/Jill_Valantine_21_12_2026_11PM/mods.txt`
- SHA previo / backup: `415C50DF2FE187E96313C7A6294E48F12BBB2D38884720EA2066622F2B21497B`
- SHA resultante: `D7B38E9FA89D3F934E7ECC805DD2F3A5DE4327CD40A84E70D2CBDF9F97D0A0E4`

En Jill, confirma que aparecen sodas y cervezas de ambos mods, que se consumen correctamente y que no hay errores de carga ni referencias `vacsdrinks.*` crudas en la interfaz. Comprueba tambien que el juego sigue generando bebidas vanilla. Al cerrar, revisa Error Magnifier, `console.txt`, `DebugLog.txt` y Weight Monitor.

## Rollback

Con Project Zomboid cerrado, restaura el backup solo si el save no cambio despues de esta edicion. Si tuvo cambios posteriores, retira unicamente `vacsdrinks` y `vacsdrinksaddon`; conserva los demas IDs y el orden local.

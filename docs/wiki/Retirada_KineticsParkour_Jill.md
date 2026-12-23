# Retirada de KineticsParkour de Jill

El 2026-12-22 se retiro el mod `KineticsParkour` del perfil global y del save `Jill_Valantine_22_12_2026_6PM`. No se modificaron opciones ni otros IDs. Los procesos Project Zomboid, Java y Javaw estaban cerrados.

## Archivos y copias

- Perfil global: `C:\Users\zyxsa\Zomboid\mods\mods.txt`
- Save activo: `C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_22_12_2026_6PM\mods.txt`
- Backups previos: `backups/20261222_213510/mods/mods.txt` y `backups/20261222_213510/Saves/Sandbox/Jill_Valantine_22_12_2026_6PM/mods.txt`
- SHA-256 del backup global: `9981670F6CD3F94727044A4E4A72383E6E8FAA51BCCA264C7E758B5429B0B5B3`
- SHA-256 del backup del save: `9C8040A4F2ED6739276D4E4014D0651858967B35FE19DED751C1DEB2D8773768`
- SHA-256 final del perfil global: `FA5A6E1017BF6ADC457C365933AB740F994E37D196E59F131281B42D029E13B0`
- SHA-256 final del save: `9ECF2CCFFFBF6E5FAE0A5F6E6F4184822F2EB2E637659A58D2EAFCCEE2A5F910`

Ambos archivos siguen en UTF-8 sin BOM y empiezan literalmente con `VERSION = 1,`. No queda ninguna entrada `KineticsParkour` en ellos. El cambio requiere una nueva carga de Jill para observar el resultado en juego.

## Reversa

Con Project Zomboid cerrado, restaurar cada archivo desde su backup correspondiente, manteniendo las rutas relativas indicadas:

```powershell
Copy-Item -LiteralPath 'C:\Users\zyxsa\Zomboid\mods\backups\20261222_213510\mods\mods.txt' -Destination 'C:\Users\zyxsa\Zomboid\mods\mods.txt' -Force
Copy-Item -LiteralPath 'C:\Users\zyxsa\Zomboid\mods\backups\20261222_213510\Saves\Sandbox\Jill_Valantine_22_12_2026_6PM\mods.txt' -Destination 'C:\Users\zyxsa\Zomboid\Saves\Sandbox\Jill_Valantine_22_12_2026_6PM\mods.txt' -Force
```

Despues de restaurar, comprobar que cada archivo tenga el hash original registrado arriba, UTF-8 sin BOM y el encabezado literal `VERSION = 1,`.
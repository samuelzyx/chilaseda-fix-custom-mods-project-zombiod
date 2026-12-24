# Activacion de Horsebox Parking para Jill

Fecha de instalacion: 2026-12-22

## Parche local 1.0.3

- Build objetivo: Project Zomboid B42.23.
- En Horsebox suelto, `getController():park()` aplica directamente al fisico Bullet el freno de estacionamiento y limpia controles viejos. Si el controller falta o `park()` falla, usa `setForceBrake()` como fallback.
- Con Horsebox remolcado y motor apagado, sube temporalmente `brakingForce` de 1 a 25 y refresca `setForceBrake()` cada cuatro ticks. Al encender el motor restaura el valor original y deja de refrescarlo. Si otro mod cambio la fuerza mientras estaba estacionado, preserva ese valor nuevo al salir del estado.
- Otros remolques quedan intactos. Requiere `VanillaVehiclesAnimated` y carga despues; VVA copia el template visual `VVA_HorseTrailer`.
- El contrato Kahlua enfocado pasa 1/1. Comprueba `CarController.park()` solo para Horsebox suelto, fallback `setForceBrake()`, fuerza reforzada/restaurada para Horsebox remolcado, y que otros trailers no cambien. El API publico se verifico con `javap` contra el JAR B42.23. La fisica Bullet no se simula en el contrato.
- Trazas acotadas: `[ChilaSeda_HorseboxParkingBrake] result=applied reason=unattached-controller-park`, `reason=tow-engine-off`, `result=unbraked reason=tow-engine-running`, y `reason=unattached-force-brake-fallback`. `TRACE_ENABLED` empieza en `true`; cuando Chila confirme el resultado, apagarlo en `42/media/lua/client/ChilaSeda_HorseboxParkingBrake.lua`.
- Falta confirmar en una carga nueva de Jill que el Horsebox deje de rodar suelto, que el remolcador no sea empujado al estar apagado y que remolque normalmente al encenderlo.

## Activacion en los perfiles Jill

Se agrego `ChilaSeda_Fix_HorseboxParking_B42` justo antes de `ZeroWeightKeys_B42` en la plantilla `kits/Zombicidio_Jill_B42/mods.txt` y en el save `Jill_Valantine_21_12_2026_12PM_V0`. Ambos archivos mantienen `VERSION = 1,` como primeros bytes, UTF-8 sin BOM, IDs unicos y `ZeroWeightKeys_B42` como ultima entrada. El mod requiere y declara carga posterior a `VanillaVehiclesAnimated`.

## Backups verificados

Carpeta: `backups/2026-12-22_00-23-33-0600/`

- Save original: `Saves/Sandbox/Jill_Valantine_21_12_2026_12PM_V0/mods.txt`; SHA-256 del backup `CC5416D3EE7481D76442B2D9F922B0DBBA6939A06ADAB772E1342072B0FF7FCA`; SHA-256 instalado `B33ED98369B4633172E5500D69F350FB72AF6FEC37E6BE16BF6495AA48B32503`.
- Plantilla original: `kits/Zombicidio_Jill_B42/mods.txt`; SHA-256 del backup `CA7B1E169E34A068F6A51E2C3D0CA713928CF057CEDAEC27EBE34D9BD4107DFF`; SHA-256 instalada `A0C5459856A2F2B3A2F33B7244BFA369E74F1783E172B7524A5979623032E17E`.

## Reversion

Con Jill cerrada, quita solo la linea `mod = ChilaSeda_Fix_HorseboxParking_B42,` de la plantilla y/o del save que corresponda; conserva `ZeroWeightKeys_B42` al final. Si se restaura un backup completo, primero compara el hash del destino con el hash instalado documentado arriba. Si el archivo ya tiene cambios posteriores, conserva esos cambios y elimina unicamente la linea del parche. No se alteraron saves distintos ni archivos de Workshop.

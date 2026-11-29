# ChilaSeda - Reemplazo rapido de armas (Build 42) 1.0.5

## Cambios en 1.0.5

- En Opciones > Mods, configura la tecla y el modificador de las cuatro acciones: reemplazo automatico, selector por contenedor, cambio a otra arma melee y busqueda de otra del mismo tipo.
- Los modificadores disponibles son ninguno, Ctrl, Alt, Mayus y sus combinaciones. Los valores predeterminados conservan Ctrl+A/Ctrl+S y Alt+S/Alt+A.
- Si dos acciones quedan con la misma combinacion, el parche restaura una combinacion libre y registra el fallback.

## Cambios en 1.0.4

- Ctrl+A conserva el reemplazo automatico por otra arma del mismo tipo cuando una se rompe.
- Ctrl+S abre un selector nativo organizado primero por contenedor y despues por arma. Las opciones priorizan armas del mismo tipo, luego de la misma clase, y al final las demas; la lista incluye armas rotas que el personaje aun puede usar.
- Alt+S cambia a otra melee de tipo distinto, priorizando la misma clase de arma. Alt+A equipa otra del mismo tipo.
- Las opciones manuales usan el flujo vanilla de equipamiento y no borran armas rotas.

## Cambios en 1.0.3

- Ctrl+A y Ctrl+S ignoran correr y reanudan el equipamiento si otra accion vacia su cola.
- El mod conserva el arma rota hasta confirmar que el reemplazo llego a una mano; evita duplicar atajos mientras el reemplazo esta pendiente.
- Si la accion no puede continuar, conserva el contexto del arma rota para permitir reintentar el atajo.

## Cambios en 1.0.2

- El aviso de arma rota usa la cola protegida de Viewpoint Fix cuando esta activo; sin esa integracion, conserva el aviso Halo nativo.
- Registra la ruta protegida y su fallback para poder confirmar el resultado en DebugLog.

Cuando un arma melee o cuchillo se rompe al golpear, aparece un aviso Halo con los atajos de reemplazo automatico y selector:

- `Ctrl+A`: equipa la siguiente arma del mismo tipo que encuentre.
- `Ctrl+S`: abre el selector por contenedor para elegir otra arma.

El selector recorre el inventario principal, las mochilas contenidas y las mochilas equipadas. Dentro de cada contenedor, ordena primero el mismo tipo, despues la misma clase y al final otras clases. Tambien incluye armas rotas para que puedas escoger una que siga sirviendo para golpear. `Alt+S` cambia a otra melee de tipo distinto y prioriza la misma clase; `Alt+A` busca otra del mismo tipo. El juego conserva su accion vanilla de transferencia y equipamiento.

En Opciones > Mods puedes elegir tecla y modificador para las cuatro acciones. Se admiten ninguno, Ctrl, Alt, Mayus y sus combinaciones; los valores predeterminados son Ctrl+A, Ctrl+S, Alt+S y Alt+A. El aviso Halo muestra las combinaciones actuales. Si dos acciones quedan asignadas a la misma combinacion, el mod restaura una combinacion libre para la accion duplicada y deja una traza de fallback. Las teclas usadas por el mod se consumen durante el atajo para que no ejecuten su accion base.

La opcion **Eliminar el arma melee rota al cambiar** esta activada por defecto. Desactivala para conservar el arma rota en el inventario. El borrado ocurre cuando el reemplazo queda equipado; si la accion se interrumpe, el arma rota permanece hasta completar el cambio.

Las trazas `[ChilaSeda_AutoEquipBrokenWeapon]` informan la carga, las teclas cargadas, la deteccion de rotura, el resultado del recorrido de inventario, el reemplazo y los fallbacks de APIs/eventos. La casilla **Registrar diagnostico de selector de armas** en Opciones > Mods activa o silencia los detalles de apertura, eleccion y fallback; esa traza tiene un limite de 32 lineas. Para validar reanudaciones, revisar `equip-resume event=queue-reset/retry/complete`; esa traza tiene un limite de 24 lineas y puede desactivarse con `TRACE_EQUIP_RESUME`.

## Compatibilidad y dependencias

- Project Zomboid Build 42.22 o posterior.
- No requiere otros mods.
- Usa `OnWeaponHitXp` y `OnWeaponHitTree`, las acciones vanilla `ISInventoryPaneContextMenu.equipWeapon` e `ISEquipWeaponAction`, `PZAPI.ModOptions` y `HaloTextHelper`.

## Validacion en Jill

Pendiente de validar en juego. En Opciones > Mods, cambiar teclas y modificadores de las cuatro acciones, comprobar que el aviso Halo refleja las combinaciones y que cada accion responde solo al atajo configurado. Confirmar que una combinacion duplicada se corrige con traza de fallback; probar selector en inventario principal, mochila anidada y mochila equipada, seleccion por similitud y arma rota elegible; confirmar transferencia/equipamiento y que las teclas base no se disparen.

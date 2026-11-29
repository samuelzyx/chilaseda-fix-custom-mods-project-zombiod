# ChilaSeda - Reemplazo rapido de armas (Build 42) 1.0.7

## Cambios en 1.0.7

- Evita que A/S activen los atajos sin un modificador. El ajuste compartido ofrece las mismas siete combinaciones que los atajos de Hallazgos con pin de rebusqueda y usa una nueva clave de opcion para no heredar selecciones antiguas.
- Ctrl+A solo actua si hay un arma melee rota en una mano o directamente en el inventario principal; si falta esa condicion o esta dentro de una mochila, no consume la tecla ni inicia la busqueda.

## Cambios en 1.0.6

- Conserva solo reemplazo automatico y selector de contenedor; ambos atajos comparten un unico modificador configurable, como el ajuste de Hallazgos con pin de rebusqueda. Ctrl sigue como modificador predeterminado.
- Retira los atajos independientes para cambiar a otra melee y buscar otra del mismo tipo.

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

Cuando un arma melee o cuchillo se rompe al golpear, aparece un aviso Halo con dos atajos:

- `Ctrl+A`: reemplaza automaticamente el arma rota por otra del mismo tipo.
- `Ctrl+S`: abre un selector organizado por contenedor para elegir otra arma.

El selector recorre el inventario principal, las mochilas contenidas y las mochilas equipadas. Ordena primero el mismo tipo de arma, despues la misma clase y al final otras clases. Tambien incluye armas rotas que aun se puedan usar para golpear. Al elegir, el juego conserva su accion vanilla de transferencia y equipamiento.

En Opciones > Mods puedes cambiar la tecla de cada accion y elegir un unico modificador compartido entre Ctrl, Alt, Mayus y sus combinaciones. Por defecto usa Ctrl+A y Ctrl+S. El aviso Halo muestra ambos atajos. Si las dos acciones quedan con la misma tecla, el mod mueve el selector a una tecla libre y registra el fallback. Las teclas del atajo se consumen para que no ejecuten su accion base.

La opcion **Eliminar el arma melee rota al cambiar** esta activada por defecto. Desactivala para conservar el arma rota en el inventario. El borrado ocurre cuando el reemplazo queda equipado; si la accion se interrumpe, el arma rota permanece hasta completar el cambio.

Las trazas `[ChilaSeda_AutoEquipBrokenWeapon]` informan la carga, las teclas cargadas, la deteccion de rotura, el resultado del recorrido de inventario, el reemplazo y los fallbacks de APIs/eventos. La casilla **Registrar diagnostico de selector de armas** en Opciones > Mods activa o silencia los detalles de apertura, eleccion y fallback; esa traza tiene un limite de 32 lineas. Para validar reanudaciones, revisar `equip-resume event=queue-reset/retry/complete`; esa traza tiene un limite de 24 lineas y puede desactivarse con `TRACE_EQUIP_RESUME`.

## Compatibilidad y dependencias

- Project Zomboid Build 42.22 o posterior.
- No requiere otros mods.
- Usa `OnWeaponHitXp` y `OnWeaponHitTree`, las acciones vanilla `ISInventoryPaneContextMenu.equipWeapon` e `ISEquipWeaponAction`, `PZAPI.ModOptions` y `HaloTextHelper`.

## Validacion en Jill

Pendiente de validar en juego. En Opciones > Mods, cambiar las dos teclas y el modificador compartido; confirmar que el aviso Halo refleja Ctrl+A/Ctrl+S o la nueva combinacion. Verificar que una tecla ajena seguida por A/S no active los atajos sin el modificador exacto; Ctrl+A no debe consumir la tecla ni intentar reemplazo sin arma rota en mano o directamente en el inventario principal, y debe ignorar armas rotas guardadas dentro de una mochila. Probar el reemplazo con arma rota elegible y el selector en inventario principal, mochila anidada y mochila equipada; confirmar seleccion por similitud, transferencia/equipamiento y que la tecla base no se dispare.

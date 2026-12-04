# ChilaSeda Fix · PZ Custom Intros (B42)

> Addon local para PZ Custom Intros en Project Zomboid B42.22.2.

## Problema y solución

La intro de carga del mod de Workshop accedía a `Core.gameMode` como `String`, pero B42.22.2 declara
ese campo como `GameMode`; la diferencia de descriptor producía `NoSuchFieldError`. El addon
reemplaza únicamente `Boot.beginLoading()` y usa `Core.getInstance().getGameMode()` para comprobar el
modo Tutorial. Conserva la selección, la historia, el canvas, el control de carga, la música y el
fallback vanilla originales. Durante la intro de carga, dibuja sobre el canvas custom la animación
vanilla del zombi y los tips. Cuando la carga y la intro terminaron, elimina el clic final de
Continuar; los errores y la carga de mundo en curso conservan el comportamiento vanilla.

## Dependencias y alcance

Requiere `PZCustomIntros` y `ZombieBuddy`. No modifica los archivos de Workshop.

## Cambios en 1.0.1

- Dirige el advice integrado de ZombieBuddy a través de una entrada puente pública. Evita
  `IllegalAccessError` cuando se ejecuta dentro de `Boot` y llama a los helpers del addon local.

## Cambios en 1.0.2

- Superpone los métodos vanilla de animación de progreso y tips después del render de Custom Intros.
- Avanza desde `GameLoadingState` solo cuando el clic es la única condición pendiente, la sesión de
  intro terminó y ya no se cargan mundo ni animaciones. Ante errores de lectura o carga, deja el
  clic vanilla intacto. Cada hook limita las trazas `[ChilaSeda_CustomIntrosLoading]` a 24 líneas
  por proceso; se pueden apagar con `setTraceEnabled(false)` en cada clase.
- Contrato local: `node --test tests/custom-intros-loading-contract.test.mjs`.

## Cambios en 1.0.4

- Ejecuta el overlay al final de `pzcustomintros.GameCanvas.end()`, dentro del frame UI y despues de dibujar la intro, antes de que PZ Custom Intros cierre ese frame. `Boot.renderLoading()` terminaba el frame antes de ejecutar el overlay y por eso los dibujos no se veian.
- El contrato usa `javap` contra el JAR instalado para comprobar que el hook corre entre `Session.draw()` y `Core.EndFrameUI()`.

## Cambios en 1.0.5

- Dibuja el zombi animado y los tips vanilla desde una instancia auxiliar de `GameLoadingState` dentro del frame UI de Custom Intros. La instancia carga solo las listas traducidas de tips; no ejecuta `enter()` ni cambia el estado activo del juego. Los metodos vanilla dibujan sobre el frame existente sin pintar un fondo opaco.
- El contrato compila contra el JAR instalado y verifica las tres llamadas privadas por reflexion, el orden del frame y el archivo JAR elegido por `mod.info`.
- La traza `[ChilaSeda_CustomIntrosLoading]` queda habilitada durante esta validacion y se limita a 24 lineas por proceso.

## Cambios en 1.0.6

- Publica los metodos y campos del overlay que el advice de ZombieBuddy referencia desde `pzcustomintros.GameCanvas`. En 1.0.5 ese bytecode intentaba acceder al metodo privado `trace(String)`, causaba `IllegalAccessError` y PZ Custom Intros descartaba su intro para volver a la pantalla vanilla.
- El contrato usa `javap` para verificar la visibilidad publica de todos los metodos y campos alcanzados desde el hook, tanto en compilacion como en el JAR elegido por `mod.info`.

## Cambios en 1.0.3

- Hace publicos todos los helpers que ZombieBuddy inserta en `GameLoadingState.update()`. La version
  1.0.2 podia cerrar el juego con `IllegalAccessError` al llegar al clic final de la carga.
- El contrato local compila el advice y usa `javap` para verificar que los helpers insertados sigan
  publicos tanto en la salida de compilacion como en el JAR seleccionado por `mod.info`.


---

### 🔗 Otros enlaces de interés

- [🏠 Inicio del repositorio](../README.md)
- [🤝 Cómo contribuir](../CONTRIBUTING.md)
- [🚀 Releases de mods](../docs/releases/README.md)

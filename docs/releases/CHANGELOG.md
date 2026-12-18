# 📜 Cambios y versiones

Este archivo separa el trabajo que ya está en `main` de los paquetes publicados como GitHub
Releases. **Estar en el repositorio no significa que ya exista un ZIP de Release.** Una
validación en Jill solo se considera confirmada cuando se comprueba dentro del juego.

## Cambios de mods confirmados por Chila
### Project Zomboid Forest Melee Fix

- **1.0.2 (2026-11-20)** - Chila confirmo en Jill que Forest Melee volvio a funcionar muy bien. La version hace publicos los miembros que ZombieBuddy necesita al insertar el consejo en `CombatManager`, evitando el `IllegalAccessError` al validar objetivos.

### ChilaSeda Fix - VisualSounds and Living World Proximity Colors

- **0.8.7 (2026-11-18)** - Chila confirmo en Jill que las senales siguen la camara Viewpoint despues del reinicio. El puente de yaw evita errores de acceso al addon desde el hilo de render.

### PZ Custom Intros

- **1.0.1 (2026-11-11)** - Chila confirmo que carga y funciona sin problemas en B42.22.2.

### Viewpoint Foraging

- **0.3.0 + parche local 1.3.15 (2026-11-11)** - Chila confirmo que la rebusqueda funciona y que el panel de calibracion carga y funciona.

### ChilaSeda Fix - Viewpoint Workshop Fixes

- **2.0.226 (2026-12-10)** - Chila confirmo en Jill que Clean Appearance de Mirage mantiene la apariencia correcta en Viewpoint e isometrica, tambien al aplicar una mascara; sin glitch visual ni sobrecarga.

- **2.0.178 (2026-11-30)** - Chila confirmo en Jill que la skin de Mirage aparece al entrar al mundo y se mantiene durante el cambio de mascara. La captura inicial queda lista antes del primer frame del mundo; si la normalizacion temporal de peso se difiere, Mirage conserva el puente visual y reintenta sin mostrar la apariencia vanilla.


- **2.0.167 (2026-11-28)** - Chila reporto que, con Mirage Wardrobe y Viewpoint activos, la oscilacion de peso y HeavyLoad parece corregida. La traza de Jill registra el cambio a Viewpoint y no vuelve a mostrar el salto 16.967 a 59.577 durante el periodo observado. El parche conserva el aporte de peso equipado durante el puente de apariencia y restaura el peso original al terminar.

- **2.0.40 (2026-11-11)** - Chila confirmo que la barra naranja queda alineada con la barra vanilla y que la barra vanilla se oculta durante la accion.
## 📦 GitHub Releases publicadas

**Todavía no hay Releases individuales publicadas.** Al completar y validar una versión,
agregaremos aquí su fecha de publicación y enlace de descarga. La lista pública se consulta en
[Releases](https://github.com/samuelzyx/chilaseda-fix-custom-mods-project-zombiod/releases).

## 🗂️ Cambios del repositorio · 2026-11-11

- Se ordenaron las instrucciones del kit Jill y se retiró el RAR local de la distribución.
- Se corrigieron los enlaces de cabecera del README y se añadió promoción a los canales de
  ChilaSeda.
- Se mejoraron las guías del kit Jill y de contribución; se documentaron el changelog por mod,
  los paquetes individuales y las opciones para seguir Releases con Watch o Atom/XML.


---

### 🔗 Otros enlaces de interés

- [📦 Guía de releases](README.md)
- [🏠 Inicio del repositorio](../../README.md)
- [🤝 Cómo contribuir](../../CONTRIBUTING.md)

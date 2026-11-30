import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const modRoot = path.resolve(import.meta.dirname, "..");
const catalogPath = path.join(modRoot, "42/media/lua/shared/Translate/ES/IG_UI.json");
const catalogText = fs.readFileSync(catalogPath, "utf8");
const modInfo = fs.readFileSync(path.join(modRoot, "42/mod.info"), "utf8");
const prefix = "IGUI_ES_PZAPI_Viewpoint_";

function duplicateKeys(text) {
  const seen = new Set();
  const duplicates = new Set();
  for (const match of text.matchAll(/^\s*"((?:[^"\\]|\\.)+)"\s*:/gm)) {
    const key = JSON.parse(`"${match[1]}"`);
    if (seen.has(key)) duplicates.add(key);
    seen.add(key);
  }
  return [...duplicates];
}

const expected = {
  "Horizontal offset": "Desplazamiento horizontal",
  "Vertical offset": "Desplazamiento vertical",
  "Show the loot menu": "Mostrar el menú de botín",
  "Info box beside the actions": "Mostrar información junto a las acciones",
  "Info box in furniture mode": "Mostrar información en modo de muebles",
  "Outline what you aim at": "Resaltar el objeto al que apuntas",
  "Outline in ground mode": "Resaltar en modo de suelo",
  "Outline red": "Rojo del contorno",
  "Outline green": "Verde del contorno",
  "Outline blue": "Azul del contorno",
  "Outline opacity": "Opacidad del contorno",
  "Outline width (pixels at 1080p)": "Grosor del contorno (píxeles a 1080p)",
  "Hide a door's menu when it only opens or closes": "Ocultar el menú de puertas que solo se pueden abrir o cerrar",
  "Loot menu size": "Tamaño del menú de botín",
  "Show the cast ring": "Mostrar el área de lanzamiento",
  "Cast ring colour": "Color del área de lanzamiento",
  "Cast ring opacity": "Opacidad del área de lanzamiento",
  "Cast ring thickness (pixels at 1080p)": "Grosor del contorno (píxeles a 1080p)",
  "Show the tension gauge": "Mostrar el indicador de tensión",
  "Tension gauge size": "Tamaño del indicador de tensión",
  "Trace the game's fishing (console)": "Registrar la pesca del juego (consola)",
  "Debug/Views": "Depuración/Vistas",
  White: "Blanco",
  Yellow: "Amarillo",
  Green: "Verde",
  Cyan: "Cian",
  Pink: "Rosa",
  "Moves the loot menu right (more) or left (less) from its place beside the crosshair, as a share of the screen's width. It stays on the screen.": "Mueve el menú de botín a la derecha o a la izquierda desde su posición junto a la retícula. El valor representa una proporción del ancho de la pantalla y el menú permanece dentro de ella.",
  "Moves the loot menu down (more) or up (less) from its place beside the crosshair, as a share of the screen's height. It stays on the screen.": "Mueve el menú de botín hacia abajo o hacia arriba desde su posición junto a la retícula. El valor representa una proporción del alto de la pantalla y el menú permanece dentro de ella.",
  "Beside the interaction menu, what the game's own menu shows on hovering the action chosen, where it tells what the menu does not: why an action is refused, or the tools, skill and materials it needs. Off: the menu alone.": "Muestra junto al menú de interacción información adicional al pasar el cursor sobre una acción: por qué no se puede realizar o qué herramientas, habilidad y materiales requiere. Desactivado: solo aparece el menú.",
  "In furniture mode, what the furniture tool needs to pick up, scrap or repair what you aim at: its tools, skill and parts, and what stops it. Off: the menu alone. The game's own furniture window, while its tool is out, stays as it is.": "En el modo de muebles, muestra las herramientas, la habilidad y las piezas necesarias para recoger, desarmar o reparar lo que señalas, además de los impedimentos. Desactivado: solo aparece el menú. La ventana de muebles del juego permanece igual mientras tienes la herramienta equipada.",
  "A door you can only open or close shows no menu, its outline only: the Interact key opens and closes it. A door with more to do (lock it, barricade it) still shows its menu.": "Las puertas que solo se pueden abrir o cerrar no muestran un menú, solo el contorno; la tecla Interactuar las abre y las cierra. Las puertas con otras acciones, como ponerles seguro o atrancarlas, siguen mostrando su menú.",
  "The size of the loot menu, its words and its spaces, against the game's small font. Above 1, the size goes in the steps of the game's larger fonts, so that the words stay sharp.": "Tamaño del menú de botín, su texto y sus espacios en relación con la fuente pequeña del juego. Por encima de 1, aumenta en los mismos pasos que las fuentes grandes para mantener el texto nítido.",
  "While you aim a cast, a ring on the water shows where it will land, as wide as the game's scatter at your Fishing skill; while the cast flies, a small one marks the spot it lands on.": "Al apuntar para lanzar, un círculo sobre el agua muestra dónde caerá el anzuelo, con el margen de dispersión correspondiente a tu nivel de Pesca. Mientras el anzuelo vuela, un círculo pequeño marca el punto donde caerá.",
  "The ring's colour within the game's reach. Past it the ring is always red.": "Color del círculo dentro del alcance del juego. Fuera de ese alcance, siempre aparece en rojo.",
  "How solid the ring is: lower lets the water show through it.": "Opacidad del círculo. Un valor menor deja ver más el agua.",
  "How thick the ring's line is, however far off it lies, in pixels on a 1080p screen (more on a larger one), with a thin dark edge round it so it stands out on bright water.": "Grosor de la línea del círculo, sin importar la distancia, en píxeles para una pantalla de 1080p (más en pantallas grandes). Tiene un borde oscuro delgado para distinguirla sobre el agua clara.",
  "The line's tension gauge while the line is out, in first and third person and in the game's own view. Hidden, the tension works as before: the line breaks past the red, and a fish gets away when the line is too slack.": "Muestra el indicador de tensión mientras el anzuelo está en el agua, en primera y tercera persona y en la vista original del juego. Si se oculta, la tensión sigue funcionando igual: la línea se rompe al pasar la zona roja y el pez escapa si queda demasiado floja.",
  "For this session: a console line each time the game's fishing changes state (its stage, the gauge, aiming, the action queue, the bobber), to tell where it stood if it sticks.": "Durante esta sesión, escribe una línea en la consola cada vez que cambie el estado de la pesca (fase, indicador, apuntado, cola de acciones o flotador). Sirve para revisar el estado si algo se queda trabado.",
  "How large the line's tension gauge is, left of the crosshair while the line is out: 1 is the game's own gauge's size on a 1080p screen, and it grows with a larger screen.": "Tamaño del indicador de tensión, a la izquierda de la retícula mientras el anzuelo está en el agua. El valor 1 equivale al tamaño del indicador original del juego en 1080p; aumenta en pantallas más grandes.",
  "UI/Vanilla UI": "Interfaz/Interfaz original",
  "Sidebar": "Barra lateral",
  "Hide sidebar automatically": "Ocultar la barra lateral automaticamente",
  "Held items": "Objetos en las manos",
  "Inventory": "Inventario",
  "Health": "Salud",
  "Crafting": "Fabricacion",
  "Building": "Construccion",
  "Furniture": "Muebles",
  "Search mode": "Modo de busqueda",
  "Zones": "Zonas",
  "Map": "Mapa",
  "Debug menu": "Menu de depuracion",
  "Animation recorder": "Grabador de animaciones",
  "The two circles showing what each hand holds, on which items dropped are held.": "Los dos circulos muestran lo que llevas en cada mano y los objetos que tienes en ellas.",
  "Opens the inventory screen.": "Abre la pantalla de inventario.",
  "Opens the inventory screen on its Health tab.": "Abre la pantalla de inventario en la pestaña Salud.",
  "Opens the game's crafting window.": "Abre la ventana de fabricacion del juego.",
  "Opens the game's build window.": "Abre la ventana de construccion del juego.",
  "Furniture mode's modes, and the furniture tool's while it is out.": "Muestra los modos de muebles y las opciones de la herramienta mientras la tienes equipada.",
  "Opens the game's search mode window.": "Abre la ventana del modo de busqueda del juego.",
  "The game's designated zones, for animals among others.": "Muestra las zonas definidas por el juego, entre ellas las destinadas a animales.",
  "Opens the game's map, and its mini map from the button's popup.": "Abre el mapa del juego y su minimapa desde el menu emergente del boton.",
  "The game's debug menu, in debug mode alone.": "Muestra el menu de depuracion del juego, solo en modo de depuracion.",
  "The game's animation recorder, in debug mode alone.": "Muestra el grabador de animaciones del juego, solo en modo de depuracion.",
  "In first and third person, the game's sidebar at the screen's left: what the hands hold and its buttons. Off hides it whole; on shows the parts below that are on, moved up together. The isometric view always has the game's own.": "En primera y tercera persona, muestra a la izquierda de la pantalla la barra lateral del juego, con lo que llevas en las manos y sus botones. Desactivada, se oculta por completo; activada, muestra los elementos habilitados abajo y los acomoda juntos. En vista isométrica siempre se muestra la barra lateral original del juego.",
  "Hides the sidebar's icons while Viewpoint's inventory screen is up (Tab), and shows them again as it closes, as set below.": "Oculta los iconos de la barra lateral mientras esta abierta la pantalla de inventario de Viewpoint (Tab) y los vuelve a mostrar al cerrarla, segun las opciones de abajo.",
};

test("Viewpoint 0.1.7 UI setting labels and descriptions are translated", () => {
  assert.ok(!catalogText.startsWith("\uFEFF"), "IG_UI.json must be UTF-8 without a BOM");
  assert.deepEqual(duplicateKeys(catalogText), [], "IG_UI.json must not have duplicate keys");
  const catalog = JSON.parse(catalogText);
  const expectedAscii = value => value.replace(/[áéíóúÁÉÍÓÚ]/g, character => ({
    "á": "a", "é": "e", "í": "i", "ó": "o", "ú": "u",
    "Á": "A", "É": "E", "Í": "I", "Ó": "O", "Ú": "U",
  })[character]);
  for (const [label, value] of Object.entries(expected)) {
    assert.equal(catalog[prefix + label], expectedAscii(value), label + " must have a Mexican Spanish translation");
  }
});

test("translation mod version assertion accepts future semantic versions", () => {
  assert.match(modInfo, /^modversion=\d+\.\d+\.\d+$/m);
});

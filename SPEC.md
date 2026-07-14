# Spec: Mesa de Dados (TCG) — Web App reproducible

Documento de especificaciones para que **otra IA** (o un desarrollador) implemente la **misma** web app desde cero, sin depender de este repositorio.

Idioma de la UI: **español**.

---

## 1. Objetivo

Web app estática para dos jugadores que lanzan dados de 6 caras (d6) y compiten según un modo configurable (gana el mayor o el menor). Uso principal: dejar un teléfono en la mesa durante un TCG, de modo que cada jugador mira su mitad de la pantalla.

No hace falta cuenta, servidor, base de datos ni framework. Debe funcionar abriendo `index.html` o sirviendo archivos estáticos.

---

## 2. Alcance funcional (obligatorio)

### 2.1 Pantalla de configuración (setup)

Antes de jugar, mostrar:

1. Título / marca: **Mesa de Dados**
2. Subtítulo orientativo (ej. “Deja el teléfono en la mesa · d6”)
3. Control **Dados por jugador**: entero de **1 a 10** (stepper − / + e input)
4. Control **Gana quien saque**: radio con dos opciones
   - **El mayor**
   - **El menor**
5. Botón **Iniciar**

Al pulsar Iniciar se fija la config de esa partida y se entra a la mesa de juego.

### 2.2 Mesa de juego (layout físico)

Pantalla completa (`100dvh`), sin scroll relevante.

Dividir la vista en **tres bandas** apiladas:

| Banda | Contenido |
|-------|-----------|
| Superior (~50%) | **Jugador 2** |
| Centro (franja fina) | Veredicto + botón **Config** |
| Inferior (~50%) | **Jugador 1** |

**Orientación:**

- Jugador 1 (abajo): orientación normal.
- Jugador 2 (arriba): **toda su sección rotada 180°** (`transform: rotate(180deg)`), para que se lea bien desde el lado opuesto del teléfono.

Cada asiento (jugador) incluye, en este orden aproximado:

1. Etiqueta: “Jugador 1” / “Jugador 2”
2. **Bandeja de dados** (área rectangular tipo “pit” / tablero de lanzamiento)
3. Texto **Total** + número (o “—” si aún no hay tirada)
4. Estado corto (ej. “Listo para lanzar”, “Rodando…”, “Esperando al otro…”, “¡Ganaste!”, “Perdiste”, “Empate”)
5. Botón **Lanzar**

El botón **Config** en el centro vuelve a la pantalla de setup y limpia el estado de la mesa.

### 2.3 Lanzamiento de dados

- Dados estándar de **6 caras** (valores 1–6).
- Cantidad = la elegida en setup (misma para ambos jugadores).
- Cada jugador lanza **solo desde su propio** botón Lanzar.
- Ambos pueden lanzar de forma independiente (no hay turno forzado).
- Mientras un lado anima su tirada, **solo ese** botón se deshabilita (el otro puede seguir disponible).

**Animación obligatoria:**

1. Al pulsar Lanzar, en la bandeja de **ese** jugador aparecen N dados.
2. Durante **2 a 4 segundos** (duración aleatoria por tirada), los dados:
   - Se mueven / rebotan **dentro** de los límites de la bandeja.
   - Rotan visualmente.
   - Cambian de cara con frecuencia (valores temporales 1–6).
3. Al terminar:
   - Cada dado se detiene en un valor final fijo.
   - Los dados se ordenan de forma legible (p. ej. centrados en la bandeja).
   - Se calcula y muestra el **total** (suma de caras).

Implementación sugerida: física ligera con `requestAnimationFrame` (posición + velocidad + rebote en bordes). No hace falta librería 3D.

### 2.4 Resolución del duelo

Comparar **solo cuando ambos** tienen tirada válida.

Sean `totalA` (Jugador 1) y `totalB` (Jugador 2):

1. Si falta uno → mensaje central tipo “Esperando al otro…”
2. Si `totalA === totalB` → **empate** (ver §2.6)
3. Si modo **mayor**:
   - `totalA > totalB` → gana Jugador 1
   - en caso contrario → gana Jugador 2
4. Si modo **menor**:
   - `totalA < totalB` → gana Jugador 1
   - en caso contrario → gana Jugador 2

Si un jugador vuelve a lanzar después de un resultado, su tirada previa se invalida y se vuelve a esperar comparación cuando ambos tengan resultado de nuevo.

### 2.5 Victoria

Cuando hay ganador (no empate):

1. En la mitad del **ganador**:
   - Banner grande **¡Ganaste!**
   - Capa con **blur** encima de la bandeja de dados (para que el texto se lea bien sobre los dados)
   - Animación de **confeti** en esa mitad
2. En la mitad del **perdedor**:
   - Estado **Perdiste** (sin confeti)
3. En la franja central:
   - Texto tipo `Gana Jugador 1 (mayor)` o `Gana Jugador 2 (menor)`

Confeti: canvas 2D local en el asiento del ganador; sin librerías externas. Respetar `prefers-reduced-motion` (omitir confeti / reducir animación).

### 2.6 Empate

Cuando hay empate:

1. Mostrar **un único overlay** centrado que cubra **toda** la mesa (no dos paneles duplicados, uno por jugador).
2. Contenido del overlay:
   - Título grande: **Empate**
   - Detalle: p. ej. `Ambos sacaron {total}`
   - Botón: **Volver a lanzar**
3. El overlay debe tener fondo semitransparente + blur.
4. Importante de implementación: el atributo HTML `hidden` no debe quedar anulado por CSS (`display: grid/flex`). Usar algo como:

```css
.tie-overlay[hidden] {
  display: none !important;
}
```

5. Al pulsar **Volver a lanzar**:
   - Borrar dados de ambos pits
   - Totales a “—”
   - Estados a “Listo para lanzar”
   - Ocultar overlay / limpia victoria/confeti
   - Ambos pueden lanzar de nuevo

El overlay de empate **solo** aparece cuando realmente hay empate tras dos tiradas, nunca al entrar a la mesa.

---

## 3. Diseño visual (requerido)

Dirección: mesa de juego tipo **felt verde oscuro**, no UI “dashboard”.

- Fondo con textura/gradiente estilo paño (verde profundo).
- Tipografía display expresiva + body limpia (p. ej. Google Fonts: *Bricolage Grotesque* + *IBM Plex Sans*, u equivalentes).
- Dados visuales 2D con pips (caras 1–6) reconocibles.
- Acentos cálidos (brass / dorado) para etiquetas y CTAs; victoria en verde claro; empate en amarillo suave.
- Evitar apariencia genérica “purple AI gradient” / cream+terracotta.
- Primera vista de setup: una sola composición centrada (marca + controles + Iniciar).
- Soportar móvil (portrait) como caso principal; respetar `safe-area-inset`.

---

## 4. Estructura de archivos esperada

Mínimo:

```
/
  index.html
  styles.css
  app.js
  README.md   (opcional pero recomendado)
```

Sin bundler obligatorio. `app.js` puede ser `type="module"`.

---

## 5. Modelo de estado (referencia)

Variables conceptuales:

```text
diceCount: 1..10          // fijado al pulsar Iniciar
winMode: "high" | "low"   // fijado al pulsar Iniciar
state.a: number[] | null  // tirada Jugador 1
state.b: number[] | null  // tirada Jugador 2
busy.a / busy.b: boolean  // true mientras anima esa tirada
```

Total de un lado = suma del array.

---

## 6. Criterios de aceptación (checklist)

- [ ] Setup con N dados (1–10) y mayor/menor, luego Iniciar
- [ ] Mesa split 50/50; P2 arriba rotado 180°; P1 abajo normal
- [ ] Cada lado tiene su Lanzar y su bandeja
- [ ] Dados rebotan 2–4 s y luego muestran resultado estable
- [ ] Solo se resuelve cuando ambos lanzaron
- [ ] Modo mayor y modo menor correctos
- [ ] Victoria: ¡Ganaste! + blur sobre bandeja + confeti en el ganador
- [ ] Empate: un solo overlay central con Empate + Volver a lanzar
- [ ] Volver a lanzar limpia ambos lados
- [ ] Config vuelve al setup
- [ ] Funciona abriendo `index.html` en navegador (móvil u escritorio)
- [ ] Empate no se muestra “siempre” / no hay paneles de empate visibles por defecto

---

## 7. Fuera de alcance (no implementar salvo que se pida)

- Multijugador en red / salas
- Más de 2 jugadores
- Dados distintos de d6
- Cuentas, pagos, analytics
- PWA obligatoria
- Sonido (opcional futuro)
- Historial / mejor de N (opcional futuro)

---

## 8. Prompt corto para pegar a otra IA

```text
Implementa una web app estática (index.html + styles.css + app.js) en español:

1) Setup: elegir 1–10 dados d6 y si gana el mayor o el menor; botón Iniciar.
2) Mesa fullscreen: Jugador 2 arriba rotado 180°, Jugador 1 abajo normal;
   cada uno con bandeja, total, estado y botón Lanzar; franja central con veredicto + Config.
3) Al lanzar: dados rebotan dentro de la bandeja 2–4s cambiando caras; luego total.
4) Cuando ambos lanzaron: comparar según modo. Victoria: ¡Ganaste! grande + blur sobre
   la bandeja + confeti en el ganador; el otro ve Perdiste.
5) Empate: UN solo overlay a pantalla completa al centro con “Empate”, el total y
   botón “Volver a lanzar” que limpia ambos resultados. No duplicar paneles por jugador.
   Cuidado: CSS display no debe anular [hidden].
6) Estética mesa felt verde oscuro, tipografías expressivas, sin frameworks.
7) Uso: dejar el teléfono en la mesa para TCG. Criterios: funciona abriendo index.html.
```

---

## 9. Notas de calidad

- Código claro, sin overengineering.
- `prefers-reduced-motion`: reducir/omitir confeti y animaciones pesadas.
- No introducir dependencias NPM salvo utilidad mínima de servir estáticos.
- Documentar brevemente en README cómo abrir la app.

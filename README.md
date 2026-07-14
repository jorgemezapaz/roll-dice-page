# Mesa de Dados

Web app estática para dos jugadores que lanzan dados d6 en la misma pantalla (uso típico: teléfono en la mesa durante un TCG).

## Cómo abrirla

Opción rápida: abre `index.html` en el navegador.

O sirve la carpeta como archivos estáticos, por ejemplo:

```bash
npx serve .
```

o

```bash
python -m http.server 8080
```

Luego visita la URL que indique el servidor.

## Uso

1. Elige cuántos dados (1–10) y si gana el **mayor** o el **menor**.
2. Pulsa **Iniciar**.
3. Coloca el teléfono entre ambos jugadores: el Jugador 2 queda arriba (rotado 180°) y el Jugador 1 abajo.
4. Cada uno pulsa **Lanzar** en su mitad.

## Archivos

- `index.html` — estructura
- `styles.css` — visual felt verde
- `app.js` — lógica, física de dados y confeti
- `SPEC.md` — especificación completa

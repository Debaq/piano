# Piano

PWA para aprender piano con un teclado MIDI. Motor de práctica en Rust (WebAssembly), interfaz en TypeScript.

    cd web
    npm run dev       # desarrollo
    npm run build     # genera web/dist
    npm run preview   # sirve web/dist en http://localhost:4173

Tests: `cd motor && cargo test`. Requiere Rust con `wasm32-unknown-unknown` y `wasm-bindgen` 0.2.130.

## Probar en la tablet Android por USB

Con depuración USB activa: `adb reverse tcp:4173 tcp:4173` y abrir `http://localhost:4173` en Chrome.
Versión publicada: https://debaq.github.io/piano/ (se instala desde el menú de Chrome).

## Agregar canciones

Archivo `.txt` o `.mid` en `web/src/canciones/` y su ficha en `web/src/catalogo.ts`. En los `.txt`:
`D:` derecha, `I:` izquierda, `C4:2` dos pulsos, `C4+E4` acorde, `-` silencio, `|` fin de compás.

## Origen de la música

Los `.mid` vienen de [Mutopia Project](https://www.mutopiaproject.org/), todos marcados como dominio público:
minueto (BWV Anh. 114), preludio (BWV 846), candor y arabesca (Burgmüller Op. 100), gimnopedia (Satie),
elisa (WoO 59), mozart (KV 331) y claro (Debussy). Los `.txt` son arreglos propios de obras en dominio público.

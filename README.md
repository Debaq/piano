# Piano

PWA para aprender piano, por cable MIDI o por micrófono. Motor de práctica en Rust (WebAssembly), interfaz en TypeScript.

    cd web
    npm run dev       # desarrollo
    npm run build     # genera web/dist
    npm run preview   # sirve web/dist en http://localhost:4173

Tests: `cd motor && cargo test` y `cd oido && cargo test --release`. Requiere Rust con `wasm32-unknown-unknown` y `wasm-bindgen` 0.2.130.

## Probar en la tablet Android por USB

Con depuración USB activa: `adb reverse tcp:4173 tcp:4173` y abrir `http://localhost:4173` en Chrome.
Versión publicada: https://debaq.github.io/piano/ (se instala desde el menú de Chrome).

## Cómo está hecho

- `motor/src/lib.rs`: avanza la canción, espera al alumno y evalúa.
- `motor/src/cancion.rs`: lee la notación propia y archivos MIDI.
- `motor/src/analisis.rs`: separa manos, mide dificultad y divide en trozos.
- `motor/src/oido.rs`: reconoce las notas esperadas por micrófono y se entrena con cada piano.
- `oido/`: Oído avanzado, opcional: red neuronal que transcribe piano en el mismo aparato. Se descarga al activarlo (`web/public/oido-avanzado.bin`).
- `web/src/oido-avanzado.ts` y `.worker.ts`: su descarga y el proceso donde corre.
- `motor/src/dedos.rs`: sugiere qué dedo usar en cada nota.
- `motor/src/silencios.rs`: calcula los silencios de la partitura.
- `motor/src/actividades.rs`: oye palmas y la nota que se canta.
- `web/src/actividades.ts`: palmas, tempo, canto, lectura, dictado y gimnasia de dedos.
- `web/src/camino.ts`: etapas, unidades y lecciones, con el personaje que guía cada una y su conversación.
- `web/src/elenco.ts`: los quince personajes: dibujo, tema, frases y voz.
- `web/src/premios.ts` y `coleccion.ts`: rangos, medallas, amistades y sus dibujos.
- `web/src/tienda.ts`, `tienda-vista.ts` y `compositores.ts`: teclas blancas y negras, colecciones por piezas, tienda y Gramola. Todo se gana tocando.
- `web/src/apariencia.ts`: pieles del teclado, efectos al acertar y fondos de la cascada. Los sonidos extra están en `audio.ts`.
- `web/src/lectura.ts`: distancias, acordes de un vistazo, escribir notas, signos y el mapa de notas. En `lectura-datos.ts`: qué notas cuestan, el nivel y el inventor de melodías para leer a primera vista.
- `web/src/juegos.ts`: Concierto, Atrapa la nota, Eco, Memorice y Equilibrista. Sus marcas y las sorpresas están en `juegos-datos.ts`.
- `web/src/retos.ts`, `repaso.ts` y `resumen.ts`: reto del día, compases que cuestan y resumen de la semana.
- `web/src/respaldo.ts`: copia de respaldo en un archivo y cómo se junta al restaurar.
- `web/src/`: pantallas, partitura, cascada, sonido y entradas.

## Agregar canciones

Archivo `.txt` o `.mid` en `web/src/canciones/` y su ficha en `web/src/catalogo.ts`; el nivel se calcula solo.
Las lecciones van en `web/src/lecciones/`. En los `.txt`: `D:` derecha, `I:` izquierda, `C4:2` dos pulsos,
`C4+E4` acorde, `C4@1` dedo, `posD=C4` posición de cinco dedos, `-` silencio, `|` fin de compás.
Las lecciones y actividades se anotan en `web/src/camino.ts`: una lección puede ser una partitura propia, un trozo de una obra (`archivo`, `tramo`, `manos`) o la obra entera; cada letra del ritmo es una figura (`n` negra, `c` corchea, `s` silencio).

## Licencia

El código es [MIT](LICENSE). La música, los sonidos y las tipografías conservan la suya:

## Origen de la música y los sonidos

- Los `.mid` vienen de [Mutopia Project](https://www.mutopiaproject.org/), todos marcados como dominio público.
- Los `.txt` son arreglos propios de obras en dominio público.
- Sonido: [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano), de Alexander Holm, CC BY 3.0 (recortado a mono y 6 s).
- Oído avanzado: modelo de Taegyun Kwon, Dasaem Jeong y Juhan Nam, [Polyphonic Piano Transcription Using Autoregressive Multi-State Note Model](https://arxiv.org/abs/2010.01104) (ISMIR 2020), desde [online_amt](https://github.com/jdasam/online_amt), licencia MIT ([texto](oido/LICENCIA-MODELO)). Entrenado con [MAESTRO](https://magenta.tensorflow.org/datasets/maestro), CC BY-NC-SA 4.0. Pesos pasados a 8 bits.
- Signos musicales: subconjunto de Bravura, de Steinberg, SIL OFL 1.1 (`web/src/signos-OFL.txt`).

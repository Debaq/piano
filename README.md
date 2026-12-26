# Piano

App para aprender piano en tablet y celular, en español y gratis. Escucha el piano por cable MIDI o por micrófono, se instala desde el navegador y funciona sin internet.

**Usarla:** https://debaq.github.io/piano/ (en Chrome o Safari, «Agregar a pantalla de inicio»). En iPhone y iPad se usa con micrófono, porque Safari no admite MIDI.

**La idea que guía cada decisión:** la mayoría abandona el piano por frustración. La app premia el esfuerzo, ofrece siempre una salida más fácil (más lento, una mano, un trozo) y nunca castiga la ausencia.

## Qué tiene

**Aprender**
- 388 lecciones en 48 unidades y 6 etapas, de «Primeros pasos» a «Avanzado». 93 son actividades sin partitura que tocar: palmas, tempo, canto, dictado, lectura, signos y gimnasia de dedos.
- 84 canciones y obras, libres de derechos, con el nivel calculado y que se abren al avanzar. También se pueden agregar archivos MIDI propios.
- Práctica paso a paso, con ritmo o solo escuchando; una mano mientras la app toca la otra; por trozos y a otra velocidad. En cascada o en partitura.
- Las ayudas (nombres, dedos, teclas marcadas) se retiran de a poco. Notas en Do Re Mi o en cifrado inglés.
- 15 personajes que enseñan, conversan y tienen voz.

**Sala de lectura**
- Primera vista: melodías inventadas en el momento, en 8 niveles que se ajustan a cada persona.
- Ojos adelante: una hoja tapa lo que se está tocando.
- Distancias, acordes de un vistazo, escribir la nota con el dedo y 21 signos con su sonido.
- Mapa de notas: guarda cuáles cuestan y las repite más.

**Sala de juegos:** Concierto (con el piano o en la pantalla), Atrapa la nota, Eco, Memorice y Equilibrista.

**Para volver cada día:** reto diario, rachas con comodines, sorpresas, repaso de los compases que cuestan y resumen de la semana.

**Premios:** estrellas, 142 medallas, teclas blancas y negras para la tienda y la Gramola, 12 compositores para coleccionar, y pieles, efectos, fondos y sonidos para el piano. Todo se gana tocando; no se paga nada.

**Piano y sonido**
- Ajuste al tamaño del teclado y entrenamiento del micrófono con cada piano.
- Oído avanzado (de prueba): una red neuronal que corre en el mismo aparato y se descarga al activarla.

**Personas:** varias en el mismo aparato, sin cuentas. Todo queda guardado en él y se puede llevar a otro con una copia de respaldo.

## Desarrollo

Motor de práctica en Rust (WebAssembly), interfaz en TypeScript con Vite. Requiere Rust con `wasm32-unknown-unknown` y `wasm-bindgen` 0.2.130.

    cd web
    npm install
    npm run dev       # desarrollo
    npm run build     # genera web/dist
    npm run preview   # sirve web/dist en http://localhost:4173

Tests: `cd motor && cargo test` y `cd oido && cargo test --release`.

### Pruebas de pantalla

Robots que usan la app como una persona: tocan por MIDI y micrófono simulados, abren las lecciones, juegan y restauran respaldos. Están en `web/pruebas/` y requieren Node 22.13 o más, Chromium y ffmpeg.

    npm run build
    npm run pruebas                  # todas, unos 12 minutos
    npm run pruebas juegos lectura   # solo esos archivos
    node pruebas/app.mjs ruta        # un caso, con los servidores ya andando (puertos 4179 y 4183)

Van de a dos para no llenar la memoria. Capturas y registros quedan en `web/pruebas/salida/`. Si Chromium no está en `/usr/bin/chromium`, se indica con la variable `CHROMIUM`. Los tiempos dependen del equipo: una falla con otra carga encima se repite a solas.

Cada push a `main` corre los tests y publica en GitHub Pages. La versión que se ve en la app es el commit.

Para probar en una tablet Android por USB, con depuración activa: `adb reverse tcp:4173 tcp:4173` y abrir `http://localhost:4173` en Chrome.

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

### Reglas del código

- Lo ganado (estrellas, medallas, saldo) se deriva del avance. Solo se guarda lo que no se puede calcular.
- Una clave nueva de `localStorage` por persona se anota en `ES_MIA` (`guardado.ts`) y en `juntar` (`respaldo.ts`); si no, no entra en la copia de respaldo.
- El contenido nuevo del camino va en unidades nuevas, para no «descompletar» las que alguien ya terminó.
- Solo música en dominio público o de licencia libre, y que sirva para piano.

## Agregar canciones

Archivo `.txt` o `.mid` en `web/src/canciones/` y su ficha en `web/src/catalogo.ts`; el nivel se calcula solo.
Las lecciones van en `web/src/lecciones/`. En los `.txt`: `D:` derecha, `I:` izquierda, `C4:2` dos pulsos,
`C4+E4` acorde, `C4@1` dedo, `posD=C4` posición de cinco dedos, `-` silencio, `|` fin de compás.
Las lecciones y actividades se anotan en `web/src/camino.ts`: una lección puede ser una partitura propia, un trozo de una obra (`archivo`, `tramo`, `manos`) o la obra entera; cada letra del ritmo es una figura (`n` negra, `c` corchea, `s` silencio).

## Qué sigue

**Probar en aparatos reales**
- Oído avanzado con pianos y salas reales, sobre todo en acordes suaves y con gente hablando.
- En iPhone: el tamaño de las teclas en los juegos, la inclinación en Equilibrista y si el dedo tapa la nota en «Escribe».

**Después de esas pruebas**
- Reentrenar el Oído avanzado, si hace falta. Etapas y costos en [docs/plan-reentrenar-oido.md](docs/plan-reentrenar-oido.md).

**Mejoras**
- Correr las pruebas de pantalla en GitHub antes de publicar; hoy se corren a mano.
- Más canciones populares libres, en especial intermedias.
- Mostrar matices, staccato, ligaduras y pedal en las partituras de las lecciones; hoy solo se enseñan en «Signos».
- Mostrar por MIDI si el pedal se cambia a tiempo, sin bajar puntaje. Hoy la app no lee el pedal; a quien no tiene le enseña a ligar con los dedos.
- Lectura a primera vista con ritmo, sin que la app espere.

**Ideas**
- Más personalización: sonidos de metrónomo, acompañante, títulos junto al nombre y colores de la app.

## Licencia

El código es [MIT](LICENSE). La música, los sonidos y las tipografías conservan la suya:

## Origen de la música y los sonidos

- Los `.mid` vienen de [Mutopia Project](https://www.mutopiaproject.org/), todos marcados como dominio público.
- Los `.txt` son arreglos propios de obras en dominio público.
- Sonido: [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano), de Alexander Holm, CC BY 3.0 (recortado a mono y 6 s).
- Oído avanzado: modelo de Taegyun Kwon, Dasaem Jeong y Juhan Nam, [Polyphonic Piano Transcription Using Autoregressive Multi-State Note Model](https://arxiv.org/abs/2010.01104) (ISMIR 2020), desde [online_amt](https://github.com/jdasam/online_amt), licencia MIT ([texto](oido/LICENCIA-MODELO)). Entrenado con [MAESTRO](https://magenta.tensorflow.org/datasets/maestro), CC BY-NC-SA 4.0. Pesos pasados a 8 bits.
- Signos musicales: subconjunto de Bravura, de Steinberg, SIL OFL 1.1 (`web/src/signos-OFL.txt`).

# Piano

App para aprender piano en tablet y celular, en español y gratis. Escucha el piano por cable MIDI o por micrófono, se instala desde el navegador y funciona sin internet.

**Usarla:** https://debaq.github.io/piano/ (en Chrome o Safari, «Agregar a pantalla de inicio»). En iPhone y iPad se usa con micrófono, porque Safari no admite MIDI.

**La idea que guía cada decisión:** la mayoría abandona el piano por frustración. La app premia el esfuerzo, ofrece siempre una salida más fácil (más lento, una mano, un trozo) y nunca castiga la ausencia.

## Qué tiene

**Aprender**
- 388 lecciones en 48 unidades y 6 etapas, de «Primeros pasos» a «Avanzado». 93 son actividades sin partitura que tocar: palmas, tempo, canto, dictado, lectura, signos y gimnasia de dedos.
- 245 canciones y obras, libres de derechos, con el nivel calculado. Se abren al juntar estrellas, en la Gramola o comprándolas con teclas en la Tienda. También se pueden agregar archivos MIDI propios.
- Casi todas en varias versiones: Fácil (melodía y bajo), Original y Desafío (con octavas). El avance va por separado; las estrellas valen igual.
- Práctica paso a paso, con ritmo o solo escuchando; una mano mientras la app toca la otra; por trozos y a otra velocidad. En cascada o en partitura.
- Al terminar dice qué salió bien y qué mejorar (notas, mano, compás o ritmo), con un ejercicio para cada cosa. A tiempo marca las notas que llegan antes o tarde.
- Glosario de 45 conceptos con dibujos animados y sonido, con buscador y separado en lo ya visto y lo que viene; cada uno aparece también en la lección que lo estrena.
- Las partituras de las lecciones traen matices, staccato, acentos, ligaduras y pedal, y al escucharlas suenan así.
- Las ayudas (nombres, dedos, teclas marcadas) se retiran de a poco. Notas en Do Re Mi o en cifrado inglés.
- Evaluar mi nivel, en cualquier momento: un trozo por etapa, leyendo. Cada uno que sale adelanta una etapa y da teclas blancas y negras; las estrellas siguen por ganar.
- Una lección a medias se retoma en el compás donde quedó.
- 15 personajes que enseñan, conversan y tienen voz.

**Sala de lectura**
- Primera vista: melodías inventadas en el momento, en 8 niveles que se ajustan a cada persona.
- Sin parar: un compás de cuenta y el pulso no espera. Se cuentan los compases seguidos, no las notas, y la velocidad se ajusta sola.
- Ojos adelante: una hoja tapa lo que se está tocando.
- Distancias, acordes de un vistazo, escribir la nota con el dedo y 21 signos con su sonido.
- Mapa de notas: guarda cuáles cuestan y las repite más.

**Sala de juegos:** Concierto (con el piano o en la pantalla), Atrapa la nota, Eco, Memorice y Equilibrista.

**Para volver cada día:** reto diario, rachas con comodines, sorpresas, repaso de los compases que cuestan y resumen de la semana.

**Premios:** estrellas, 142 medallas, teclas blancas y negras para la tienda y la Gramola, 12 compositores para coleccionar, y pieles, efectos, fondos y sonidos para el piano; también metrónomos y colores para la app. Un título junto al nombre y un personaje amigo que acompaña. Todo se gana tocando; no se paga nada.

**Piano y sonido**
- Pedal: por MIDI, muestra si el pie cambia después de la mano, sin tocar el puntaje. A quien no tiene, le enseña a ligar con los dedos.
- Ajuste al tamaño del teclado y entrenamiento del micrófono con cada piano.
- Oído avanzado (de prueba): una red neuronal que corre en el mismo aparato y se descarga al activarla.

**Personas:** varias en el mismo aparato, sin cuentas. Todo queda guardado en él y se puede llevar a otro con la cámara (uno muestra una tira de códigos QR y el otro la lee, sin internet) o con una copia de respaldo en un archivo.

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
    npm run pruebas cambios          # solo las que miran lo que cambió, desde lo publicado
    npm run pruebas juegos lectura   # solo esos archivos
    node pruebas/app.mjs ruta        # un caso, con los servidores ya andando (puertos 4179 y 4183)

Van de a dos para no llenar la memoria. Capturas y registros quedan en `web/pruebas/salida/`. Si Chromium no está en `/usr/bin/chromium`, se indica con la variable `CHROMIUM`. Los tiempos dependen del equipo: una falla con otra carga encima se repite a solas.

Cada push a `main` corre los tests y publica en GitHub Pages. Aparte, `pruebas.yml` corre las pruebas de pantalla que miran lo que cambió, y todas una vez por semana; no frena la publicación, y si algo falla deja las capturas y registros en la página de esa corrida. La versión que se ve en la app es el commit.

Para probar en una tablet Android por USB, con depuración activa: `adb reverse tcp:4173 tcp:4173` y abrir `http://localhost:4173` en Chrome.

## Cómo está hecho

- `motor/src/lib.rs`: avanza la canción, espera al alumno y evalúa.
- `motor/src/cancion.rs`: lee la notación propia y archivos MIDI.
- `motor/src/signos.rs`: matices, ligaduras, staccato, acentos y pedal de la notación propia, y cómo suenan.
- `web/src/grabar.ts`: «Grabar», en Mi piano. Entrega un WAV con el sonido y las teclas tocadas en pantalla o por cable, para medir los Oídos con pianos de verdad.
- `web/src/toma.ts`: «Grabarme», en cada canción. Graba con `MediaRecorder` el micrófono o, por cable y en pantalla, el sonido directo de la app sin metrónomo. Quedan las últimas 30 en IndexedDB (`piano-tomas`); no van en el respaldo.
- `web/src/evaluacion.ts`: «Evaluar cómo te oigo», en Mi piano. Entrega un WAV con el sonido y las mediciones; se lee con `node pruebas/leer-evaluacion.mjs archivo.wav`, que además lo pasa por el Oído clásico.
- `web/src/nivelacion.ts`: los trozos de «Evaluar mi nivel», qué hace falta para pasar cada etapa y cuánto paga. También guarda dónde quedó cada lección a medias.
- `web/src/mi-teclado.ts` y `altura.ts`: «Mostrar mi piano». Toca la primera tecla y la última, y sale el tamaño y la octava. A quien toca nunca se le piden nombres con octava ni contar.
- `web/src/fuentes.ts`: carga las tipografías y repinta lo que lleva signos cuando llegan. `vigilia.ts`: pantalla encendida mientras se toca, y desde cuándo ya no cuenta como práctica.
- `web/src/recordatorio.ts` y `web/public/aviso.js`: recordatorio diario, sin servidor. `web/src/novedades.ts`: lo que se cuenta una vez al actualizar.
- `motor/src/versiones.rs`: arma la versión Fácil y el Desafío de cualquier canción, también de los MIDI propios. `web/src/versiones.ts` decide cuáles se ofrecen.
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
- `web/src/laminas.ts`: los dibujos animados de cada concepto, qué lección estrena cada uno y el glosario.
- `web/src/mejorar.ts`: qué decir al terminar y con qué ejercicio practicarlo.
- `web/src/pedal.ts`: mira si el pedal se cambia a tiempo en cada compás.
- `web/src/retos.ts`, `repaso.ts` y `resumen.ts`: reto del día, compases que cuestan y resumen de la semana.
- `web/src/respaldo.ts`: copia de respaldo en un archivo y cómo se junta al restaurar.
- `web/src/traspaso.ts` y `cuadros.ts`: pasar el avance por la cámara. La copia se comprime y se reparte en QR de 400 bytes que se van turnando. Si con las canciones propias pasa de 60 códigos, van sin ellas.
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
Signos: `C4:2'` staccato, `C4:2^` acento, `( … )` ligadura, `pp p mf f ff` matices, `<` y `>` reguladores hasta `!` o el próximo matiz, `Ped … *` pedal.
Las lecciones y actividades se anotan en `web/src/camino.ts`: una lección puede ser una partitura propia, un trozo de una obra (`archivo`, `tramo`, `manos`) o la obra entera; cada letra del ritmo es una figura (`n` negra, `c` corchea, `s` silencio).

## Qué sigue

**Probar en aparatos reales**
- El recordatorio con la app cerrada, en Chrome de Android con la app instalada.
- El pedal por MIDI con un piano real: si el plazo para cambiarlo (0,6 s) resulta cómodo.
- Oído avanzado con pianos y salas reales, sobre todo en acordes suaves y con gente hablando.
- Pasar el avance con la cámara entre teléfonos y tablets, sobre todo con cámaras simples y desde un iPhone.
- En iPhone: el tamaño de las teclas en los juegos, la inclinación en Equilibrista y si el dedo tapa la nota en «Escribe».

**Después de esas pruebas**
- Reentrenar el Oído avanzado, si hace falta. Etapas y costos en [docs/plan-reentrenar-oido.md](docs/plan-reentrenar-oido.md).

**Mejoras**
- Matices, ligaduras y pedal también en las obras de Mutopia: su MIDI no los trae.

## Licencia

El código es [MIT](LICENSE). La música, los sonidos y las tipografías conservan la suya:

## Origen de la música y los sonidos

- Los `.mid` vienen de [Mutopia Project](https://www.mutopiaproject.org/), todos marcados como dominio público, salvo los que siguen.
- «Light Thought» y «Danse Morialta», de Kevin MacLeod ([incompetech.com](https://incompetech.com)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Pasadas a MIDI desde sus partituras; a «Danse Morialta» se le quitaron los compases 48 a 70.
- «Monkeys Spinning Monkeys», «Fluffing a Duck», «Barroom Ballet», «Heartbreaking», «Waltz of Treachery», «The Bandit» y «Music Box Theme», también de Kevin MacLeod y CC BY 4.0, en transcripción de Kaesi Green. Pasadas a MIDI desde sus partituras, sin repeticiones ni adornos; «Music Box Theme» suena más grave que el original.
- Ciento cuatro vienen de partituras de MuseScore marcadas CC0 o dominio público, de compositores en dominio público, sacadas del conjunto [PDMX](https://zenodo.org/records/15571083) (Long, Novack, Berg-Kirkpatrick y McAuley, CC BY 4.0) y pasadas a MIDI sin adornos ni repeticiones. Los matices, ligaduras, puntos y pedal van dentro del MIDI, como textos `s:clase:mano:largo`: `gnossienne`, `habanera`, `cumparsita`, `barbero`, `guillermo-tell`, `jupiter`, `salvajes`, `preludio-999`, `preludio-934`, `preludio-924`, `preludio-928`, `preludio-933`, `escipion`, `burlesca`, `septima`, `sonatina-fa`, `sonatina-sol`, `adeste`, `campesino`, `melodia`, `piececita`, `estudio-68`, `huerfano`, `siciliana-68`, `romance-68`, `segador`, `primera-pena`, `tarareo`, `coral-68`, `easy-winners`, `papageno`, `minueto-k1`, `la-manana`, `gondola-19`, `tarantela`, `vals-lam`, `moscardon`, `hada`, `alondra`, `nocturno-field`, `polovtsianas`, `primavera`, `sorpresa-haydn`, `marcha-eslava`, `salley`, `pesebre`, `suenos-facil`, `liadov`, `aria-515`, `minueto-132`, `minueto-113`, `cabeza`, `preludio-ravel`, `militar`, `minueto-15c`, `allegro-k3`, `minueto-k1f`, `minueto-k1e`, `minueto-k5`, `polonesa-mozart`, `la-mano`, `cazador`, `soldados-68`, `primavera-68`, `luna`, `valenki`, `scarlatti-208`, `scarlatti-34`, `gurlitt`, `octubre`, `vals-39`, `chopin-carnaval`, `arrullo-124`, `nimrod`, `pompa`, `folclorica`, `danza-alemana`, `radetzky`, `invencion2`, `invencion15`, `invencion5`, `preludio-935`, `wachet`, `adagio-974`, `mandolinas`, `diabelli`, `arroyo`, `chopin23`, `chopin1`, `agitato`, `scaramouche`, `bruyeres`, `mariposa`, `album-47`, `serenata`, `galop`, `dormirse`, `mayo`, `vals-beethoven`, `sonata16`, `pineapple`, `scriabin`, `chelo`, `america`.
- Los `.txt` son arreglos propios de obras en dominio público. Las melodías de las populares irlandesas, escocesas, galesas e inglesas se cotejaron en [The Session](https://thesession.org), y las de «Santa Lucía» y «Kalinka», en la colección ABC de John Chambers. Las de las treinta más fáciles, en las partituras de Wikipedia, [Flutetunes](https://www.flutetunes.com), [Mama Lisa](https://www.mamalisa.com) y The Session.
- Sonido: [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano), de Alexander Holm, CC BY 3.0 (recortado a mono y 6 s).
- Oído avanzado: modelo de Taegyun Kwon, Dasaem Jeong y Juhan Nam, [Polyphonic Piano Transcription Using Autoregressive Multi-State Note Model](https://arxiv.org/abs/2010.01104) (ISMIR 2020), desde [online_amt](https://github.com/jdasam/online_amt), licencia MIT ([texto](oido/LICENCIA-MODELO)). Entrenado con [MAESTRO](https://magenta.tensorflow.org/datasets/maestro), CC BY-NC-SA 4.0. Pesos pasados a 8 bits.
- Códigos QR: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), de Kazuhiko Arase, MIT, y [jsQR](https://github.com/cozmo/jsQR), Apache 2.0.
- Signos musicales: subconjunto de Bravura, de Steinberg, SIL OFL 1.1 (`web/src/signos-OFL.txt`).

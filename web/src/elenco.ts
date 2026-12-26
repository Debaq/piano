// El elenco: quién enseña cada cosa, cómo se dibuja y qué dice. La animación está en animar.ts.
export type Quien = 'tempo' | 'clavelina' | 'grave' | 'ocho' | 'coral' | 'eco' | 'trebol' | 'bemol' | 'pausa' | 'legato' | 'presta' | 'sincopa' | 'cola' | 'memo' | 'chispa';
export type Animo = 'hola' | 'feliz' | 'sigue';
export type Linea = [Quien, string];

interface Personaje {
  nombre: string; que: string; tema: string; color: string;
  /** Altura y velocidad de su voz, si lee en voz alta. */
  voz: [number, number];
  /** Sobre un lienzo de 120 × 146, con los pies en 136. */
  dibujo(animo: Animo): string;
  saluda: string[]; bien: string[]; casi: string[];
  /** Curiosidades y consejos. */
  dato: string[];
}

const TINTA = '#2a1a3e';
const ojos = (x1: number, x2: number, y: number, r = 8) =>
  `<g class="ojos" style="transform-origin:60px ${y}px"><circle cx="${x1}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x2}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x1 + 1.5}" cy="${y + 1}" r="${r / 2}" fill="${TINTA}"/><circle cx="${x2 - 1.5}" cy="${y + 1}" r="${r / 2}" fill="${TINTA}"/></g>`;
const boca = (animo: Animo, y: number, x = 60) => animo === 'feliz'
  ? `<path d="M${x - 10} ${y}h20a10 10 0 0 1-20 0z" fill="${TINTA}"/>` : `<path d="M${x - 8} ${y + 1}q8 ${animo === 'hola' ? 8 : 5} 16 0" class="trazo"/>`;
/** Los dos brazos, arriba si está feliz y saludando si dice hola. */
const brazos = (animo: Animo, color: string, y = 92, x = 24, grosor = 8) => `<g stroke="${color}" stroke-width="${grosor}">
  <path class="brazo izq" d="M${x} ${y}Q${x - 16} ${animo === 'feliz' ? `${y - 12} ${x - 18} ${y - 30}` : `${y + 8} ${x - 14} ${y + 22}`}"/>
  <path class="brazo der" d="M${120 - x} ${y}Q${136 - x} ${animo === 'sigue' ? `${y + 8} ${134 - x} ${y + 22}` : `${y - 12} ${138 - x} ${y - 30}`}"/></g>`;
const pies = (color: string, a = 44, b = 76) => `<path d="M${a} 130v6M${b} 130v6" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`;

export const ELENCO: Record<Quien, Personaje> = {
  tempo: {
    nombre: 'Tempo', que: 'el metrónomo', tema: 'Pulso y ritmo', color: '#e8502f', voz: [1.15, 1.05],
    dibujo: a => `${brazos(a, '#a52e10')}<path d="M36 128v8M84 128v8" stroke="${TINTA}" stroke-width="9" stroke-linecap="round"/>
      <path d="M39 18Q41 8 51 8h18q10 0 12 10l20 100q2 12-10 12H29q-12 0-10-12z" fill="#e8502f"/><path d="M19 118q-2 12 10 12h62q12 0 10-12l-1-6q0 8-10 8H30q-10 0-10-8z" fill="#a52e10"/>
      <path d="M45 24q1-6 7-6h16q6 0 7 6l9 48H36z" fill="${TINTA}"/><g class="pendulo"><path d="M60 72V26" stroke="#f3eff9" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="40" r="7" fill="#ffb800"/></g>${ojos(46, 74, 90)}${boca(a, 103)}`,
    saluda: ['¡Tic, tac! Te estaba esperando.', 'Hoy vamos a tu velocidad. Yo sé ir muy lento.', 'Un ratito cada día le gana a tres horas el domingo.'],
    bien: ['¡Eso! Ni yo voy tan parejo.', '¡Tic, tac, tremendo!', 'Se me mueve la aguja de la emoción.', 'Ese pulso ya es tuyo.'],
    casi: ['Bajemos la velocidad. Lento también es música.', 'Cuenta en voz alta conmigo: uno, dos, tres, cuatro.', 'Una mano primero. Yo te espero, es lo mío.'],
    dato: ['El metrónomo se patentó en 1815. Beethoven fue de los primeros en anotar sus tempos con él.', 'Si te equivocas siempre en el mismo lugar, no es mala suerte: es que ahí vas muy rápido.', 'Andante viene de andar. Es la velocidad de un paseo.', 'Tu corazón en reposo va cerca de Andante. Traes un metrónomo de fábrica.'],
  },
  clavelina: {
    nombre: 'Clavelina', que: 'la clave de Sol', tema: 'Leer partituras', color: '#c23b7e', voz: [1.35, 1],
    dibujo: a => `${brazos(a, '#8f2459', 96, 28)}${pies('#8f2459')}
      <path d="M62 60C40 44 52 6 68 8c14 2 8 30-10 44" fill="none" stroke="#8f2459" stroke-width="9" stroke-linecap="round"/>
      <path d="M60 46c24 0 38 20 38 44s-14 42-38 42-38-18-38-42 14-44 38-44z" fill="#e0559b"/>
      <path d="M60 126c-16 0-25-10-25-22 0-10 8-17 18-17 9 0 15 6 15 13 0 6-4 10-9 10" transform="translate(4 4)" fill="none" stroke="#c23b7e" stroke-width="6" stroke-linecap="round"/>
      <circle cx="34" cy="90" r="6" fill="#f7a3cb"/><circle cx="86" cy="90" r="6" fill="#f7a3cb"/>${ojos(46, 74, 76)}${boca(a, 89)}`,
    saluda: ['Hola, soy Clavelina. ¿Leemos algo bonito?', 'Las notas no muerden. Se sientan en líneas y espacios, nada más.', 'Me peiné para la ocasión: puro rizo.'],
    bien: ['¡Lo leíste de corrido!', 'Eso se lee y se oye precioso.', '¡Sol, Sol, Sol! Digo, ¡bravo!', 'Tus ojos ya van delante de tus manos.'],
    casi: ['Mira si la nota sube o baja, antes de pensar en su nombre.', 'Lee un compás completo antes de tocarlo. Vale la pena.', 'Busca el Do central y cuenta desde ahí.'],
    dato: ['Mi rizo termina en la segunda línea: esa es la del Sol. Por eso me llamo así.', 'Soy una letra G antigua, adornada durante siglos por copistas con mucho tiempo.', 'Lee un poquito más adelante de lo que tocas. Como cuando lees en voz alta.', 'Guido de Arezzo empezó a usar los nombres de las notas hace unos mil años.'],
  },
  grave: {
    nombre: 'Grave', que: 'el oso de los graves', tema: 'La mano izquierda', color: '#7a4a24', voz: [0.4, 0.85],
    dibujo: a => `${brazos(a, '#5e3617', 98, 24, 13)}${pies('#5e3617', 42, 78)}
      <circle cx="33" cy="36" r="12" fill="#7a4a24"/><circle cx="87" cy="36" r="12" fill="#7a4a24"/><circle cx="33" cy="36" r="6" fill="#c89a6b"/><circle cx="87" cy="36" r="6" fill="#c89a6b"/>
      <rect x="20" y="30" width="80" height="102" rx="38" fill="#8f5a2e"/><ellipse cx="60" cy="110" rx="24" ry="18" fill="#c89a6b"/>
      <ellipse cx="60" cy="78" rx="20" ry="15" fill="#e3c19a"/><ellipse cx="60" cy="70" rx="7" ry="5" fill="${TINTA}"/>${ojos(43, 77, 57, 7)}${boca(a, 79)}`,
    saluda: ['Hrmm. Hola. Siéntate por la izquierda.', 'Hoy huele a Do grave. Y un poco a miel.', 'No soy serio, es que hablo bajito.'],
    bien: ['Hrmm. Muy bien. Me gustó.', 'Eso retumbó bonito en la cueva.', 'Buena izquierda. De oso.', '¿Me das un abrazo? Con acorde.'],
    casi: ['Toca solo la izquierda. Hasta que se sepa sola el camino.', 'Pesa el brazo, no aprietes el dedo.', 'Respira. Los osos dormimos entre intento e intento.'],
    dato: ['La clave de Fa marca su línea con dos puntos. Esa es la mía.', 'Las cuerdas más graves del piano van forradas en cobre, para que pesen más.', 'Quien manda el ritmo casi siempre es la izquierda. No se lo digas a la derecha.', 'Bach escribía izquierdas que cantan. Por eso me cae bien.'],
  },
  ocho: {
    nombre: 'Ocho', que: 'el pulpo de las escalas', tema: 'Dedos y técnica', color: '#d1477a', voz: [1, 1.15],
    dibujo: a => `<g stroke="#b83a72" stroke-width="10" fill="none" stroke-linecap="round"><path d="M34 96Q20 112 30 134M48 100Q42 118 50 136M72 100Q78 118 70 136M86 96Q100 112 90 134"/></g>
      ${brazos(a, '#b83a72', 88, 26, 10)}<path d="M60 14c28 0 44 20 44 46 0 24-14 46-44 46S16 84 16 60c0-26 16-46 44-46z" fill="#e8649a"/>
      <circle cx="38" cy="34" r="5" fill="#f49fc2"/><circle cx="52" cy="26" r="3.500" fill="#f49fc2"/><circle cx="84" cy="38" r="4" fill="#f49fc2"/>
      <circle cx="33" cy="82" r="6" fill="#f49fc2"/><circle cx="87" cy="82" r="6" fill="#f49fc2"/>${ojos(44, 76, 64, 10)}${boca(a, 82)}`,
    saluda: ['¡Choca esos cinco! Y cinco, y cinco…', 'Hoy traje guantes. Ocho pares, por si acaso.', 'Suelta los hombros, sacude las manos y partimos.'],
    bien: ['¡Aplauso cuádruple!', 'Esos dedos ya se mandan solos.', 'Parejito, parejito. Qué gusto.', '¡Ni un tentáculo fuera de lugar!'],
    casi: ['Toca de a dos notas. Después cuatro. Después todas.', 'El dedo que falla casi siempre es el anterior. Míralo.', 'Muñeca suelta, dedos curvos. Y si duele, se para.'],
    dato: ['En las manos casi no hay músculos que doblen los dedos: están en el antebrazo y tiran con tendones.', 'Cinco minutos de escalas al día se notan más que una hora el sábado.', 'El anular y el meñique comparten cableado. Por eso les cuesta moverse solos.', 'Lento y perfecto se graba en la memoria. Rápido y con errores, también.'],
  },
  coral: {
    nombre: 'Coral', que: 'la canaria', tema: 'Cantar', color: '#e0a100', voz: [1.7, 1.1],
    dibujo: a => `<path d="M48 128v8M72 128v8" stroke="#e07b00" stroke-width="6" stroke-linecap="round"/><path d="M54 28q-6-16 2-20 2 10 6 14 4-12 12-12-2 12-8 20z" fill="#e0a100"/>
      <path d="M60 24c24 0 38 24 38 54 0 32-14 52-38 52S22 110 22 78c0-30 14-54 38-54z" fill="#ffc928"/><ellipse cx="60" cy="104" rx="22" ry="22" fill="#ffe58a"/>
      ${brazos(a, '#e0a100', 88, 25, 14)}<circle cx="34" cy="74" r="6" fill="#ff9d5c"/><circle cx="86" cy="74" r="6" fill="#ff9d5c"/>${ojos(45, 75, 58, 8)}
      ${a === 'sigue' ? '<path d="M50 70h20l-10 13z" fill="#e8671a"/>' : '<path d="M49 68q11-8 22 0l-11 6z" fill="#e8671a"/><path d="M52 75q8 14 16 0l-8-1z" fill="#c44e0c"/>'}`,
    saluda: ['¡Pío! ¿Calentamos la voz?', 'Buenos días, buenas tardes y buenas corcheas.', 'Canta aunque sea bajito. Yo no le cuento a nadie.'],
    bien: ['¡Qué trino, qué trino!', 'Se me erizaron las plumas.', '¡Otra, otra, otra!', 'Eso lo cantaste con los dedos.'],
    casi: ['Tararéala primero. Si la puedes cantar, la puedes tocar.', 'Escucha la nota y espera un segundo antes de cantarla.', 'Respira abajo, en la panza. Los hombros quietos.'],
    dato: ['Cantar lo que tocas te enseña a oírlo por dentro antes de que suene.', 'Los canarios machos cambian parte de su canto cada año. Yo también renuevo el repertorio.', 'Si una frase no te sale, cántala y fíjate dónde respiras. Ahí respira la mano.', 'Chopin mandaba a sus alumnos a oír ópera.'],
  },
  eco: {
    nombre: 'Eco', que: 'el murciélago', tema: 'El oído', color: '#6a4bb5', voz: [1.45, 1.2],
    dibujo: a => { const y = a === 'feliz' ? 44 : a === 'hola' ? 58 : 74; return `<path d="M50 126v10M70 126v10" stroke="#46307f" stroke-width="7" stroke-linecap="round"/>
      <path class="ala" d="M34 82Q14 ${y - 14} 0 ${y}q8 8 6 20 10-4 14 8 8-4 16 6z" fill="#46307f"/><g class="der"><path class="ala" d="M86 82Q106 ${y - 14} 120 ${y}q-8 8-6 20-10-4-14 8-8-4-16 6z" fill="#46307f"/></g>
      <path d="M32 50L22 8q22 6 30 28zM88 50L98 8Q76 14 68 36z" fill="#6a4bb5"/><path d="M34 40l-6-22q12 6 16 18zM86 40l6-22q-12 6-16 18z" fill="#c9a8f0"/>
      <path d="M60 30c22 0 34 18 34 46 0 34-12 54-34 54S26 110 26 76c0-28 12-46 34-46z" fill="#7f5fd0"/><ellipse cx="60" cy="106" rx="19" ry="19" fill="#a48be6"/>${ojos(45, 75, 64, 10)}${boca(a, 81)}<path d="M54 82l2.500 6 2.500-6z" fill="#fff"/>`; },
    saluda: ['Hola, hola, hola… Perdón, es la costumbre.', 'Cierra los ojos un segundo. ¿Qué oyes?', 'Yo soy quien te escucha por el micrófono. Tengo buen Oído.'],
    bien: ['¡Lo oí clarito, clarito, clarito!', 'Qué oído. Pareces de mi familia.', 'Eso resonó en toda la cueva.', '¡Bien, bien, bien!'],
    casi: ['¿Sube o baja? Con eso ya tienes la mitad.', 'Cántala por dentro antes de buscarla.', 'Pídeme que la repita. Repetir es lo mío.'],
    dato: ['Los murciélagos vemos con los oídos: gritamos agudo y escuchamos el rebote.', 'Una octava es el doble de vibraciones. Por eso suena a la misma nota.', 'El oído se entrena. Casi todo el mundo distingue mucho más de lo que cree.', 'El La del diapasón vibra 440 veces por segundo.'],
  },
  trebol: {
    nombre: 'Trébol', que: 'tres hojas, tres notas', tema: 'Acordes', color: '#2f8f46', voz: [1.2, 1],
    dibujo: a => `<path d="M60 84Q58 112 66 134" fill="none" stroke="#1f6b32" stroke-width="9" stroke-linecap="round"/>${brazos(a, '#1f6b32', 104, 44, 7)}
      <circle cx="60" cy="32" r="26" fill="#46b55f"/><circle cx="34" cy="70" r="27" fill="#3aa653"/><circle cx="86" cy="70" r="27" fill="#3aa653"/><circle cx="60" cy="62" r="25" fill="#46b55f"/>
      <path d="M60 12v14M16 76l12-4M104 76l-12-4" stroke="#8fe0a1" stroke-width="4" stroke-linecap="round"/><circle cx="35" cy="76" r="6" fill="#8fe0a1"/><circle cx="85" cy="76" r="6" fill="#8fe0a1"/>${ojos(47, 73, 60, 8)}${boca(a, 74)}`,
    saluda: ['¡Buenas! ¿Tónica, tercera o quinta?', 'Hoy amanecí en Do mayor.', 'Donde pisas tres notas, crece una canción.'],
    bien: ['¡Las tres a la vez! Qué armonía.', 'Eso cayó redondito.', 'Te ganaste una cuarta hoja.', 'Suena a primavera.'],
    casi: ['Forma el acorde en el aire y después baja la mano.', 'Busca la nota que se repite entre los dos acordes. Esa no se mueve.', 'Tócalo roto, de a una nota, y después junto.'],
    dato: ['Mayor o menor depende de una sola nota: la del medio.', 'Con tres acordes puedes acompañar cientos de canciones populares.', 'Un acorde invertido tiene las mismas notas, con otra abajo.', 'En el jazz me ponen una cuarta hoja: la séptima.'],
  },
  bemol: {
    nombre: 'Bemol', que: 'el gato negro', tema: 'Teclas negras y tonalidades', color: '#3b3358', voz: [0.75, 0.95],
    dibujo: a => `<path d="M92 122q24 2 20-26" fill="none" stroke="#2b2540" stroke-width="9" stroke-linecap="round"/><path d="M28 46L26 12l24 18zM92 46l2-34-24 18z" fill="#3b3358"/><path d="M33 34l-2-13 10 8zM87 34l2-13-10 8z" fill="#e58bb0"/>
      ${brazos(a, '#2b2540', 100, 28, 10)}${pies('#2b2540')}<path d="M60 74c22 0 32 14 32 34 0 16-12 24-32 24s-32-8-32-24c0-20 10-34 32-34z" fill="#3b3358"/><ellipse cx="60" cy="56" rx="40" ry="33" fill="#4a4170"/>
      <g class="ojos" style="transform-origin:60px 54px"><ellipse cx="43" cy="54" rx="10" ry="11" fill="#ffd84d"/><ellipse cx="77" cy="54" rx="10" ry="11" fill="#ffd84d"/><ellipse cx="44" cy="55" rx="3.500" ry="8" fill="${TINTA}"/><ellipse cx="76" cy="55" rx="3.500" ry="8" fill="${TINTA}"/></g>
      <path d="M55 67h10l-5 5z" fill="#e58bb0"/><path d="M52 ${a === 'feliz' ? '73q8 12 16 0' : '74q4 5 8 0 4 5 8 0'}" fill="${a === 'feliz' ? '#e58bb0' : 'none'}" stroke="#f3eff9" stroke-width="2.500" stroke-linecap="round"/>
      <path d="M14 62l16 3M14 74l16-3M106 62l-16 3M106 74l-16-3" stroke="#f3eff9" stroke-width="2" stroke-linecap="round"/><text x="60" y="116" text-anchor="middle" font-size="26" font-weight="800" fill="#ffd84d">b</text>`,
    saluda: ['Miau. Llegas justo a la hora de las negras.', 'Me acomodé en el Si bemol. Está tibio.', 'No traigo mala suerte. Traigo alteraciones.'],
    bien: ['Miau. Eso merece ronroneo.', 'Ni un pelo fuera de tono.', 'Caíste de pie, como yo.', 'Prrr, prrr, prrr.'],
    casi: ['Mira la armadura antes de empezar. Ahí está casi todo el secreto.', 'Acerca la mano al fondo de las teclas. Las negras te quedan a mano.', 'Un salto mal medido. Me pasa con las repisas.'],
    dato: ['Fa sostenido y Sol bemol son la misma tecla con dos nombres. Yo también tengo varios.', 'Las negras van de a dos y de a tres. Sin ellas, nadie encontraría el Do.', 'El signo del bemol nació de una b redonda. El becuadro, de una b cuadrada.', 'La escala más cómoda para la mano es la que tiene más negras.'],
  },
  pausa: {
    nombre: 'Pausa', que: 'la lechuza', tema: 'Silencios y descansos', color: '#4d7a8c', voz: [0.9, 0.8],
    dibujo: a => `<path d="M48 130v6M72 130v6" stroke="#e0902a" stroke-width="8" stroke-linecap="round"/><path d="M30 38L24 14l24 12zM90 38l6-24-24 12z" fill="#3c6272"/>
      <path d="M60 18c26 0 42 20 42 56 0 38-16 58-42 58S18 112 18 74c0-36 16-56 42-56z" fill="#5d8fa3"/><path d="M60 78c15 0 24 11 24 27s-9 25-24 25-24-9-24-25 9-27 24-27z" fill="#d5e6ec"/>
      <path d="M48 98q4 5 8 0M64 98q4 5 8 0M54 110q6 5 12 0" class="trazo" style="stroke:#8fb3c1"/>${brazos(a, '#3c6272', 84, 22, 13)}
      <circle cx="43" cy="56" r="19" fill="#d5e6ec"/><circle cx="77" cy="56" r="19" fill="#d5e6ec"/>${ojos(43, 77, 56, 12)}<path d="M54 68h12l-6 ${a === 'feliz' ? 14 : 10}z" fill="#e0902a"/>`,
    saluda: ['Shhh. Escucha el silencio antes de la primera nota.', 'Buenas noches. O buenos días, para mí es igual.', 'No hay apuro. Nunca hubo apuro.'],
    bien: ['Hasta los silencios te salieron afinados.', 'Uh-uh. Digo, ¡ajá!', 'Qué bien callaste.', 'Eso respiró solo.'],
    casi: ['Para un momento. Sacude las manos y vuelve.', 'Cuenta los silencios igual que las notas.', 'Quizás tu cabeza ya se cansó. Mañana sale solo, te lo digo por experiencia.'],
    dato: ['El sueño ayuda a fijar lo que practicaste. Mañana te va a salir mejor.', 'Un descanso corto cada veinte minutos rinde más que seguir de largo.', 'Hay una obra de John Cage en la que el pianista no toca ni una nota.', 'El silencio de negra se parece a un pajarito volando. No es casualidad que me guste.'],
  },
  legato: {
    nombre: 'Legato', que: 'el caracol', tema: 'Frases, pedal y expresión', color: '#8a5fb8', voz: [0.7, 0.65],
    dibujo: a => `<path d="M12 130q-4-14 12-16h60q8 0 8-12V62h20v52q0 22-22 22H22q-8 0-10-6z" fill="#d9b8ec"/><path d="M96 62L90 ${a === 'sigue' ? 44 : 34}M108 62l6-${a === 'sigue' ? 18 : 28}" stroke="#d9b8ec" stroke-width="5" stroke-linecap="round"/>
      <circle cx="48" cy="84" r="38" fill="#8a5fb8"/><path d="M48 84c0-6 9-6 9 2 0 10-18 11-18-2 0-17 28-18 28 2 0 23-38 24-38-3 0-27 38-31 46-4" fill="none" stroke="#5e3a88" stroke-width="5" stroke-linecap="round"/>
      <g class="ojos" style="transform-origin:102px ${a === 'sigue' ? 40 : 30}px"><circle cx="90" cy="${a === 'sigue' ? 42 : 32}" r="8" fill="#fff"/><circle cx="114" cy="${a === 'sigue' ? 42 : 32}" r="8" fill="#fff"/><circle cx="91" cy="${a === 'sigue' ? 43 : 33}" r="4" fill="${TINTA}"/><circle cx="113" cy="${a === 'sigue' ? 43 : 33}" r="4" fill="${TINTA}"/></g>
      <g class="der"></g><circle cx="98" cy="80" r="4" fill="#eb9cc7"/>${a === 'feliz' ? `<path d="M95 72h14a7 7 0 0 1-14 0z" fill="${TINTA}"/>` : '<path d="M96 73q6 6 12 0" class="trazo"/>'}`,
    saluda: ['Hooola. Venía desde ayer.', 'Sin apuro. Las frases largas son las mejores.', 'Traje mi casa y mi pedal.'],
    bien: ['Qué frase más larga y más linda.', 'Se deslizó. Y de eso yo sé.', 'Mmm. Otra vez, solo por gusto.', 'Eso no se tocó: se contó.'],
    casi: ['No sueltes una tecla hasta que llegue la otra.', 'Más despacio. No, más. Ahí.', 'Piensa hacia dónde va la frase. Después muévete.'],
    dato: ['Ligado significa que no hay hueco entre una nota y la otra. Como mi rastro.', 'El pedal derecho levanta todos los apagadores: las otras cuerdas también vibran.', 'Cristofori inventó el piano hacia 1700. Se llamó «clave con suave y fuerte».', 'Una frase tiene un punto más alto. Encuéntralo y camina hacia él.'],
  },
  presta: {
    nombre: 'Presta', que: 'la liebre', tema: 'Velocidad', color: '#c8752d', voz: [1.5, 1.35],
    dibujo: a => `<g class="orejas"><path d="M44 48C30 30 28 2 40 2s14 24 14 44zM76 48C90 30 ${a === 'sigue' ? '112 26 108 16S80 24 66 46' : '92 2 80 2S66 26 66 46'}z" fill="#d98a45"/><path d="M45 40c-8-12-9-28-4-28s7 14 8 28z" fill="#f6c9a0"/></g>
      ${brazos(a, '#b5662a', 100, 32, 9)}<path d="M36 132q-12 6-14 2 0-10 18-10zM84 132q12 6 14 2 0-10-18-10z" fill="#b5662a"/><ellipse cx="60" cy="108" rx="28" ry="25" fill="#d98a45"/><ellipse cx="60" cy="112" rx="16" ry="17" fill="#f9e2ca"/>
      <ellipse cx="60" cy="66" rx="34" ry="29" fill="#e59a55"/><circle cx="35" cy="76" r="6" fill="#f3b98a"/><circle cx="85" cy="76" r="6" fill="#f3b98a"/>${ojos(46, 74, 62, 9)}<path d="M55 73h10l-5 5z" fill="#8d3f1d"/>
      ${a === 'feliz' ? `<path d="M51 80h18a9 9 0 0 1-18 0z" fill="${TINTA}"/>` : ''}<path d="M56 80h8v8h-8z" fill="#fff" stroke="#d8c3ae"/>`,
    saluda: ['¡Hola-hola-hola! ¿Partimos ya?', '¡Preparados, listos…! Ah, ¿primero lento? Bueno.', 'Ya di tres vueltas a la casa. ¿Tú?'],
    bien: ['¡Zum! ¡Ni te vi pasar!', '¡Rápido y limpio! Lo mejor de lo mejor.', '¡Qué patas! Digo, ¡qué dedos!', '¡Llegaste a la meta con tiempo de sobra!'],
    casi: ['Me cuesta decirlo, pero… más lento.', 'Lenta perfecta tres veces. Después sube un poquito.', 'Toca solo las primeras notas de cada pulso, y rellena después.'],
    dato: ['Correr es tocar lento muchas veces. Me lo dijo una tortuga.', 'Czerny tuvo a Beethoven de maestro y a Liszt de alumno.', 'Para ir rápido, muévete menos: los dedos cerca de las teclas.', 'Presto es más rápido que Allegro. Prestissimo es lo que hago antes del desayuno.'],
  },
  sincopa: {
    nombre: 'Síncopa', que: 'la rana', tema: 'Blues, jazz y ritmos latinos', color: '#5a9e1f', voz: [0.85, 1.1],
    dibujo: a => `<path d="M20 134q-10-26 14-34l8 30zM100 134q10-26-14-34l-8 30z" fill="#4d8a18"/>${brazos(a, '#4d8a18', 98, 30, 9)}
      <circle cx="36" cy="44" r="17" fill="#6fbf2a"/><circle cx="84" cy="44" r="17" fill="#6fbf2a"/><path d="M60 40c30 0 46 16 46 36 0 14-8 22-18 26 4 22-6 32-28 32s-32-10-28-32c-10-4-18-12-18-26 0-20 16-36 46-36z" fill="#6fbf2a"/>
      <ellipse cx="60" cy="112" rx="20" ry="18" fill="#d8f0a8"/>${ojos(36, 84, 43, 11)}<path d="M30 74q30 ${a === 'feliz' ? '34 60 0z' : '18 60 0'}" style="fill:${a === 'feliz' ? '#8c2340' : 'none'}" class="trazo"/>
      <path d="M34 26q26-10 52 0l-6-18q-20-6-40 0z" fill="${TINTA}"/><path d="M24 29q36-14 72 0" stroke="${TINTA}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M36 21q24-8 48 0" stroke="#ffb800" stroke-width="4" fill="none"/>`,
    saluda: ['Croac. Llegué tarde, pero a tiempo.', '¿Sientes eso? Es el dos y el cuatro.', 'Pasa. En la charca hay ambiente.'],
    bien: ['¡Croac, croac! ¡Qué sabor!', 'Eso se movió solo.', 'Con ese ritmo te contrato para la charca.', '¡Azúcar! Digo, ¡mosquitos!'],
    casi: ['Marca el pulso con el pie y deja que la mano llegue tarde.', 'Di el ritmo en voz alta antes de tocarlo: ti-taa-ti.', 'La izquierda sola, en bucle, hasta que baile sin ti.'],
    dato: ['Una síncopa es un acento donde nadie lo espera. Soy yo.', 'El ragtime, de «ragged time», es tiempo rasgado.', 'El blues clásico da la vuelta en doce compases.', 'La habanera cubana viajó en barco y ayudó a nacer al tango.'],
  },
  cola: {
    nombre: 'Don Cola', que: 'el piano de cola', tema: 'Canciones y su historia', color: '#2a1a3e', voz: [0.55, 0.9],
    dibujo: a => `${brazos(a, '#46345f', 94, 18, 9)}<path d="M28 126v10M92 126v10" stroke="#46345f" stroke-width="9" stroke-linecap="round"/>
      <path d="M14 58Q8 8 54 6q30-2 36 18 4 14 18 18v16z" fill="#46345f"/><path d="M24 54Q20 16 54 15q22 0 27 14 4 12 16 20v5z" fill="#c99a4b"/><path d="M36 52V26M48 52V20M60 52V20M72 52V28" stroke="#f3dba4" stroke-width="2"/>
      <rect x="12" y="54" width="96" height="76" rx="14" fill="${TINTA}"/><rect x="20" y="106" width="80" height="18" rx="4" fill="#fff"/><path d="M31.500 106v18M43 106v18M54.500 106v18M66 106v18M77.500 106v18M89 106v18" stroke="#b9adc9" stroke-width="1.500"/><path d="M31.500 106v10M43 106v10M66 106v10M77.500 106v10M89 106v10" stroke="${TINTA}" stroke-width="6"/>
      ${ojos(42, 78, 76, 10)}<path d="M30 76a12 12 0 0 1 24 0 12 12 0 0 1-24 0zM66 76a12 12 0 0 1 24 0 12 12 0 0 1-24 0zM54 75q6-4 12 0" fill="none" stroke="#ffb800" stroke-width="2.500"/>${a === 'feliz' ? '<path d="M50 92h20a10 9 0 0 1-20 0z" fill="#fff"/>' : '<path d="M46 94q7-6 14 0 7-6 14 0" fill="none" stroke="#d3c5e6" stroke-width="5" stroke-linecap="round"/>'}`,
    saluda: ['Adelante, adelante. La banqueta es toda tuya.', 'Tengo ochenta y ocho dientes y todos míos.', '¿Qué me vas a contar hoy?'],
    bien: ['¡Bravo! De pie, señoras y señores.', 'Hacía años que no me tocaban así.', 'Eso me hizo vibrar la tapa.', 'Lo voy a contar en la próxima afinación.'],
    casi: ['Todas las canciones que conoces, alguien las tocó mal primero.', 'Escúchala una vez entera antes de volver a intentarlo.', 'Elige el trozo que cuesta y deja descansar el resto.'],
    dato: ['Un piano tiene unas 230 cuerdas. Entre todas tiran como varias toneladas.', 'Beethoven siguió componiendo cuando ya casi no oía.', 'Mozart tocaba con los ojos tapados para divertir a la gente. Tú primero destápatelos.', 'Muchos pianistas se saben la pieza cuando pueden empezarla desde cualquier parte.'],
  },
  memo: {
    nombre: 'Memo', que: 'el elefante', tema: 'Repasar y recordar', color: '#5b7fa6', voz: [0.6, 0.95],
    dibujo: a => `<ellipse cx="22" cy="62" rx="21" ry="29" fill="#5b7fa6"/><ellipse cx="98" cy="62" rx="21" ry="29" fill="#5b7fa6"/><ellipse cx="22" cy="62" rx="12" ry="19" fill="#e8b6c4"/><ellipse cx="98" cy="62" rx="12" ry="19" fill="#e8b6c4"/>
      ${pies('#4a6a8c', 44, 76)}${brazos(a, '#4a6a8c', 102, 30, 13)}<ellipse cx="60" cy="106" rx="33" ry="27" fill="#6e93ba"/><ellipse cx="60" cy="58" rx="35" ry="34" fill="#7ea3c9"/>${ojos(45, 75, 54, 8)}
      <path d="M60 66Q62 88 ${a === 'feliz' ? '80 88 92 82 88 70' : '58 100 50 110 42 102'}" fill="none" stroke="#4a6a8c" stroke-width="18" stroke-linecap="round"/><path d="M60 66Q62 88 ${a === 'feliz' ? '80 88 92 82 88 70' : '58 100 50 110 42 102'}" fill="none" stroke="#8fb3d6" stroke-width="13" stroke-linecap="round"/>
      <path d="M45 74q-3 9 4 12M75 74q3 9-4 12" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>`,
    saluda: ['Me acuerdo de ti. ¿Cómo no me voy a acordar?', 'Guardé lo que más te costó. Con cariño, eh.', 'Repasar no es volver atrás. Es dejarlo fijo.'],
    bien: ['Esto lo voy a recordar siempre.', 'Ese compás ayer no te salía. Yo me acuerdo.', '¡Trompetazo de felicitaciones!', 'Listo, lo saco de la lista.'],
    casi: ['Empieza un compás antes y toma vuelo.', 'Mañana lo vemos de nuevo. Yo te lo recuerdo.', 'Repítelo tres veces bien, no veinte apurado.'],
    dato: ['Repasar hoy, mañana y en unos días fija más que repetir todo junto.', 'Para memorizar, toca mirando lejos de las manos un compás a la vez.', 'Estudiar el final primero funciona: así siempre caminas hacia lo conocido.', 'Practicar trozos salteados cuesta más, y por eso se recuerda mejor.'],
  },
  chispa: {
    nombre: 'Chispa', que: 'la estrella', tema: 'Retos y premios', color: '#ffb800', voz: [1.6, 1.25],
    dibujo: a => `${brazos(a, '#e09a00', 74, 22, 8)}<path d="M42 100v35M78 100v35" stroke="#e09a00" stroke-width="8" stroke-linecap="round"/>
      <path d="M60 6q5 0 8 7l11 24 26 4q14 3 4 14L90 74l5 27q1 15-12 9L60 98l-23 12q-13 6-12-9l5-27L11 55q-10-11 4-14l26-4 11-24q3-7 8-7z" fill="#ffc533" stroke="#e09a00" stroke-width="3"/>
      <path d="M50 20l-6 14" stroke="#fff1bf" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="72" r="6" fill="#ff9a5c"/><circle cx="80" cy="72" r="6" fill="#ff9a5c"/>${ojos(48, 72, 58, 8)}${boca(a, 72)}`,
    saluda: ['¡Llegaste! ¡Encendamos algo!', '¿Listo el reto de hoy? ¡Es cortito!', 'Hoy huele a medalla.'],
    bien: ['¡Pum! ¡Fuegos artificiales!', '¡Esa estrella es prima mía!', '¡Brillaste más que yo!', '¡Que alguien traiga una vitrina!'],
    casi: ['¡Casi! Las estrellas también parpadean.', '¡Otra vez, que ya está por salir!', 'Una estrella hoy, otra mañana. Así se hacen los cielos.'],
    dato: ['Cada reto completo vale una estrella. Mañana hay otro distinto.', 'Tres estrellas en una lección es tocarla con 95 % o más.', 'Si cumples tu meta de minutos, también ganas una estrella.', 'Las estrellas abren canciones. Mira en Premios cuál viene.'],
  },
};

export const QUIENES = Object.keys(ELENCO) as Quien[];
const azar = <T>(x: T[]) => x[Math.floor(Math.random() * x.length)];
export const frase = (q: Quien, cual: 'saluda' | 'bien' | 'casi' | 'dato') => azar(ELENCO[q][cual]);

// ---------- Voz ----------

export const puedeHablar = 'speechSynthesis' in window;
/** Prefiere el español de América; si no hay, cualquiera. */
function vozEnEspanol() {
  const v = speechSynthesis.getVoices().filter(x => /^es/i.test(x.lang));
  return ['es-CL', 'es-MX', 'es-419', 'es-US'].map(l => v.find(x => x.lang.replace('_', '-') === l)).find(Boolean) ?? v[0];
}
export function hablar(q: Quien, texto: string) {
  if (!puedeHablar) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  const voz = vozEnEspanol();
  if (voz) u.voice = voz;
  u.lang = voz?.lang ?? 'es';
  [u.pitch, u.rate] = ELENCO[q].voz;
  speechSynthesis.speak(u);
}
export const callarVoz = () => { if (puedeHablar) speechSynthesis.cancel(); };

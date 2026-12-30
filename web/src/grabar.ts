// Grabar: lo que oye el micrófono y las teclas que se tocan, en la pantalla o por cable. Se va escribiendo en el pentagrama, y al final se vuelve a ver y oír.
import { buscaTonos } from './altura';
import { pielDe } from './apariencia';
import { contexto } from './audio';
import { $ } from './dom';
import { aparato, armarWav, entregar } from './evaluacion';
import { ajustes } from './guardado';
import * as microfono from './microfono';
import { BASE, CLAVE, SIGNO, SIGNOS, pasoDe } from './partitura';
import { COLOR, LETRA, TINTA, ajustarLienzo, dibujarTeclado, esNegra, medirTeclas, nombre, type Marca, type Tecla } from './teclado';
import { despierta } from './vigilia';

/** Segundos: más largo llenaría la memoria de una tablet modesta. */
const TOPE = 600;
/** Ancho mínimo de una tecla blanca, para acertarle con el dedo; con el celular acostado, menos, para que quepan dos octavas por piano. */
const [BLANCA, BLANCA_ACOSTADO] = [27, 20];
/** Desde el Do central, clave de Sol y piano agudo; antes, clave de Fa y piano grave. */
const CENTRAL = 60;
/** Segundos entre dos notas que se escriben como un acorde. */
const JUNTAS = 0.09;

/** `de`: quién dijo que sonó. `muestra` es el lugar en el audio; `hasta`, dónde se soltó. */
interface Toque { tono: number; de: 'pantalla' | 'cable' | 'oido'; muestra: number; hasta?: number; fuerza?: number }
/** Uno de los dos pianos de la pantalla. */
interface Piano { lo: number; hi: number; desde: number; lienzo: HTMLCanvasElement; menos: HTMLButtonElement; mas: HTMLButtonElement; teclas: Map<number, Tecla>; pintado?: string }
/** Lo mismo en segundos, para dibujarlo. */
interface Barra { tono: number; de: Toque['de']; ini: number; fin?: number }

export interface Marco {
  version: string;
  /** Las teclas y el pedal que llegan por cable. Sin nada, deja de avisar. */
  porCable(f?: { tecla(tono: number, fuerza: number): void; pedal(bajo: boolean): void }): void;
  avisar(texto: string): void;
  preguntar<T>(titulo: string, texto: string, botones: { valor: T; texto: string; detalle?: string }[]): Promise<T | undefined>;
  alSalir(): void;
}

const tiempo = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const colorDe = (tono: number) => COLOR[tono < CENTRAL ? 2 : 1];
export const enGrabar = () => !$('grabar').hidden;

export function grabar(m: Marco) {
  const hoja = $<HTMLCanvasElement>('gra-partitura'), principal = $<HTMLButtonElement>('gra-tocar'), otra = $<HTMLButtonElement>('gra-otra'), guarda = $<HTMLButtonElement>('gra-guardar');
  const nivel = $('gra-nivel').firstElementChild as HTMLElement;
  let estado: 'lista' | 'grabando' | 'hecha' = 'lista', viva = true, guardada = false;
  let muestra = 0, frecuencia = 0, bloques: Float32Array[] = [], toques: Toque[] = [], pedal: { muestra: number; bajo: boolean }[] = [];
  let barras: Barra[] = [], archivo: File | undefined, audio: HTMLAudioElement | undefined;
  const piano = (id: string, lo: number, hi: number, desde: number): Piano => {
    const e = $(id), [menos, mas] = e.querySelectorAll('button');
    e.hidden = hi - lo < 1;
    return { lo, hi, desde, lienzo: e.querySelector('canvas')!, menos, mas, teclas: new Map() };
  };
  const pianos = [piano('gra-agudo', Math.max(CENTRAL, ajustes.grave), ajustes.agudo, CENTRAL), piano('gra-grave', ajustes.grave, Math.min(CENTRAL - 1, ajustes.agudo), CENTRAL)].filter(p => p.hi > p.lo);
  let c = hoja.getContext('2d')!, corrida = 0, /** Espacio entre líneas; cambia de a poco. */ aire = 0, /** Dónde la dejó quien la arrastró. */ mirada: number | undefined, tope = 0;
  const dedos = new Map<number, number>();
  const partio = performance.now(), reloj = () => (estado === 'hecha' ? audio!.currentTime : (performance.now() - partio) / 1000);
  const largo = () => muestra / (frecuencia || 1);
  /** Cuándo habría empezado el audio según cada bloque de los últimos 2 s. El menor es el del bloque que menos esperó. */
  let partidas: { ms: number; cero: number }[] = [];
  /** Lugar en el audio de lo que pasa ahora. El sonido llega a saltos, y más en un equipo lento: contar solo lo recibido junta notas distintas. */
  const aqui = () => (partidas.length ? Math.max(0, Math.round((performance.now() - Math.min(...partidas.map(p => p.cero))) * frecuencia / 1000)) : muestra);

  // ---------- Pantalla ----------

  /** Todo el piano si cabe con teclas cómodas; si no, unas octavas y las flechas. */
  function medirPiano(p: Piano) {
    // Acostado, las flechas van al lado y le quitan ancho: primero se mira si cabe todo sin ellas.
    const flechas = p.menos.parentElement!, cuantas = () => Math.max(1, Math.floor(p.lienzo.clientWidth / (innerHeight <= 500 ? BLANCA_ACOSTADO : BLANCA) / 7)) * 12 - 1;
    flechas.hidden = true;
    const todas = p.hi - p.lo <= cuantas() + 1;
    flechas.hidden = todas;
    const w = p.lienzo.clientWidth, caben = cuantas();
    p.desde = todas ? p.lo : Math.max(p.lo, Math.min(p.hi - caben, p.desde));
    while (esNegra(p.desde)) p.desde--;
    p.menos.hidden = p.mas.hidden = todas;
    p.menos.disabled = p.desde <= p.lo;
    p.mas.disabled = p.desde + caben >= p.hi;
    p.teclas = medirTeclas(p.desde, todas ? p.hi : Math.min(p.hi, p.desde + caben), w).teclas;
    p.pintado = undefined;
  }
  const medidas = () => [hoja, ...pianos.map(p => p.lienzo)].map(l => `${l.clientWidth}x${l.clientHeight}`).join();
  let medido = '';
  function medir() {
    if (!hoja.clientWidth) return;
    pianos.forEach(medirPiano);
    // Las flechas cambian el alto: se ajusta después de saber si van.
    for (const p of pianos) ajustarLienzo(p.lienzo);
    c = ajustarLienzo(hoja);
    aire = 0;
    medido = medidas();
  }
  /** Si llega una nota fuera de lo que se ve, el piano se corre hasta ella. */
  const mostrar = (tono: number) => { const p = pianos.find(p => tono >= p.lo && tono <= p.hi); if (p && !p.teclas.has(tono)) { p.desde = tono - (tono % 12); medirPiano(p); } };

  function poner() {
    $('gra-subtitulo').textContent = `${tiempo(estado === 'hecha' && !audio!.paused ? audio!.currentTime : largo())}${estado === 'hecha' ? ` · ${barras.length} ${barras.length === 1 ? 'nota' : 'notas'}` : ''}`;
    principal.textContent = estado === 'lista' ? 'Grabar' : estado === 'grabando' ? 'Parar' : audio!.paused ? 'Escuchar' : 'Pausa';
    otra.hidden = guarda.hidden = estado !== 'hecha';
    $('grabar').classList.toggle('grabando', estado === 'grabando');
  }

  /** Las notas en el orden en que se tocaron; las que caen casi juntas forman un acorde. */
  function golpes() {
    const g: { ini: number; notas: Barra[] }[] = [];
    for (const b of barras) { const u = g.at(-1); if (u && b.ini - u.ini < JUNTAS) { if (!u.notas.some(n => n.tono === b.tono)) u.notas.push(b); } else g.push({ ini: b.ini, notas: [b] }); }
    return g;
  }
  function partitura(t: number, suenan: Barra[]) {
    // De arriba abajo: nombres, líneas de más, Sol, aire, Fa, líneas de más y nombres. Lo que no usan las notas tocadas agranda el pentagrama.
    const w = hoja.clientWidth, alto = hoja.clientHeight, tonos = barras.map(b => b.tono), agudas = tonos.filter(x => x >= CENTRAL), graves = tonos.filter(x => x < CENTRAL);
    const sobra = agudas.length ? Math.max(0.8, (Math.max(...agudas.map(x => pasoDe(Math.min(x, 84)))) - BASE[0]) / 2 - 3.3) : 0.8, falta = graves.length ? Math.max(0.8, (BASE[1] - Math.min(...graves.map(x => pasoDe(Math.max(x, 36))))) / 2 + 0.7) : 0.8;
    const franja = tonos.some(x => x > 84 || x < 36) ? 38 : 22;
    // Nunca menos de 2: sin alto daría cero o negativo, y las líneas de más no terminarían de dibujarse.
    const cabe = Math.max(2, Math.min((alto - 2 * franja) / (13.2 + sobra + falta), 17));
    aire = aire && Math.abs(cabe - aire) > 0.05 ? aire + (cabe - aire) * 0.2 : cabe;
    const e = aire, libre = Math.max(0, (alto - 2 * franja - (13.2 + sobra + falta) * e) / 2), sol = libre + franja + (sobra + 4) * e, lineas = [sol, sol + 9.2 * e], [GRIS, x0] = ['#8d7da3', Math.max(10, e)];
    const signo = (s: string, x: number, y: number) => { c.font = `${4 * e}px ${SIGNOS}`; c.fillText(s, x, y); };
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, alto);
    c.textBaseline = 'alphabetic'; c.fillStyle = GRIS;
    for (const l of lineas) for (let k = 0; k < 5; k++) c.fillRect(x0, l - k * e, w - x0, 1.4);
    c.fillStyle = TINTA; c.fillRect(x0, lineas[0] - 4 * e, 3, lineas[1] - lineas[0] + 4 * e + 1.4);
    c.textAlign = 'left';
    signo(CLAVE[0], x0 + 0.8 * e, lineas[0] - e); signo(CLAVE[1], x0 + 0.8 * e, lineas[1] - 3 * e);
    const x1 = x0 + 5.5 * e, paso = Math.max(4.2 * e, 46), g = golpes(), ahora = estado === 'hecha' ? g.findLastIndex(x => x.ini <= t + 0.02) : g.length - 1;
    // Sigue a la última nota, o a la que suena al escuchar.
    tope = Math.max(0, (g.length + 0.5) * paso - (w - x1));
    const destino = mirada ?? Math.min(tope, Math.max(0, (ahora + 1.5) * paso - (w - x1) * (estado === 'hecha' ? 0.6 : 1)));
    corrida += (destino - corrida) * (mirada === undefined ? 0.18 : 1);
    c.save(); c.beginPath(); c.rect(x1 - e, 0, w, alto); c.clip(); c.textAlign = 'center';
    g.forEach((x, i) => {
      const cx = x1 + (i + 0.5) * paso - corrida;
      if (cx < -paso || cx > w + paso) return;
      if (estado === 'hecha' && i === ahora && !audio!.paused) { c.fillStyle = '#ffe9b8'; c.beginPath(); c.roundRect(cx - paso * 0.46, 4, paso * 0.92, alto - 8, 12); c.fill(); c.fillStyle = GRIS; for (const l of lineas) for (let k = 0; k < 5; k++) c.fillRect(cx - paso * 0.46, l - k * e, paso * 0.92, 1.4); }
      for (const clave of [0, 1]) {
        const suyas = x.notas.filter(n => (n.tono < CENTRAL ? 1 : 0) === clave).sort((a, b) => a.tono - b.tono), linea = lineas[clave];
        if (!suyas.length) continue;
        // Muy lejos del pentagrama se escribe una octava más cerca, con su «8».
        const lejos = clave ? suyas[0].tono < 36 : suyas.at(-1)!.tono > 84, corre = lejos ? (clave ? 12 : -12) * Math.ceil((clave ? 36 - suyas[0].tono : suyas.at(-1)!.tono - 84) / 12) : 0;
        const pasos = suyas.map(n => pasoDe(n.tono + corre)), ys = pasos.map(p => linea - ((p - BASE[clave]) * e) / 2), sube = (Math.max(...ys) + Math.min(...ys)) / 2 > linea - 2 * e;
        c.fillStyle = GRIS;
        for (let l = linea + e; l <= Math.max(...ys) + 1; l += e) c.fillRect(cx - e, l, 2 * e, 1.4);
        for (let l = linea - 5 * e; l >= Math.min(...ys) - 1; l -= e) c.fillRect(cx - e, l, 2 * e, 1.4);
        const viva = suyas.some(n => suenan.includes(n)), color = viva ? colorDe(suyas[0].tono) : TINTA;
        c.fillStyle = color;
        let antes = -9, alLado = false;
        suyas.forEach((n, k) => {
          // Dos vecinas no caben en la misma columna.
          alLado = pasos[k] - antes === 1 && !alLado; antes = pasos[k];
          signo(SIGNO.negra, cx + (alLado ? 1.15 * e : 0), ys[k]);
          if (esNegra(n.tono)) signo(SIGNO.sostenido, cx - 1.4 * e, ys[k]);
        });
        c.fillRect(cx + (sube ? 0.5 : -0.58) * e, sube ? Math.min(...ys) - 3.3 * e : Math.min(...ys), 1.8, Math.max(...ys) - Math.min(...ys) + 3.3 * e);
        const letra = Math.max(12, Math.min(17, e * 1.15)), yn = clave ? alto - libre - 6 : libre + letra + 2;
        if (lejos) { c.font = `italic 700 ${letra}px ${LETRA}`; c.fillText(Math.abs(corre) > 12 ? '15' : '8', cx, clave ? yn - letra * 1.15 : yn + letra * 1.15); }
        if (ajustes.nombres) { c.font = `750 ${letra}px ${LETRA}`; c.fillText(suyas.map(n => nombre(n.tono)).join(' '), cx, yn, paso - 4); }
      }
    });
    c.restore();
  }

  function dibujar() {
    if (!viva) return;
    requestAnimationFrame(dibujar);
    // Al girar, el iPhone avisa antes de acomodar la pantalla: se mira en cada cuadro si algún dibujo cambió de tamaño.
    if (medidas() !== medido) medir();
    if (!medido) return;
    const t = reloj(), suenan = barras.filter(b => b.ini <= t && (b.fin === undefined || b.fin > t)), marcas = new Map<number, Marca>(suenan.map(b => [b.tono, { color: colorDe(b.tono) }]));
    partitura(t, suenan);
    const cuales = [...marcas.keys()].sort((a, b) => a - b);
    $('gra-nota').textContent = cuales.map(x => nombre(x)).join(' ');
    for (const p of pianos) {
      const suyas = cuales.filter(x => p.teclas.has(x)).join();
      if (p.pintado === suyas) continue;
      p.pintado = suyas;
      const l = p.lienzo.getContext('2d')!;
      dibujarTeclado(l, p.teclas, 0, p.lienzo.clientHeight, marcas, new Set(cuales), ajustes.nombres);
      l.fillStyle = pielDe().fieltro; l.fillRect(0, 0, p.lienzo.clientWidth, 4);
    }
    if (estado === 'hecha') { nivel.style.transform = `scaleX(${Math.min(1, t / Math.max(0.1, largo()))})`; if (!audio!.paused) poner(); }
  }

  // ---------- Notas ----------

  function baja(tono: number, de: Toque['de'], fuerza?: number) {
    if (estado === 'hecha') return;
    if (estado === 'grabando') toques.push({ tono, de, muestra: aqui(), fuerza });
    // Lo que se cree oír no se dibuja si el dedo o el cable ya lo dijeron.
    const ini = reloj();
    if (de !== 'oido' || !barras.some(b => b.tono === tono && b.de !== 'oido' && ini - (b.fin ?? ini) < 1)) barras.push({ tono, de, ini });
    mostrar(tono);
  }
  function sube(tono: number, de: Toque['de']) {
    if (estado === 'hecha') return;
    const abierto = toques.findLast(x => x.tono === tono && x.de === de && x.hasta === undefined), b = barras.findLast(x => x.tono === tono && x.de === de && x.fin === undefined);
    if (abierto) abierto.hasta = Math.max(abierto.muestra, aqui());
    if (b) b.fin = reloj();
  }
  for (const p of pianos) {
    p.lienzo.onpointerdown = e => {
      const r = p.lienzo.getBoundingClientRect(), [x, y] = [e.clientX - r.left, e.clientY - r.top];
      // Las negras van encima.
      const en = [...p.teclas].filter(([, k]) => x >= k.x && x < k.x + k.ancho && (!k.negra || y < r.height * 0.62)).sort((a, b) => Number(b[1].negra) - Number(a[1].negra))[0];
      if (!en) return;
      p.lienzo.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, en[0]);
      baja(en[0], 'pantalla');
    };
    p.lienzo.onpointerup = p.lienzo.onpointercancel = e => {
      const t = dedos.get(e.pointerId);
      dedos.delete(e.pointerId);
      if (t !== undefined && ![...dedos.values()].includes(t)) sube(t, 'pantalla');
    };
    p.menos.onclick = () => { p.desde -= 12; medirPiano(p); };
    p.mas.onclick = () => { p.desde += 12; medirPiano(p); };
  }
  // La partitura se arrastra para revisar lo que ya pasó.
  let agarre: number | undefined;
  hoja.onpointerdown = e => { if (estado === 'hecha' && audio!.paused) { agarre = e.clientX + corrida; hoja.setPointerCapture(e.pointerId); } };
  hoja.onpointermove = e => { if (agarre !== undefined) mirada = Math.max(0, Math.min(tope, agarre - e.clientX)); };
  hoja.onpointerup = hoja.onpointercancel = () => { agarre = undefined; };

  // ---------- Grabar y escuchar ----------

  let late = 0;
  async function partir() {
    principal.disabled = true;
    microfono.apagar();
    try {
      await microfono.encender({ esperadas: () => new Uint8Array(), nota() {} }, true);
    } catch (e) {
      console.warn(e);
      return m.avisar('No pude usar el micrófono. Toca el candado junto a la dirección y permítelo.');
    } finally { principal.disabled = false; }
    if (!viva) return microfono.apagar();
    olvidar();
    [frecuencia, estado] = [contexto().sampleRate, 'grabando'];
    const mide = buscaTonos(frecuencia, t => { baja(t, 'oido'); setTimeout(() => sube(t, 'oido'), 500); });
    microfono.oirCrudo(b => {
      bloques.push(b);
      muestra += b.length;
      const ms = performance.now();
      partidas = [...partidas.filter(p => ms - p.ms < 2000), { ms, cero: ms - muestra * 1000 / frecuencia }];
      nivel.style.transform = `scaleX(${Math.min(1, Math.sqrt(b.reduce((a, x) => a + x * x, 0) / b.length) * 8)})`;
      mide(b);
    });
    despierta(true);
    poner();
    late = window.setInterval(() => {
      poner();
      // Una llamada u otra app se quedó con el micrófono: se guarda lo que hay.
      if (largo() >= TOPE || !microfono.activo()) void parar();
    }, 200);
  }
  function soltar() {
    clearInterval(late);
    microfono.oirCrudo();
    microfono.apagar();
    despierta(false);
  }
  /** Deja todo listo para grabar de nuevo. */
  function olvidar() {
    audio?.pause();
    if (audio) URL.revokeObjectURL(audio.src);
    [bloques, partidas, toques, pedal, barras, muestra, guardada, archivo, audio, estado] = [[], [], [], [], [], 0, false, undefined, undefined, 'lista'];
    [corrida, mirada] = [0, undefined];
    nivel.style.transform = 'scaleX(0)';
  }
  /** Pase lo que pase al cerrar el audio, los botones vuelven a servir. */
  let parando: Promise<void> | undefined;
  const parar = () => parando ??= terminar().catch(e => {
    console.warn(e);
    microfono.oirCrudo();
    olvidar();
    poner();
    m.avisar('No pude armar la grabación. Prueba con una más corta.');
  }).finally(() => { parando = undefined; principal.disabled = false; });
  async function terminar() {
    if (estado !== 'grabando') return;
    const ficha = { ...microfono.fichaPista(), frecuencia };
    soltar();
    principal.disabled = true;
    clearInterval(late);
    for (const t of toques) { t.muestra = Math.min(t.muestra, muestra); t.hasta = Math.min(t.hasta ?? muestra, muestra); }
    for (const p of pedal) p.muestra = Math.min(p.muestra, muestra);
    const fecha = new Date().toISOString(), { grave, agudo, entrada, eco } = ajustes;
    const datos = { formato: 1, tipo: 'grabacion', fecha, version: m.version, aparato: await aparato(), ajustes: { grave, agudo, entrada, eco }, audio: ficha, toques, pedal };
    if (!viva) return;
    archivo = new File([armarWav(bloques, frecuencia, datos)], `piano-grabacion-${fecha.slice(0, 19).replace(/[T:]/g, '-')}.wav`, { type: 'audio/wav' });
    bloques = [];
    audio = new Audio(URL.createObjectURL(archivo));
    audio.onplay = audio.onpause = audio.onended = poner;
    // Lo oído solo se dibuja donde nadie más lo dijo.
    const seguras = toques.filter(t => t.de !== 'oido');
    barras = toques.filter(t => t.de !== 'oido' || !seguras.some(s => s.tono === t.tono && t.muestra > s.muestra - frecuencia * 0.3 && t.muestra < s.hasta! + frecuencia))
      .map(t => ({ tono: t.tono, de: t.de, ini: t.muestra / frecuencia, fin: t.hasta! / frecuencia }));
    estado = 'hecha';
    poner();
  }
  async function guardar() {
    const { bajar, enviar } = entregar(archivo!, m.avisar);
    const como = enviar ? await m.preguntar('Guardar grabación', `${tiempo(largo())} de audio.`, [{ valor: 'bajar' as const, texto: 'En este aparato', detalle: 'Queda en Descargas.' }, { valor: 'enviar' as const, texto: 'Enviar', detalle: 'Por correo, chat o a otra app.' }]) : 'bajar';
    if (!como) return;
    guardada = true;
    if (como === 'bajar') bajar(); else enviar!();
  }
  /** Verdadero si se puede perder lo grabado. */
  async function soltarla() {
    if (estado === 'grabando') await parar();
    if (estado !== 'hecha' || guardada) return true;
    audio!.pause();
    const que = await m.preguntar('¿Guardas la grabación?', 'Todavía no la guardas.', [{ valor: 'guardar' as const, texto: 'Guardar' }, { valor: 'borrar' as const, texto: 'Borrarla' }]);
    if (que === 'guardar') await guardar();
    return que === 'borrar' || guardada;
  }
  async function salir() {
    if (!(await soltarla())) return;
    viva = false;
    soltar();
    olvidar();
    removeEventListener('resize', medir);
    m.porCable();
    $('grabar').hidden = true;
    $('app').hidden = false;
    m.alSalir();
  }

  principal.onclick = () => { if (estado === 'lista') void partir(); else if (estado === 'grabando') void parar(); else if (audio!.paused) { mirada = undefined; audio!.play().catch(e => { console.warn(e); m.avisar('No pude reproducirla. Guárdala y ábrela desde tus archivos.'); }); } else audio!.pause(); };
  otra.onclick = async () => { if (await soltarla()) { olvidar(); poner(); } };
  guarda.onclick = () => void guardar();
  $('gra-volver').onclick = () => void salir();
  addEventListener('resize', medir);
  m.porCable({
    tecla: (t, f) => (f ? baja(t, 'cable', f) : sube(t, 'cable')),
    pedal: bajo => { if (estado === 'grabando') pedal.push({ muestra: aqui(), bajo }); },
  });
  $('app').hidden = true;
  $('grabar').hidden = false;
  nivel.style.transform = 'scaleX(0)';
  poner();
  medir();
  requestAnimationFrame(dibujar);
}

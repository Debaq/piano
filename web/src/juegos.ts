// Juegos de uno o dos minutos. Se juegan con los dedos en la pantalla y, casi todos, también con el piano.
// Ninguno se pierde: el que se enreda recibe ayuda y siempre llega al final.
import { dibujarNotas, espera, lienzoDe, type Marco } from './actividades';
import { calma, mascota } from './animar';
import { Efectos, FONDOS, fondoDe, pielDe, pintarFondo, puesta } from './apariencia';
import { clic, sonar } from './audio';
import { h } from './dom';
import { ajustes, guardarAjustes } from './guardado';
import { anotarNota, elegirNota } from './lectura-datos';
import * as microfono from './microfono';
import { cable } from './midi';
import { BIEN, COLOR, LETRA, TINTA, ajustarLienzo, dibujarTeclado, esNegra, medirTeclas, nombre, type Marca, type Tecla } from './teclado';

export interface Resultado { marca: number; puntaje: number; dice: string; texto: string }
type Listo = (r: Resultado) => void;
const alAzar = <T>(x: T[]) => x[Math.floor(Math.random() * x.length)];
const mezclar = <T>(x: T[]) => { const r = [...x]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const CARRIL = ['#e8502f', '#f0a800', '#13965c', '#2f7fd6', '#8a4bd6'];

/** Reloj que se detiene con la app en segundo plano. `f` recibe el tiempo y lo que duró el cuadro. */
function reloj(m: Marco, f: (t: number, dt: number) => void) {
  let [t, antes] = [0, performance.now()];
  m.cuadro(() => { const ya = performance.now(), dt = Math.min(0.1, (ya - antes) / 1000); antes = ya; t += dt; f(t, dt); });
  /** El tiempo exacto de un toque, entre dos cuadros. */
  return () => t + Math.min(0.1, (performance.now() - antes) / 1000);
}
const teclaFisica = (m: Marco, f: (e: KeyboardEvent) => void) => {
  const oye = (e: KeyboardEvent) => { if (!e.repeat) f(e); };
  addEventListener('keydown', oye);
  m.limpiar(() => removeEventListener('keydown', oye));
};
/** Con micrófono, el piano se enciende solo si se pide: con los dedos no hace falta. */
const botonPiano = (m: Marco) => !cable.conectado && !microfono.activo() && h('button', {
  onclick: async (e: Event) => { const b = e.currentTarget as HTMLButtonElement; b.disabled = true; if (await m.p.mic()) { b.remove(); ajustes.entrada = 'microfono'; guardarAjustes(); } else { b.disabled = false; m.aviso('No pude usar el micrófono. Sigue con los dedos.'); } },
}, 'Usar mi piano');

// ---------- Concierto ----------

export interface Tema { notas: Float64Array; pulsos: Float64Array; compases: Float64Array }
export interface OpcionesConcierto { nivel: 0 | 1 | 2; piano: boolean }
/** `tecla`: dónde cae; en la pantalla puede ser la misma nota en otra octava. */
export interface Caida { t: number; dur: number; tono: number; tecla: number; extra: boolean; estado: '' | 'perfecta' | 'bien' | 'mal' | 'sola'; suelta?: number }
const MAXIMO = 100;
/** Reparte la canción: la melodía cae para tocarla, y lo demás suena solo. */
export function armarConcierto({ notas, pulsos, compases }: Tema, { nivel, piano }: OpcionesConcierto, ancho: number) {
  const todas = Array.from({ length: notas.length / 4 }, (_, i) => ({ tono: notas[i * 4], t: notas[i * 4 + 1], dur: notas[i * 4 + 2], mano: notas[i * 4 + 3] })).sort((a, b) => a.t - b.t || b.tono - a.tono);
  const corte = compases.find(c => c >= todas[0].t + MAXIMO) ?? Infinity;
  const suenan = todas.filter(n => n.t < corte - 0.01);
  const derecha = suenan.filter(n => n.mano === 1);
  // Lo que el piano no alcanza lo toca la app.
  const base = (derecha.length >= suenan.length * 0.2 ? derecha : suenan).filter(n => !piano || (n.tono >= ajustes.grave && n.tono <= ajustes.agudo));
  const enPulso = (t: number) => pulsos.some(p => Math.abs(p - t) < 0.04);
  const minimo = [0.55, 0.3, 0.13][nivel];
  const caen: typeof todas = [];
  for (const n of base) {
    const u = caen.at(-1);
    // De un acorde cae la nota de arriba.
    if (!u || n.t - u.t >= minimo) caen.push(n);
    else if (n.t - u.t > 0.03 && enPulso(n.t) && !enPulso(u.t) && n.t - (caen.at(-2)?.t ?? -9) >= minimo) caen[caen.length - 1] = n;
  }
  const van = new Set(caen);
  const [bajo, alto] = [Math.min(...caen.map(x => x.tono)), Math.max(...caen.map(x => x.tono))];
  const blanca = (t: number, paso: number) => (esNegra(t) ? t + paso : t);
  let [lo, hi] = [Math.floor(bajo / 12) * 12, Math.floor(alto / 12) * 12 + 11];
  if (piano) {
    if (hi - lo < 23) hi = lo + 23;
    if (hi > ajustes.agudo) [lo, hi] = [Math.min(lo, ajustes.agudo - 23), ajustes.agudo];
  } else {
    // Teclas del ancho de un dedo: una octava en el celular, dos en la tablet. Lo que no cabe se toca en la octava vecina.
    const caben = ancho < 700 ? 12 : 24;
    const desdeDo = Math.floor(bajo / 12) * 12;
    if (blanca(alto, 1) <= desdeDo + 12) [lo, hi] = [desdeDo, desdeDo + 12];
    else if (blanca(alto, 1) - blanca(bajo, -1) <= caben) {
      [lo, hi] = [blanca(bajo, -1), blanca(alto, 1)];
      while (hi - lo < 12) if ((bajo - lo) <= (hi - alto)) lo = blanca(lo - 1, -1); else hi = blanca(hi + 1, 1);
    } else {
      const fuera = (x: number) => caen.filter(n => n.tono < x || n.tono > x + caben).length;
      lo = Array.from({ length: alto - bajo + 1 }, (_, i) => bajo + i).filter(x => !esNegra(x)).reduce((a, b) => (fuera(b) < fuera(a) ? b : a));
      hi = lo + caben;
    }
  }
  const dentro = (t: number) => { while (t < lo) t += 12; while (t > hi) t -= 12; return t; };
  const juego = caen.map((x, i): Caida => ({ t: x.t, dur: x.dur, tono: x.tono, tecla: piano ? x.tono : dentro(x.tono), extra: !enPulso(x.t) || i % 2 === 1, estado: '' }));
  return { juego, lo, hi, fondo: suenan.filter(x => !van.has(x)), pulsos: [...pulsos].filter(p => p < corte) };
}
/** Teclas de un computador: las blancas en la fila del medio y las negras, arriba. */
export function letraDe(tecla: number, lo: number) {
  const i = Array.from({ length: Math.max(0, tecla - lo) }, (_, k) => lo + k).filter(t => !esNegra(t)).length;
  return esNegra(tecla) ? 'wertyuiop'[i - 1] : 'asdfghjklñ'[i];
}
const multiplicador = (racha: number) => (racha >= 30 ? 4 : racha >= 16 ? 3 : racha >= 8 ? 2 : 1);

export function concierto(m: Marco, tema: Tema, o: OpcionesConcierto, listo: Listo) {
  const { juego, fondo, pulsos, lo, hi } = armarConcierto(tema, o, innerWidth);
  const lienzo = lienzoDe('Rollo de pianola que baja hacia el teclado');
  const efectos = new Efectos();
  const apretados = new Map<number, number>(); // dedo → tecla
  const bajas = new Set<number>();
  const destello = new Map<number, { t: number; bien: boolean }>();
  const VE = [2.8, 2.3, 1.9][o.nivel];
  const conMic = () => o.piano && microfono.activo();
  const margen = () => (conMic() ? 0.3 : 0.2);
  const inicio = juego[0].t - 3.4;
  const fin = Math.max(...juego.map(x => x.t + x.dur)) + 1.2;
  let [pos, racha, mejor, puntos, malas, ayudaHasta, animo, k, avisada] = [inicio, 0, 0, 0, 0, -1, 0.35, 0, 0];
  let dicho = { texto: '', color: '', t: -9 };
  let teclas = new Map<number, Tecla>();
  let [w, alto, c] = [0, 0, undefined as CanvasRenderingContext2D | undefined];
  let acabado = false;

  const medir = () => {
    if (!lienzo.clientWidth) return;
    c = ajustarLienzo(lienzo);
    [w, alto] = [lienzo.clientWidth, lienzo.clientHeight];
    teclas = medirTeclas(lo, hi, w).teclas;
  };
  const ro = new ResizeObserver(medir);
  ro.observe(lienzo);
  m.limpiar(() => ro.disconnect());

  const publico = () => alto * 0.17;
  /** Donde empieza el teclado. En la pantalla las teclas son más altas, para los dedos. */
  const meta = () => alto * (o.piano ? 0.7 : 0.64);
  const y = (t: number) => meta() - ((t - pos) / VE) * (meta() - publico());

  const dice = (texto: string, color: string) => { dicho = { texto, color, t: pos }; };
  const golpe = (que: number, cuando: number) => {
    if (acabado) return;
    const t = cuando - (conMic() ? microfono.retraso() : 0);
    let cual: Caida | undefined;
    // En fácil, la tecla de al lado también vale: los dedos recién aprenden.
    const lejos = (x: Caida) => Math.abs(x.tecla - que), vale = !o.piano && o.nivel === 0 ? 2 : 0;
    for (const x of juego) {
      if (x.t > t + margen()) break;
      if (!x.estado && lejos(x) <= vale && Math.abs(x.t - t) <= margen() && (!cual || lejos(x) < lejos(cual) || (lejos(x) === lejos(cual) && Math.abs(x.t - t) < Math.abs(cual.t - t)))) cual = x;
    }
    destello.set(cual?.tecla ?? que, { t: pos, bien: !!cual });
    if (!cual) { racha = 0; if (!o.piano) sonar(que, 0.3, 0.5); return; }
    const justo = Math.abs(cual.t - t) <= (conMic() ? 0.15 : 0.085);
    cual.estado = justo ? 'perfecta' : 'bien';
    racha++;
    malas = 0;
    mejor = Math.max(mejor, racha);
    puntos += (justo ? 100 : 60) * multiplicador(racha);
    animo = Math.min(1, animo + (justo ? 0.05 : 0.03));
    dice(justo ? '¡Perfecto!' : cual.t > t ? 'Bien, un pelo antes' : 'Bien, un pelo después', justo ? '#ffd45c' : '#fff');
    const k = teclas.get(cual.tecla);
    if (k && !calma.matches) efectos.lanzar(k.x + k.ancho / 2, meta(), racha);
    if (!o.piano) sonar(cual.tono, Math.max(0.35, cual.dur), 0.75);
  };

  // --- Entradas ---
  const queHay = (e: PointerEvent) => {
    const r = lienzo.getBoundingClientRect(), [x, py] = [e.clientX - r.left, e.clientY - r.top];
    if (py < meta()) return;
    const debajo = [...teclas].filter(([, t]) => x >= t.x && x < t.x + t.ancho && (!t.negra || py - meta() < (alto - meta()) * 0.62));
    return (debajo.find(([, t]) => t.negra) ?? debajo[0])?.[0];
  };
  const soltar = (id: number) => { const q = apretados.get(id); if (q === undefined) return; apretados.delete(id); if (![...apretados.values()].includes(q)) bajas.delete(q); };
  lienzo.onpointerdown = e => {
    e.preventDefault();
    const q = queHay(e);
    if (q === undefined) return;
    lienzo.setPointerCapture(e.pointerId);
    apretados.set(e.pointerId, q);
    bajas.add(q);
    golpe(q, ahora());
    if (o.piano) sonar(q, 0.5, 0.7); // quien no tiene el suyo a mano toca el dibujado
  };
  lienzo.onpointerup = lienzo.onpointercancel = e => soltar(e.pointerId);
  if (o.piano) {
    m.alTocar(t => golpe(t, ahora()));
    m.porTocar(() => juego.filter(x => !x.estado && Math.abs(x.t - pos) < 1).map(x => x.tono));
  } else {
    const letras = new Map([...Array(hi - lo + 1).keys()].map(i => [letraDe(lo + i, lo), lo + i]));
    teclaFisica(m, e => { const t = letras.get(e.key.toLowerCase()); if (t !== undefined && !e.ctrlKey && !e.metaKey) { e.preventDefault(); golpe(t, ahora()); } });
  }

  // --- Dibujo ---
  const gente = Array.from({ length: 26 }, (_, i) => ({ x: (i + 0.5) / 26, a: 0.7 + ((i * 37) % 11) / 18, f: (i * 53) % 7 }));
  const dibujarPublico = (c: CanvasRenderingContext2D, pulso: number) => {
    const suelo = publico(), r = Math.min(w / 46, 13);
    for (const g of gente) {
      const salto = calma.matches ? 0 : Math.abs(Math.sin((pulso + (g.f % 2) * (1 - animo) * 0.5) * Math.PI)) * r * 2.2 * animo;
      const [x, py] = [g.x * w, suelo - r * 1.2 * g.a - salto];
      c.fillStyle = g.f / 7 < animo ? CARRIL[g.f % 5] : '#120612';
      c.globalAlpha = 0.92;
      c.beginPath();
      c.arc(x, py - r, r * 0.8, 0, 7);
      c.roundRect(x - r, py - r * 0.1, r * 2, suelo - py + r, r * 0.7);
      c.fill();
      // Brazos arriba cuando la cosa se pone buena
      if (g.f / 7 < animo - 0.25) { c.strokeStyle = c.fillStyle; c.lineWidth = r * 0.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r * 0.8, py + r * 0.4); c.lineTo(x - r * 1.3, py - r * 2.1); c.moveTo(x + r * 0.8, py + r * 0.4); c.lineTo(x + r * 1.3, py - r * 2.1); c.stroke(); }
    }
    c.globalAlpha = 1;
  };
  /** Papel de pianola, con sus agujeros en los bordes, que baja con la música. */
  const rollo = (c: CanvasRenderingContext2D) => {
    const [arriba, abajo] = [publico(), meta()], por = (abajo - arriba) / VE;
    c.fillStyle = '#f7ead0';
    c.fillRect(0, arriba, w, abajo - arriba);
    c.fillStyle = '#8a5a2e12';
    for (const t of teclas.values()) if (t.negra) c.fillRect(t.x, arriba, t.ancho, abajo - arriba);
    c.fillStyle = '#b98a5550';
    for (const [n, t] of teclas) if (!t.negra && n % 12 === 0) c.fillRect(t.x, arriba, 1.5, abajo - arriba);
    for (const p of pulsos) { const py = y(p); if (py > arriba && py < abajo) c.fillRect(0, py, w, 1.2); }
    c.fillStyle = '#5b3a1c';
    for (let py = arriba + ((((pos - inicio) * por) % 22) + 22) % 22; py < abajo; py += 22) for (const x of [7, w - 7]) { c.beginPath(); c.arc(x, py, 2.6, 0, 7); c.fill(); }
    // El rodillo de madera de donde sale el papel
    const g = c.createLinearGradient(0, arriba - 9, 0, arriba + 11);
    g.addColorStop(0, '#6b3f1d'); g.addColorStop(0.45, '#c98a4e'); g.addColorStop(1, '#5a3316');
    c.fillStyle = g;
    c.fillRect(0, arriba - 9, w, 18);
    c.fillStyle = '#2a1a3e26';
    c.fillRect(0, arriba + 9, w, 6);
  };
  const dibujar = (dt: number) => {
    if (!c) return;
    c.clearRect(0, 0, w, alto);
    pintarFondo(c, w, publico(), puesta.fondo ? fondoDe() : FONDOS['fondo-escenario'], calma.matches ? 0 : pos - inicio);
    const i = pulsos.findLastIndex(p => p <= pos);
    dibujarPublico(c, i >= 0 && i + 1 < pulsos.length ? i + (pos - pulsos[i]) / (pulsos[i + 1] - pulsos[i]) : pos);
    rollo(c);
    c.save();
    c.beginPath();
    c.rect(0, publico() + 9, w, meta() - publico() - 9);
    c.clip();
    const marcas = new Map<number, Marca>();
    for (const x of juego) {
      if (x.t > pos + VE) break;
      const t = teclas.get(x.tecla), tocada = x.estado === 'perfecta' || x.estado === 'bien' || x.estado === 'sola';
      if (!t || pos > x.t + x.dur + 0.3 || (tocada && pos > x.t + x.dur)) continue;
      if (!x.estado && x.t - pos < 0.4) marcas.set(x.tecla, { color: COLOR[1] });
      // Tira perforada, tan larga como la nota
      const abajo = y(x.t), largo = Math.max(20, (x.dur * (meta() - publico())) / VE - 5), ancho = t.negra ? t.ancho : Math.min(t.ancho - 6, 74), px = t.x + (t.ancho - ancho) / 2;
      c.fillStyle = x.estado === 'mal' ? '#b9a88c' : x.estado === 'sola' ? '#cdb994' : tocada ? BIEN : t.negra ? '#8f2a14' : COLOR[1];
      c.beginPath(); c.roundRect(px, abajo - largo, ancho, largo, Math.min(10, ancho / 3)); c.fill();
      c.fillStyle = '#ffffff40'; c.fillRect(px + ancho * 0.16, abajo - largo + 5, ancho * 0.1, Math.max(0, largo - 10));
      if (ajustes.nombres && ancho > 20) { c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = `750 ${Math.min(ancho * 0.42, 17)}px ${LETRA}`; c.fillText(nombre(x.tecla), px + ancho / 2, abajo - 5); }
    }
    c.restore();
    for (const [t, d] of destello) if (pos - d.t < 0.22) marcas.set(t, { color: d.bien ? BIEN : '#ab9fbd' });
    dibujarTeclado(c, teclas, meta(), alto - meta(), marcas, bajas, true);
    c.fillStyle = pielDe().fieltro;
    c.fillRect(0, meta() - 3, w, 6);
    efectos.dibujar(c, dt);
    // Puntos, multiplicador y lo que dice la última nota
    const letra = (texto: string, x: number, py: number, px: number, color: string, lado: CanvasTextAlign) => {
      c!.font = `800 ${px}px ${LETRA}`; c!.textAlign = lado; c!.textBaseline = 'middle'; c!.lineJoin = 'round'; c!.lineWidth = px / 4; c!.strokeStyle = '#1a0f2ae6'; c!.strokeText(texto, x, py); c!.fillStyle = color; c!.fillText(texto, x, py);
    };
    letra(puntos.toLocaleString('es'), 12, 22, 24, '#fff', 'left');
    if (multiplicador(racha) > 1) letra(`×${multiplicador(racha)}`, w - 12, 24, 30, ['', '', '#8fe3b4', '#8fd0ff', '#ffd45c'][multiplicador(racha)], 'right');
    if (racha >= 5) letra(`${racha} seguidas`, w - (multiplicador(racha) > 1 ? 58 : 12), 24, 15, '#fff', 'right');
    const hace = pos - dicho.t;
    if (hace < 0.6) { c.globalAlpha = Math.min(1, (0.6 - hace) * 4); letra(dicho.texto, w / 2, publico() * 0.62 - hace * 12, dicho.texto.length > 12 ? 20 : 30, dicho.color, 'center'); c.globalAlpha = 1; }
    if (pos < juego[0].t - 0.4 && pos > inicio + 0.4) letra(String(Math.ceil(juego[0].t - 0.4 - pos)), w / 2, (publico() + meta()) / 2, 72, '#fff', 'center');
  };

  // --- Marcha ---
  const TARDE = () => margen() + (conMic() ? microfono.retraso() : 0);
  const partir = () => {
    m.poner(lienzo);
    medir();
    m.aviso('Toca cada tecla justo cuando su nota llega al teclado');
  };
  partir();
  const tiempo = reloj(m, (t, dt) => {
    pos = inicio + t;
    if (acabado) return dibujar(dt);
    for (; k < fondo.length && fondo[k].t <= pos; k++) if (fondo[k].t > pos - 0.3) sonar(fondo[k].tono, fondo[k].dur, 0.38);
    for (const x of juego) {
      if (x.t > pos + VE + 8) break;
      // Ayuda: por un rato caen menos notas, y las que faltan las toca la app.
      if (!x.estado && x.extra && x.t < ayudaHasta && x.t > pos + VE) x.estado = 'sola';
      if (x.estado === 'sola' && x.t <= pos && !x.suelta) { x.suelta = 1; sonar(x.tono, x.dur, 0.6); }
      if (!x.estado && pos > x.t + TARDE()) {
        x.estado = 'mal';
        racha = 0;
        animo = Math.max(0.15, animo - 0.04);
        if (++malas >= 4) { malas = 0; ayudaHasta = pos + VE + 8; if (pos - avisada > 6 || !avisada) { avisada = pos; dice('Te ayudo un poco', '#8fd0ff'); } }
      }
    }
    dibujar(dt);
    if (pos > fin) {
      acabado = true;
      const cuentan = juego.filter(x => x.estado !== 'sola'), perfectas = cuentan.filter(x => x.estado === 'perfecta').length, bien = cuentan.filter(x => x.estado === 'bien').length;
      const puntaje = Math.round((100 * (perfectas + 0.7 * bien)) / Math.max(1, cuentan.length));
      listo({ marca: puntos, puntaje, dice: `${puntos.toLocaleString('es')} puntos`, texto: `${perfectas} perfectas y ${bien} bien, de ${cuentan.length}. Tu mejor seguidilla: ${mejor}.` });
    }
  });
  const ahora = () => inicio + tiempo();
  if (conMic()) m.aviso('Te escucho. Toca justo cuando la nota llega al teclado');
}

// ---------- Atrapa la nota ----------

const LECTURA = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79], GRAVES = [48, 50, 52, 53, 55, 57, 47, 45, 43];
export function atrapa(m: Marco, listo: Listo) {
  const DURA = 60;
  const lienzo = lienzoDe('Nota que avanza por el pentagrama');
  const blancas = [0, 2, 4, 5, 7, 9, 11];
  let conocidas = ajustes.nivel === 'lee' ? LECTURA.length + 4 : ajustes.nivel === 'algo' ? 8 : 5;
  let viaje = ajustes.nivel === 'lee' ? 3.6 : ajustes.nivel === 'algo' ? 5 : 6.5;
  let [atrapadas, seguidas, x, tono, bloqueo, cuenta, errores] = [0, 0, 1, 60, 0, 0, 0];
  let estela: { tono: number; x: number; color: string; hasta: number } | undefined;
  const bolsa = () => [...LECTURA, ...GRAVES].slice(0, conocidas);
  const otra = () => { const antes = tono; tono = elegirNota(bolsa(), antes); x = 1; errores = 0; };
  const escapa = () => { anotarNota(tono, false); estela = { tono, x, color: COLOR[1], hasta: cuenta + 1 }; m.aviso(`Esa era ${nombre(tono)}`); seguidas = 0; otra(); };
  otra();
  const responder = (grado: number, ahora = cuenta) => {
    if (ahora < bloqueo) return;
    const b = botones[blancas.indexOf(grado)] as HTMLElement | undefined;
    if (grado !== tono % 12) {
      seguidas = 0;
      bloqueo = ahora + 0.6;
      const d = grado - (tono % 12);
      m.aviso(d > 0 ? 'Más abajo' : 'Más arriba');
      b?.classList.add('mal');
      setTimeout(() => b?.classList.remove('mal'), 500);
      // Al segundo error se va: adivinar no rinde.
      if (++errores > 1) escapa();
      return;
    }
    atrapadas++;
    anotarNota(tono, !errores);
    seguidas++;
    sonar(tono, 0.5);
    b?.classList.add('bien');
    setTimeout(() => b?.classList.remove('bien'), 250);
    estela = { tono, x, color: BIEN, hasta: ahora + 0.45 };
    viaje = Math.max(1.8, viaje * 0.965);
    if (atrapadas % 5 === 0 && conocidas < LECTURA.length + GRAVES.length) { conocidas++; m.aviso(`${atrapadas} atrapadas. Se suma ${nombre(bolsa().at(-1)!)}`); }
    else m.aviso(seguidas >= 5 ? `${seguidas} seguidas` : `${atrapadas} ${atrapadas === 1 ? 'atrapada' : 'atrapadas'}`);
    otra();
  };
  const botones = blancas.map(g => h('button', { onclick: () => responder(g) }, nombre(g)));
  const queda = h('div', { class: 'barra juego-tiempo' }, h('i', {}));
  const piano = botonPiano(m);
  m.alTocar(t => responder(t % 12));
  m.porTocar(() => [tono]);
  m.poner(queda, lienzo, h('div', { class: 'act-notas siete' }, ...botones), ...(piano ? [h('div', { class: 'acciones' }, piano)] : []));
  m.aviso('Toca el nombre antes de que la nota llegue a la clave');
  let acabado = false;
  reloj(m, (t, dt) => {
    if (acabado) return;
    cuenta = t;
    x -= dt / viaje;
    if (x <= 0) {
      x = 0;
      viaje = Math.min(8, viaje * 1.15);
      escapa();
    }
    (queda.firstChild as HTMLElement).style.width = `${100 * Math.max(0, 1 - t / DURA)}%`;
    if (lienzo.clientWidth) {
      const notas = [{ tono, color: TINTA, x }, ...(estela && t < estela.hasta ? [{ ...estela, texto: nombre(estela.tono) }] : [])];
      dibujarNotas(ajustarLienzo(lienzo), lienzo.clientWidth, lienzo.clientHeight, notas, tono < 60 ? 1 : 0);
    }
    if (t >= DURA) {
      acabado = true;
      listo({ marca: atrapadas, puntaje: Math.min(100, Math.round(atrapadas * 3.4)), dice: `${atrapadas} ${atrapadas === 1 ? 'nota atrapada' : 'notas atrapadas'}`, texto: 'Mira primero si está en línea o en espacio, y búscala desde una que ya conozcas.' });
    }
  });
}

// ---------- Eco ----------

export function eco(m: Marco, listo: Listo) {
  const notas = ajustes.nivel === 'cero' || !ajustes.nivel ? [60, 62, 64, 67] : [60, 62, 64, 67, 69];
  const TOPE = 14;
  let [k, libre, quedan, largo, luz] = [0, false, 3, 0, 0];
  const seguido: number[] = [];
  const crece = () => { const antes = seguido.at(-1); seguido.push(alAzar(notas.filter(n => n !== antes))); };
  crece(); crece();
  const encender = (i: number, ms: number) => {
    pads.forEach((p, j) => p.classList.toggle('suena', j === i));
    clearTimeout(luz);
    luz = window.setTimeout(() => pads.forEach(p => p.classList.remove('suena')), ms);
  };
  m.limpiar(() => clearTimeout(luz));
  const cantar = async (aviso: string) => {
    libre = false;
    k = 0;
    m.aviso(aviso);
    await espera(900);
    const paso = Math.max(360, 620 - seguido.length * 24);
    for (const t of seguido) {
      if (!m.viva()) return;
      pads.forEach(p => p.classList.remove('suena'));
      sonar(t, paso / 1000, 0.7);
      encender(notas.indexOf(t), paso * 0.75);
      await espera(paso);
    }
    if (!m.viva()) return;
    libre = true;
    m.aviso('Ahora tú');
  };
  const terminar = () => listo({ marca: largo, puntaje: Math.min(100, Math.round(largo * 10)), dice: `Eco de ${largo} ${largo === 1 ? 'nota' : 'notas'}`, texto: largo >= TOPE ? '¡Hasta el final! No hay eco más largo.' : 'Cántala por dentro mientras suena: así se queda.' });
  const responder = async (tono: number, propia: boolean) => {
    if (!libre) return;
    const i = notas.findIndex(n => n % 12 === tono % 12);
    if (propia) sonar(tono, 0.4, 0.7);
    if (i >= 0) encender(i, 220);
    if (i < 0 || notas[i] !== seguido[k]) {
      libre = false;
      if (i >= 0) { pads[i].classList.add('mal'); setTimeout(() => pads[i].classList.remove('mal'), 450); }
      quedan--;
      await espera(550);
      if (!m.viva()) return;
      if (quedan < 0) return terminar();
      return void cantar(quedan ? 'Casi. Escúchala otra vez' : 'Casi. Una vuelta más');
    }
    if (++k < seguido.length) return;
    libre = false;
    largo = seguido.length;
    cuenta.textContent = String(largo);
    await espera(650);
    if (!m.viva()) return;
    if (largo >= TOPE) return terminar();
    crece();
    void cantar(alAzar(['¡Eso! Una más', 'Muy bien. Crece', 'Perfecto. Sigue']));
  };
  const pads = notas.map((t, i) => h('button', { style: `--q:${CARRIL[i]}`, onpointerdown: (e: Event) => { e.preventDefault(); void responder(t, true); }, onclick: (e: MouseEvent) => { if (!e.detail) void responder(t, true); } }, nombre(t)));
  const cuenta = h('b', {}, '0');
  const piano = botonPiano(m);
  m.alTocar(t => void responder(t, false));
  m.porTocar(() => (libre ? [seguido[k]] : []));
  m.poner(h('div', { class: 'eco-centro' }, mascota('eco', 'sigue'), h('span', {}, 'Tu eco: ', cuenta)), h('div', { class: 'eco-pads' }, ...pads), ...(piano ? [h('div', { class: 'acciones' }, piano)] : []));
  void cantar('Escucha y repite');
}

// ---------- Memorice ----------

export function memorice(m: Marco, conNombre: boolean, listo: Listo) {
  const PARES = 6;
  const tonos = mezclar(LECTURA.slice(0, ajustes.nivel === 'lee' ? 12 : 8)).slice(0, PARES);
  const cartas = mezclar(tonos.flatMap(tono => [{ tono, escrita: true }, { tono, escrita: false }]));
  let [abierta, turnos, pares, libre] = [-1, 0, 0, true];
  const caras = cartas.map(x => h('canvas', { 'aria-hidden': 'true' }));
  const pinta = (i: number, hecha = false) => {
    const l = caras[i], { tono, escrita } = cartas[i];
    if (!l.clientWidth) return;
    const c = ajustarLienzo(l), [w, alto] = [l.clientWidth, l.clientHeight];
    if (escrita) return dibujarNotas(c, w, alto, [{ tono, color: hecha ? BIEN : TINTA, texto: hecha ? nombre(tono) : undefined, x: 0.45 }], 0);
    c.clearRect(0, 0, w, alto);
    c.fillStyle = hecha ? BIEN : COLOR[2];
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${Math.min(alto * 0.4, w * 0.4)}px ${LETRA}`;
    c.fillText(conNombre || hecha ? nombre(tono) : '♪', w / 2, alto / 2);
  };
  const destapar = async (i: number) => {
    const b = botones[i];
    if (!libre || b.classList.contains('vista')) return;
    b.classList.add('vista');
    b.setAttribute('aria-label', cartas[i].escrita ? 'Nota escrita' : conNombre ? nombre(cartas[i].tono) : 'Sonido');
    pinta(i);
    sonar(cartas[i].tono, 0.7);
    if (abierta < 0) { abierta = i; return; }
    const [a, z] = [abierta, i];
    abierta = -1;
    turnos++;
    libre = false;
    const igual = cartas[a].tono === cartas[z].tono;
    m.aviso(igual ? `¡Pareja! Es ${nombre(cartas[a].tono)}` : `Turno ${turnos}. Suenan distinto`);
    await espera(igual ? 450 : 1100);
    if (!m.viva()) return;
    if (igual) {
      for (const j of [a, z]) { botones[j].classList.add('hecha'); botones[j].setAttribute('aria-label', `${nombre(cartas[j].tono)}, encontrada`); pinta(j, true); }
      if (++pares === PARES) {
        await espera(800);
        if (m.viva()) listo({ marca: -turnos, puntaje: Math.max(50, Math.min(100, 100 - 5 * (turnos - PARES - 2))), dice: `En ${turnos} turnos`, texto: 'La nota que se oye y la que se lee son la misma: eso es leer música.' });
        return;
      }
    } else for (const j of [a, z]) { botones[j].classList.remove('vista'); botones[j].setAttribute('aria-label', `Carta ${j + 1}`); }
    libre = true;
  };
  const botones = cartas.map((_, i) => h('button', { 'aria-label': `Carta ${i + 1}`, onclick: () => void destapar(i) }, h('span', { class: 'dorso', 'aria-hidden': 'true' }, '♫'), caras[i]));
  m.poner(h('div', { class: 'memorice' }, ...botones));
  m.aviso(conNombre ? 'Junta cada nota con su nombre' : 'Junta cada nota con su sonido');
  const repinta = () => botones.forEach((b, i) => { if (b.classList.contains('vista')) pinta(i, b.classList.contains('hecha')); });
  addEventListener('resize', repinta);
  m.limpiar(() => removeEventListener('resize', repinta));
}

// ---------- Equilibrista ----------

/** Cuánto se inclina hacia la derecha de la pantalla, en grados, esté como esté girado el aparato. */
function deLado(e: DeviceOrientationEvent) {
  const giro = screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0;
  const [b, g] = [e.beta ?? 0, e.gamma ?? 0];
  return giro === 90 ? b : giro === 270 || giro === -90 ? -b : giro === 180 ? -g : g;
}
export const PASOS = 40;
export function cuerda(m: Marco, listo: Listo) {
  const lienzo = lienzoDe('Memo en la cuerda');
  const memo = h('div', { class: 'equilibrista' }, mascota('memo', 'sigue'));
  const lados = [h('span', { class: 'lado' }, '←'), h('span', { class: 'lado' }, '→')];
  const escena = h('div', { class: 'cuerda' }, lienzo, memo, ...lados);
  const botones = h('div', { class: 'acciones' });
  const TEMPOS = [63, 72, 80, 88];
  // Cuatro de cuenta y después los pasos; cada diez, un poco más rápido.
  const pulsos: number[] = [1];
  for (let i = 1; i <= PASOS + 4; i++) pulsos.push(pulsos[i - 1] + 60 / TEMPOS[Math.max(0, Math.min(3, Math.floor((i - 5) / 10)))]);
  const bien = new Array<boolean>(PASOS).fill(false);
  const GRAVE = [48, 55, 53, 55], AGUDO = [64, 67, 72, 71, 69, 67, 65, 62];
  const callado = (p: number) => p >= 20 && p < 28;
  let [t0, t, dicho, inclina, tiembla, avance] = [-1, 0, -1, 0, 0, 0];
  const golpe = (lado: 0 | 1, cuando = tiempo()) => {
    inclina = lado ? 1 : -1;
    if (t0 < 0) return;
    const r = cuando - t0;
    let cual = -1;
    for (let i = lado; i < PASOS; i += 2) if (!bien[i] && Math.abs(r - 0.04 - pulsos[i + 4]) < 0.27) { cual = i; break; }
    if (cual < 0) { if (r > pulsos[4] - 0.3) tiembla = 1; return; }
    bien[cual] = true;
    lados[lado].classList.add('bien');
    setTimeout(() => lados[lado].classList.remove('bien'), 220);
  };
  const empezar = () => { botones.hidden = true; t0 = tiempo(); };
  const conInclinacion = async () => {
    const D = DeviceOrientationEvent as typeof DeviceOrientationEvent & { requestPermission?(): Promise<string> };
    if (D.requestPermission && (await D.requestPermission().catch(() => 'denied')) !== 'granted') return m.aviso('Sin permiso para el sensor. Juega tocando los lados de la pantalla.');
    let [hay, lado] = [false, -1];
    const mueve = (e: DeviceOrientationEvent) => {
      if (e.gamma == null) return;
      hay = true;
      const g = deLado(e);
      inclina = Math.max(-1, Math.min(1, g / 25));
      const va = g > 11 ? 1 : g < -11 ? 0 : -1;
      if (va >= 0 && va !== lado) { lado = va; golpe(va as 0 | 1); }
    };
    addEventListener('deviceorientation', mueve);
    m.limpiar(() => removeEventListener('deviceorientation', mueve));
    for (let i = 0; i < 15 && !hay; i++) await espera(100);
    if (!m.viva()) return;
    if (!hay) return m.aviso('No encontré el sensor. Juega tocando los lados de la pantalla.');
    empezar();
  };
  escena.onpointerdown = e => { e.preventDefault(); const r = escena.getBoundingClientRect(); golpe(e.clientX - r.left < r.width / 2 ? 0 : 1); };
  teclaFisica(m, e => { if (e.key === 'ArrowLeft') golpe(0); else if (e.key === 'ArrowRight') golpe(1); });
  m.alTocar(x => golpe(x < 60 ? 0 : 1));
  const sensor = 'DeviceOrientationEvent' in window && navigator.maxTouchPoints > 0;
  botones.append(h('button', { class: sensor ? undefined : 'principal', onclick: empezar }, 'Tocando los lados'));
  if (sensor) botones.append(h('button', { class: 'principal', onclick: () => void conInclinacion() }, 'Inclinando'));
  m.poner(escena, botones);
  m.aviso('Un lado en cada pulso: izquierda, derecha, izquierda…');
  let acabado = false;

  const dibujar = () => {
    if (!lienzo.clientWidth) return;
    const c = ajustarLienzo(lienzo), [w, alto] = [lienzo.clientWidth, lienzo.clientHeight];
    pintarFondo(c, w, alto, puesta.fondo ? fondoDe() : FONDOS['fondo-atardecer'], calma.matches ? 0 : t);
    const y = alto * 0.8, corre = (avance * 34) % 68;
    c.strokeStyle = TINTA; c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, y - 8); c.quadraticCurveTo(w / 2, y + 12, w, y - 8); c.stroke();
    // Banderines: pasan hacia atrás cuando Memo avanza
    for (let i = -1; i < w / 68 + 1; i++) {
      const x = i * 68 - corre + 34, cy = y - 8 + 20 * (1 - ((x - w / 2) / (w / 2)) ** 2) * 0.5;
      c.fillStyle = CARRIL[(((i + Math.floor((avance * 34) / 68)) % 5) + 5) % 5];
      c.beginPath(); c.moveTo(x - 11, cy); c.lineTo(x + 11, cy); c.lineTo(x, cy + 24); c.fill();
    }
    c.fillStyle = '#ffffffb0'; c.beginPath(); c.roundRect(w * 0.1, 16, w * 0.8, 10, 5); c.fill();
    c.fillStyle = BIEN; c.beginPath(); c.roundRect(w * 0.1, 16, Math.max(10, (w * 0.8 * avance) / PASOS), 10, 5); c.fill();
    const giro = inclina * 9 + (calma.matches ? 0 : Math.sin(t * 34) * tiembla * 9);
    memo.style.transform = `translate(-50%, 0) rotate(${giro}deg)`;
  };
  const tiempo = reloj(m, (ahora, dt) => {
    t = ahora;
    tiembla = Math.max(0, tiembla - dt * 2.2);
    const van = bien.filter(Boolean).length;
    avance += (van - avance) * Math.min(1, dt * 9);
    if (t0 >= 0 && !acabado) {
      const r = t - t0;
      while (dicho + 1 < PASOS + 4 && pulsos[dicho + 1] <= r) {
        const p = ++dicho - 4;
        if (p < 0) { clic(p === -4); m.aviso(String(p + 5)); continue; }
        if (!callado(p)) { clic(p % 4 === 0); sonar(GRAVE[Math.floor(p / 4) % 4], 0.5, 0.45); sonar(AGUDO[p % 8], 0.35, 0.4); }
        if (p === 0) m.aviso('Izquierda, derecha…');
        if (p === 20) m.aviso('Sin música: el pulso va por dentro');
        if (p === 28) m.aviso('¡Volvió la música!');
        if (p === 10 || p === 30) m.aviso('Un poquito más rápido');
      }
      // El lado que viene se va llenando hasta el pulso
      const sigue = pulsos.findIndex((x, i) => i >= 4 && i < PASOS + 4 && x > r - 0.12);
      lados.forEach((l, i) => {
        const toca = sigue >= 0 && (sigue - 4) % 2 === i;
        l.style.setProperty('--lleno', toca ? String(Math.max(0, Math.min(1, 1 - (pulsos[sigue] - r) / 0.7))) : '0');
      });
      if (r > pulsos[PASOS + 3] + 0.8) {
        acabado = true;
        listo({ marca: van, puntaje: Math.round((100 * van) / PASOS), dice: `${van} de ${PASOS} pasos`, texto: van >= PASOS * 0.8 ? 'Memo cruzó como un artista. Llevas el pulso en el cuerpo.' : 'Memo se afirmó y cruzó igual. Muévete con el pulso, no detrás de él.' });
      }
    }
    dibujar();
  });
}

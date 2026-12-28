// Actividades: palmas, voz, lectura, dictado, tempo y gimnasia de dedos. Todas se pueden hacer sin piano.
// Ritmo con sílabas y solfeo cantado al modo de Kodály; el resto usa lo que trae el teléfono.
import { Palmas, Voz } from './wasm/motor.js';
import { activarAudio, clic, contexto, palma, sonar, sonoHace } from './audio';
import { $, h } from './dom';
import { ajustes, guardar, leer as leerGuardado, sumarPractica } from './guardado';
import { acorde, dibujarFicha, distancia, escribir, signos } from './lectura';
import { anotarNota, elegirNota } from './lectura-datos';
import * as microfono from './microfono';
import { DORMIDO, QUIETO, despierta } from './vigilia';
import { BASE, CLAVE, SIGNO, SIGNOS, pasoDe } from './partitura';
import { BIEN, COLOR, LETRA, MAL, TINTA, ajustarLienzo, dibujarTeclado, esNegra, medirTeclas, nombre, type Marca } from './teclado';

export type Actividad =
  /** Un signo por figura: r redonda, t blanca con punto, b blanca, p negra con punto, n negra, c corchea, d semicorchea, s silencio. */
  | { tipo: 'palmas'; ritmo: string; compas: number; bpm: number }
  /** El metrónomo se calla después del primer compás. */
  | { tipo: 'tempo'; tempos: [string, number][] }
  | { tipo: 'voz'; notas: number[]; ayuda: boolean; /** Cuánta afinación pide: 0 al comienzo, 2 al final. */ exige?: 0 | 1 | 2 }
  | { tipo: 'leer'; notas: number[]; cuantas: number }
  /** Escuchar y repetir. `salto`: cuántos lugares de `teclas` puede haber entre una nota y la otra. */
  | { tipo: 'dictado'; teclas: number[]; largo: number; salto: number; cuantas: number }
  /** Series de dedos; «1=» es un dedo que se queda apoyado. */
  | { tipo: 'dedos'; mano: 1 | 2; series: string[] }
  /** Cuánto hay entre dos notas, en lugares del pentagrama. `graves`: también en clave de Fa. */
  | { tipo: 'distancia'; saltos: number[]; graves?: boolean; cuantas: number }
  /** `raices`: grados de la escala de Do. `vueltas`: 0 en su forma simple, 1 y 2 invertidos. */
  | { tipo: 'acorde'; raices: number[]; vueltas: number[]; cuantas: number }
  | { tipo: 'escribir'; notas: number[]; cuantas: number }
  /** `presenta`: antes de preguntar, muestra cada signo con su sonido. */
  | { tipo: 'signos'; cuales: string[]; cuantas: number; presenta?: boolean }
  /** Una melodía nueva, que se toca al piano en la partitura. `tapa`: pulsos que se van cubriendo. */
  | { tipo: 'primera'; nivel: number; tapa?: number };

interface Pedido {
  titulo: string;
  /** Una actividad, o un juego que se arma solo. */
  act?: Actividad; jugar?(m: Marco): void;
  /** Cuánta precisión se pide en el ritmo: 0 al comienzo, 2 al final. */
  exige?: 0 | 1 | 2;
  /** Enciende el micrófono; false si no se pudo. */
  mic(): Promise<boolean>;
  alSalir(): void;
  alTerminar(puntaje: number, texto: string): void;
}

const LINEA = '#8d7da3';
const DURA: Record<string, number> = { r: 4, t: 3, b: 2, p: 1.5, n: 1, c: 0.5, d: 0.25, s: 1 };
const SILABA: Record<string, string> = { r: 'ta-a-a-a', t: 'ta-a-a', b: 'ta-a', p: 'ta-i', n: 'ta', c: 'ti', s: 'sh' };

interface Figura { signo: string; t: number; silaba: string }
export function leerRitmo(ritmo: string): Figura[] {
  let [t, menudas] = [0, 0];
  return [...ritmo.replace(/[\s|]/g, '')].map(signo => {
    const f = { signo, t, silaba: signo === 'd' ? ['ti', 'ri'][menudas++ % 2] : SILABA[signo] };
    t += DURA[signo];
    return f;
  });
}
const largo = (fs: Figura[]) => { const u = fs.at(-1)!; return u.t + DURA[u.signo]; };

// ---------- Dibujo ----------

const signo = (c: CanvasRenderingContext2D, s: string, e: number, x: number, y: number) => { c.font = `${4 * e}px ${SIGNOS}`; c.fillText(s, x, y); };

/** Ritmo sobre una línea, con las sílabas debajo. `bola` es el pulso en que vamos. */
export function dibujarRitmo(c: CanvasRenderingContext2D, ancho: number, alto: number, fs: Figura[], compas: number, colores: string[], bola?: number) {
  c.clearRect(0, 0, ancho, alto);
  const total = largo(fs);
  const filas = total / compas > 2 && ancho / total < 74 && alto > 190 ? 2 : 1;
  const porFila = Math.ceil(total / compas / filas) * compas;
  const e = Math.min(alto / filas / 9.5, 15, ancho / porFila / 2.6);
  const px = (ancho - 3 * e) / porFila;
  const x = (t: number) => 2.4 * e + (t % porFila) * px;
  const y = (t: number) => ((Math.floor(t / porFila) + 0.55) * alto) / filas;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.fillStyle = LINEA;
  for (let k = 0; k <= total; k += compas) {
    if (k % porFila === 0 && k < total) c.fillRect(e * 0.8, y(k), ancho - 1.6 * e, 1.5);
    const fin = k > 0 && k % porFila === 0;
    c.fillRect(fin ? ancho - 0.8 * e : x(k) - 1.3 * e, y(fin ? k - 1 : Math.min(k, total - 0.1)) - 2 * e, 1.5, 4 * e);
  }
  fs.forEach((f, i) => {
    const [fx, fy] = [x(f.t), y(f.t)];
    c.fillStyle = colores[i] ?? TINTA;
    if (f.signo === 's') signo(c, SIGNO.silencio, e, fx, fy);
    else {
      signo(c, f.signo === 'r' ? SIGNO.redonda : 'bt'.includes(f.signo) ? SIGNO.blanca : SIGNO.negra, e, fx, fy);
      if ('pt'.includes(f.signo)) { c.beginPath(); c.arc(fx + 1.1 * e, fy - 0.5 * e, 0.24 * e, 0, 7); c.fill(); }
      if (f.signo !== 'r') c.fillRect(fx + 0.5 * e, fy - 3.5 * e, 1.8, 3.5 * e);
      if ('cd'.includes(f.signo)) {
        const [antes, sig] = [fs[i - 1], fs[i + 1]];
        const une = (g?: Figura) => !!g && 'cd'.includes(g.signo) && Math.floor(g.t) === Math.floor(f.t);
        if (une(sig)) {
          c.fillRect(fx + 0.5 * e, fy - 3.5 * e, x(sig.t) - fx + 1.8, 0.5 * e);
          if (f.signo === 'd') c.fillRect(fx + 0.5 * e, fy - 2.7 * e, (x(sig.t) - fx) * (sig.signo === 'd' ? 1 : 0.4) + 1.8, 0.5 * e);
        } else if (!une(antes)) {
          c.textAlign = 'left';
          signo(c, SIGNO.corchete, e, fx + 0.5 * e, fy - 3.5 * e);
          c.textAlign = 'center';
        }
      }
    }
    c.font = `700 ${Math.max(12, Math.min(1.35 * e, px * 0.34))}px ${LETRA}`;
    c.fillText(f.silaba, Math.max(fx, c.measureText(f.silaba).width / 2 + 4), fy + 3.2 * e);
  });
  if (bola !== undefined && bola >= 0 && bola < total) {
    const salto = Math.abs(Math.sin(Math.PI * (bola % 1)));
    c.fillStyle = '#ffb800';
    c.beginPath();
    c.arc(x(bola), y(bola) - 4.6 * e - salto * 0.9 * e, 0.6 * e, 0, 7);
    c.fill();
  }
}

/** Pentagrama con notas repartidas a lo ancho. */
export function dibujarNotas(c: CanvasRenderingContext2D, ancho: number, alto: number, notas: { tono: number; color: string; texto?: string; oculta?: boolean; /** De 0, junto a la clave, a 1. */ x?: number; /** Sin plica, como en un acorde largo. */ redonda?: boolean }[], deClave?: 0 | 1) {
  c.clearRect(0, 0, ancho, alto);
  const e = Math.min(alto / 13, 17, ancho / 22);
  const clave = deClave ?? (notas[0].tono < 60 && notas.every(n => n.tono < 62) ? 1 : 0);
  const linea = alto / 2 + 2 * e;
  c.fillStyle = LINEA;
  for (let l = 0; l < 5; l++) c.fillRect(e, linea - l * e, ancho - 2 * e, 1.4);
  c.fillStyle = TINTA;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  signo(c, CLAVE[clave], e, 1.8 * e, linea - (clave ? 3 : 1) * e);
  c.textAlign = 'center';
  notas.forEach((n, i) => {
    const x = 6.5 * e + ((ancho - 8 * e) * (n.x !== undefined ? n.x * notas.length : i + 0.5)) / notas.length;
    if (n.oculta) {
      c.fillStyle = n.color;
      c.font = `800 ${3.4 * e}px ${LETRA}`;
      c.fillText('?', x, linea - 0.8 * e);
      return;
    }
    const y = linea - ((pasoDe(n.tono) - BASE[clave]) * e) / 2;
    c.fillStyle = LINEA;
    for (let l = linea + e; l <= y + 1; l += e) c.fillRect(x - e, l, 2 * e, 1.4);
    for (let l = linea - 5 * e; l >= y - 1; l -= e) c.fillRect(x - e, l, 2 * e, 1.4);
    c.fillStyle = n.color;
    signo(c, n.redonda ? SIGNO.redonda : SIGNO.negra, e, x, y);
    const arriba = y > linea - 2 * e;
    if (!n.redonda) c.fillRect(x + (arriba ? 0.5 : -0.58) * e, arriba ? y - 3.5 * e : y, 1.8, 3.5 * e);
    if (esNegra(n.tono)) signo(c, SIGNO.sostenido, e, x - 1.4 * e, y);
    if (n.texto) { c.font = `750 ${Math.max(14, 1.2 * e)}px ${LETRA}`; c.fillText(n.texto, x, Math.max(linea, y) + 3 * e); }
  });
  return { linea, e };
}

/** Una mano abierta: dónde cae cada dedo, en partes del ancho y del alto. */
const MANO = [[0.16, 0.74], [0.35, 0.36], [0.51, 0.24], [0.67, 0.32], [0.84, 0.54]];
const manoAbierta = (mano: 1 | 2) => MANO.map(([x, y]) => [mano === 1 ? x : 1 - x, y]);
function circulo(c: CanvasRenderingContext2D, x: number, y: number, r: number, fondo: string, texto: string, letra = '#fff') {
  c.fillStyle = fondo;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  c.fillStyle = letra;
  c.font = `800 ${r}px ${LETRA}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(texto, x, y + r * 0.06);
}

export function circuloDe(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
/** Vista previa para la portada y la explicación. */
export function dibujarMuestra(lienzo: HTMLCanvasElement, a: Actividad) {
  const c = ajustarLienzo(lienzo);
  const [w, alto] = [lienzo.clientWidth, lienzo.clientHeight];
  if (a.tipo === 'palmas') { const fs = leerRitmo(a.ritmo); dibujarRitmo(c, w, alto, fs.filter(f => f.t < a.compas * 2), a.compas, []); }
  else if (a.tipo === 'tempo') dibujarRitmo(c, w, alto, leerRitmo('nnnnnnnn'), 4, ['', '', '', '', ...Array(4).fill('#cbbfd9')].map(x => x || TINTA));
  else if (a.tipo === 'dedos') manoAbierta(a.mano).forEach(([x, y], i) => circulo(c, x * w, 8 + y * alto, Math.min(alto / 6, 34), COLOR[a.mano], String(i + 1)));
  else if (a.tipo === 'dictado') dibujarNotas(c, w, alto, Array.from({ length: a.largo }, (_, i) => ({ tono: a.teclas[0], color: i ? COLOR[1] : TINTA, oculta: i > 0 })));
  else if (a.tipo === 'distancia') dibujarNotas(c, w, alto, [{ tono: 64, color: TINTA }, { tono: a.saltos.includes(4) ? 71 : 67, color: COLOR[1] }]);
  else if (a.tipo === 'acorde') dibujarNotas(c, w, alto, [[60, 64, 67], [65, 69, 72]].flatMap((x, i) => x.map(tono => ({ tono, color: i ? COLOR[1] : TINTA, x: 0.3 + i * 0.35, redonda: true }))), 0);
  else if (a.tipo === 'signos') dibujarFicha(c, w, alto, a.cuales[0]);
  else if (a.tipo === 'escribir') dibujarNotas(c, w, alto, [{ tono: 67, color: COLOR[1], x: 0.45 }], 0);
  else if (a.tipo === 'primera') dibujarNotas(c, w, alto, [60, 62, 64, 62, 60].map((tono, i) => ({ tono, color: TINTA, oculta: i > 2 })), 0);
  else dibujarNotas(c, w, alto, a.notas.slice(0, 5).map(tono => ({ tono, color: TINTA })));
}

// ---------- Puntaje de un ritmo ----------

/** Compara golpes y notas (en segundos). El atraso del aparato es parejo, así que se busca y se descuenta.
 *  `solo`: desde cuándo se sigue sin metrónomo y cuánto puede correrse el pulso ahí. Quien va parejo pero un poco más rápido no pierde todas las que siguen. */
export function calificar(golpes: number[], ideales: number[], margen: number, atraso: [number, number], solo = { desde: 0, corre: 0 }) {
  let mejor = { valor: -Infinity, dadas: ideales.map(() => false), sobran: golpes.length, paso: 1 };
  const pasos = Math.round(solo.corre / 0.02);
  for (let c = -pasos; c <= pasos; c++) for (let d = atraso[0]; d <= atraso[1] + 1e-6; d += 0.01) {
    const paso = 1 + c * 0.02, notas = ideales.map(n => (n > solo.desde ? solo.desde + (n - solo.desde) * paso : n));
    const libres = new Set(golpes);
    let desvio = 0;
    const dadas = notas.map(n => {
      let cual: number | undefined;
      for (const g of libres) if (Math.abs(g - n - d) <= margen && (cual === undefined || Math.abs(g - n - d) < Math.abs(cual - n - d))) cual = g;
      if (cual === undefined) return false;
      libres.delete(cual);
      return (desvio += Math.abs(cual - n - d)) >= 0;
    });
    const valor = dadas.filter(Boolean).length - 0.5 * libres.size - desvio * 0.01 - Math.abs(c) * 0.001;
    if (valor > mejor.valor) mejor = { valor, dadas, sobran: libres.size, paso };
  }
  const bien = mejor.dadas.filter(Boolean).length;
  return { ...mejor, bien, puntaje: Math.round(Math.max(0, (100 * (bien - 0.5 * mejor.sobran)) / ideales.length)) };
}

/** La misma actividad, más llevadera, para quien no llegó. `undefined` si no tiene una. */
export function masFacil(a: Actividad): Actividad | undefined {
  if (a.tipo === 'palmas') return { ...a, bpm: Math.round(a.bpm * 0.8) };
  if (a.tipo === 'tempo') return { ...a, tempos: a.tempos.slice(0, 1) };
  if (a.tipo === 'voz') return { ...a, ayuda: true, exige: 0 };
  if (a.tipo === 'leer') return { ...a, notas: mitad(a.notas) };
  if (a.tipo === 'dictado') return { ...a, largo: 2, salto: Math.min(a.salto, 2) };
  // Sin dedos apoyados: sostener uno mientras los otros tocan es lo que más cuesta.
  if (a.tipo === 'dedos') return { ...a, series: [a.series[0].split(' ').filter(x => !x.endsWith('=')).join(' ')] };
  if (a.tipo === 'distancia') return { ...a, saltos: a.saltos.slice(0, Math.max(2, Math.ceil(a.saltos.length / 2))), graves: false };
  if (a.tipo === 'acorde') return { ...a, raices: a.raices.slice(0, Math.max(2, Math.ceil(a.raices.length / 2))), vueltas: a.vueltas.slice(0, Math.max(1, a.vueltas.length - 1)) };
  if (a.tipo === 'escribir') return { ...a, notas: mitad(a.notas) };
  if (a.tipo === 'signos') return { ...a, cuales: a.cuales.slice(0, Math.max(3, Math.ceil(a.cuales.length / 2))), presenta: true };
  if (a.tipo === 'primera' && (a.nivel > 1 || a.tapa !== undefined)) return { tipo: 'primera', nivel: Math.max(1, a.nivel - 1) };
}
/** La mitad de las notas: las más cercanas al Do central, que son las que se conocen primero. */
const mitad = (notas: number[]) => [...notas].sort((x, y) => Math.abs(x - 60) - Math.abs(y - 60)).slice(0, Math.max(3, Math.ceil(notas.length / 2))).sort((x, y) => x - y);

// ---------- Pantalla ----------

let cerrar: (() => void) | undefined;
/** Tecla del piano tocada durante una actividad. */
let alTocar: ((tono: number) => void) | undefined;
export const teclaEnActividad = (tono: number) => { gesto(); alTocar?.(tono); };
/** Lo último que hizo: tocar, cantar o dar una palma. */
let ultimoGesto = 0;
const gesto = () => { ultimoGesto = performance.now(); };
for (const e of ['pointerdown', 'keydown']) addEventListener(e, gesto, { capture: true, passive: true });
/** Lo que el micrófono debe esperar del piano durante una actividad. */
let porTocar: () => number[] = () => [];
export const esperadasEnActividad = () => new Uint8Array(porTocar());
export const enActividad = () => !!cerrar;

export function abrirActividad(p: Pedido) {
  cerrar?.();
  activarAudio();
  $('app').hidden = true;
  $('actividad').hidden = false;
  $('act-titulo').textContent = p.titulo;
  // Cuenta solo mientras hace algo: dejarla abierta no es practicar.
  let [activo, marca] = [0, performance.now()];
  gesto();
  const contar = () => {
    const ya = performance.now(), quieto = (ya - ultimoGesto) / 1000;
    if (!document.hidden && quieto < QUIETO) activo += Math.min(2, (ya - marca) / 1000);
    marca = ya;
    despierta(quieto < DORMIDO);
  };
  const cuenta = setInterval(contar, 1000);
  despierta(true);
  const limpiar: (() => void)[] = [];
  let viva = true;
  cerrar = () => {
    viva = false;
    cerrar = alTocar = undefined;
    porTocar = () => [];
    limpiar.forEach(f => f());
    microfono.oirCrudo();
    contar();
    clearInterval(cuenta);
    despierta(false);
    sumarPractica(Math.min(600, activo));
    $('actividad').hidden = true;
    $('app').hidden = false;
  };
  $('act-volver').onclick = () => { cerrar?.(); p.alSalir(); };
  const m: Marco = {
    p,
    viva: () => viva,
    limpiar: f => limpiar.push(f),
    fin: (puntaje, texto) => { if (viva) { cerrar?.(); p.alTerminar(puntaje, texto); } },
    cuadro: f => {
      const paso = () => { if (!viva) return; f(); requestAnimationFrame(paso); };
      requestAnimationFrame(paso);
    },
    poner: (...nodos) => $('act-cuerpo').replaceChildren(...nodos),
    aviso: t => { $('act-aviso').textContent = t; },
    alTocar: f => { alTocar = f; },
    porTocar: f => { porTocar = f; },
  };
  const a = p.act;
  if (!a) return p.jugar?.(m);
  if (a.tipo === 'palmas') ritmo(m, [{ fs: leerRitmo(a.ritmo), compas: a.compas, bpm: a.bpm, mudo: Infinity, nombre: '' }], false, p.exige ?? 2);
  else if (a.tipo === 'tempo') ritmo(m, a.tempos.map(([n, bpm]) => ({ fs: leerRitmo('nnnnnnnnnnnn'), compas: 4, bpm, mudo: 4, nombre: `${n}, ${bpm} pulsos por minuto` })), true, p.exige ?? 2);
  else if (a.tipo === 'voz') void cantar(m, a.notas, a.ayuda, a.exige ?? 0);
  else if (a.tipo === 'leer') leer(m, a.notas, a.cuantas);
  else if (a.tipo === 'distancia') distancia(m, a);
  else if (a.tipo === 'acorde') acorde(m, a);
  else if (a.tipo === 'escribir') escribir(m, a);
  else if (a.tipo === 'signos') signos(m, a);
  else if (a.tipo === 'primera') throw new Error('Se toca en la práctica');
  else if (a.tipo === 'dictado') void dictado(m, a);
  else gimnasia(m, a.mano, a.series);
}

export interface Marco {
  p: Pedido;
  viva(): boolean;
  limpiar(f: () => void): void;
  fin(puntaje: number, texto: string): void;
  cuadro(f: () => void): void;
  poner(...nodos: Node[]): void;
  aviso(t: string): void;
  /** Cada tecla del piano, y cuáles debe buscar el micrófono. */
  alTocar(f: (tono: number) => void): void;
  porTocar(f: () => number[]): void;
}
export const espera = (ms: number) => new Promise(r => setTimeout(r, ms));
export const lienzoDe = (etiqueta: string) => h('canvas', { class: 'act-lienzo', role: 'img', 'aria-label': etiqueta });

// ---------- Palmas y tempo ----------

interface Ronda { fs: Figura[]; compas: number; bpm: number; mudo: number; nombre: string }
type Modo = 'demo' | 'dedo' | 'palmas' | 'mover';

/** Segundos de diferencia que se aceptan, y cuánto puede correrse el pulso sin metrónomo. */
const RITMO_PIDE = [{ margen: 0.2, corre: 0.12 }, { margen: 0.17, corre: 0.08 }, { margen: 0.14, corre: 0.04 }];

function ritmo(m: Marco, rondas: Ronda[], conMovimiento: boolean, exige: 0 | 1 | 2) {
  const lienzo = lienzoDe('Ritmo por tocar');
  const pad = h('button', { class: 'act-pad' }, 'Toca aquí');
  const botones = h('div', { class: 'acciones' });
  let [ronda, colores, puntos] = [0, [] as string[], [] as number[]];
  let tocando: { modo: Modo; t0: number; pulso: number; golpes: number[]; dicho: number; sonada: number } | undefined;
  const actual = () => rondas[ronda];
  const ahora = () => contexto().currentTime;

  const golpe = (t = ahora()) => {
    gesto();
    if (!tocando || tocando.modo === 'demo') return;
    const r = t - tocando.t0;
    if (r < -0.35 * tocando.pulso) return; // todavía es la cuenta previa
    tocando.golpes.push(r);
    // Color provisorio; el definitivo sale al final, ya descontado el atraso del aparato.
    const atraso = tocando.modo === 'dedo' ? 0.03 : 0.1;
    const i = actual().fs.findIndex((f, k) => f.signo !== 's' && !colores[k] && Math.abs(f.t * tocando!.pulso + atraso - r) < 0.2);
    if (i >= 0) colores[i] = BIEN;
    lienzo.animate([{ transform: 'scale(1.015)' }, { transform: 'none' }], 120);
  };
  pad.onpointerdown = e => { e.preventDefault(); golpe(); };
  alTocar = () => golpe();
  const tecla = (e: KeyboardEvent) => { if (e.code === 'Space' && tocando && !e.repeat) { e.preventDefault(); golpe(); } };
  addEventListener('keydown', tecla);
  m.limpiar(() => removeEventListener('keydown', tecla));

  function empezar(modo: Modo) {
    colores = [];
    botones.hidden = true;
    pad.hidden = modo !== 'dedo';
    const pulso = 60 / actual().bpm;
    tocando = { modo, pulso, t0: ahora() + 0.4 + actual().compas * pulso, golpes: [], dicho: -actual().compas - 1, sonada: -1 };
  }

  async function elegir(modo: Modo) {
    if (modo === 'palmas') {
      if (!(await m.p.mic())) return m.aviso('No pude usar el micrófono. Marca el ritmo con el dedo.');
      if (!m.viva()) return;
      const oido = new Palmas(contexto().sampleRate);
      microfono.oirCrudo(audio => {
        const fin = ahora() - audio.length / contexto().sampleRate;
        for (const s of oido.escuchar(audio)) golpe(fin + s);
      });
      m.limpiar(() => { microfono.oirCrudo(); oido.free(); });
    }
    if (modo === 'mover' && !(await sentirMovimiento(m, golpe))) return m.aviso('No pude leer el sensor de movimiento. Marca el pulso con el dedo.');
    if (m.viva()) empezar(modo);
  }

  const alInicio = () => {
    pad.hidden = true;
    botones.hidden = false;
    botones.replaceChildren(
      h('button', { onclick: () => empezar('demo') }, 'Escuchar'),
      h('button', { onclick: () => elegir('dedo') }, 'Con el dedo'),
      ...(conMovimiento && 'DeviceMotionEvent' in window && navigator.maxTouchPoints > 0 ? [h('button', { onclick: () => elegir('mover') }, 'Moviendo el teléfono')] : []),
      h('button', { class: 'principal', onclick: () => elegir('palmas') }, 'Con palmas'));
    m.aviso(conMovimiento ? `${actual().nombre}. El metrónomo suena un compás y después se calla: sigue tú, igual de parejo.` : 'Primero dilo en voz alta: ta, ti-ti, ta-a. En «sh» no suena nada.');
  };

  async function terminar(modo: Modo, golpes: number[], pulso: number) {
    if (modo === 'demo') { colores = []; return alInicio(); }
    const suenan = actual().fs.map((f, i) => [f, i] as const).filter(([f]) => f.signo !== 's');
    const menor = Math.min(...suenan.map(([f]) => DURA[f.signo])) * pulso;
    const r = calificar(golpes, suenan.map(([f]) => f.t * pulso), Math.min(RITMO_PIDE[exige].margen, menor * 0.45), modo === 'dedo' ? [-0.06, 0.12] : [-0.04, 0.34],
      conMovimiento ? { desde: actual().mudo * pulso, corre: RITMO_PIDE[exige].corre } : undefined);
    colores = [];
    suenan.forEach(([, i], k) => { colores[i] = r.dadas[k] ? BIEN : MAL; });
    puntos.push(r.puntaje);
    pad.hidden = true;
    m.aviso(`${r.bien} de ${suenan.length} en su lugar${r.sobran ? `, ${r.sobran} de más` : ''}.${r.paso < 0.95 ? ' Te fuiste apurando.' : r.paso > 1.05 ? ' Te fuiste quedando atrás.' : ''}`);
    await espera(1700);
    if (!m.viva()) return;
    if (ronda + 1 < rondas.length) {
      ronda++;
      m.aviso(`Ahora ${actual().nombre}`);
      return empezar(modo);
    }
    const nota = Math.round(puntos.reduce((a, b) => a + b) / puntos.length);
    m.fin(nota, conMovimiento
      ? (nota >= 80 ? 'Llevas el pulso por dentro. Eso sostiene todo lo demás.' : 'Cuenta en voz baja mientras el metrónomo calla: uno, dos, tres, cuatro.')
      : (nota >= 80 ? 'Ese ritmo ya es tuyo. En el piano se lee igual.' : 'Di las sílabas en voz alta mientras lo marcas: ayuda mucho.'));
  }

  m.poner(lienzo, pad, botones);
  alInicio();
  m.cuadro(() => {
    const { fs, compas, mudo } = actual();
    let bola: number | undefined;
    if (tocando) {
      const pos = (ahora() - tocando.t0) / tocando.pulso;
      const pulso = Math.floor(pos);
      if (pulso > tocando.dicho && pulso >= -compas && pulso < largo(fs)) {
        tocando.dicho = pulso;
        if (pulso < mudo || tocando.modo === 'demo') clic(((pulso % compas) + compas) % compas === 0);
        if (pulso < 0) m.aviso(String(pulso + compas + 1));
        else if (pulso === 0) m.aviso(tocando.modo === 'demo' ? 'Escucha y sigue la bolita' : tocando.modo === 'mover' ? 'Baja la mano en cada pulso' : 'Ahora tú');
        else if (pulso === mudo) m.aviso('Sigue sin metrónomo');
      }
      if (tocando.modo === 'demo') {
        const i = fs.findLastIndex(f => f.t <= pos);
        if (i > tocando.sonada) { tocando.sonada = i; if (fs[i].signo !== 's') { palma(); colores[i] = BIEN; } }
      }
      if (pos < mudo || tocando.modo === 'demo') bola = pos;
      if (pos > largo(fs) - (tocando.modo === 'demo' ? 0 : 0.5) + (tocando.modo === 'demo' ? 0 : 0.35 / tocando.pulso)) {
        const { modo, golpes, pulso: p } = tocando;
        tocando = undefined;
        void terminar(modo, golpes, p);
      }
    }
    if (lienzo.clientWidth) dibujarRitmo(ajustarLienzo(lienzo), lienzo.clientWidth, lienzo.clientHeight, fs, compas, colores, bola);
  });
}

/** Cada sacudida hacia abajo es un golpe, como al dirigir. */
async function sentirMovimiento(m: Marco, golpe: () => void) {
  const D = DeviceMotionEvent as typeof DeviceMotionEvent & { requestPermission?(): Promise<string> };
  if (D.requestPermission && (await D.requestPermission().catch(() => 'denied')) !== 'granted') return false;
  let [ultima, hay, quieto] = [0, false, 9.8];
  const mueve = (e: DeviceMotionEvent) => {
    const con = e.accelerationIncludingGravity;
    const a = e.acceleration?.x != null ? e.acceleration : undefined;
    if (!a && con?.x == null) return;
    hay = true;
    let fuerza = Math.hypot(a?.x ?? con!.x!, a?.y ?? con!.y!, a?.z ?? con!.z!);
    if (!a) { quieto += (fuerza - quieto) * 0.02; fuerza = Math.abs(fuerza - quieto); }
    if (fuerza > 8 && performance.now() - ultima > 280) { ultima = performance.now(); golpe(); }
  };
  addEventListener('devicemotion', mueve);
  m.limpiar(() => removeEventListener('devicemotion', mueve));
  // El sensor puede tardar en despertar.
  for (let i = 0; i < 15 && !hay; i++) await espera(100);
  return hay;
}

// ---------- Voz ----------

/** Semitonos de diferencia que se aceptan y segundos que hay que sostener. Con 0,95 basta estar más cerca de esa nota que de la vecina. */
const EXIGE = [{ margen: 0.95, dura: 0.3 }, { margen: 0.8, dura: 0.45 }, { margen: 0.6, dura: 0.6 }];
/** Segundos cantando otra cosa antes de dar una pista, y pistas antes de dejar seguir. */
const BUSCA = 2.5, PISTAS = 3, CASI = '#e0a100';

async function cantar(m: Marco, notas: number[], ayuda: boolean, exige: 0 | 1 | 2) {
  const { margen, dura } = EXIGE[exige];
  const lienzo = lienzoDe('Notas por cantar');
  const aguja = h('div', { class: 'aguja' }, h('small', {}, 'Más agudo'), h('i', {}), h('b', {}), h('small', {}, 'Más grave'));
  const [bola, zona] = [aguja.querySelector('b')!, aguja.querySelector('i')!];
  const estado = notas.map(() => '');
  let [i, firme, busca, pistas, callado, avisos] = [0, 0, 0, 0, 0, 0];
  const oir = () => { sonar(notas[i], 1); };
  const pinta = () => {
    if (lienzo.clientWidth) dibujarNotas(ajustarLienzo(lienzo), lienzo.clientWidth, lienzo.clientHeight,
      notas.map((tono, k) => ({ tono, color: estado[k] || (k === i ? COLOR[1] : '#ab9fbd'), texto: nombre(tono) })));
  };
  const pasar = async (color: string) => {
    if (i >= notas.length) return;
    estado[i++] = color;
    [firme, busca, pistas, callado, avisos] = [0, 0, 0, 0, 0];
    pinta();
    if (i < notas.length) { pide(); return; }
    const bien = estado.filter(e => e === BIEN).length;
    await espera(700);
    const casi = estado.filter(e => e === CASI).length;
    m.fin(Math.round(((conMic ? 100 : 60) * (bien + casi / 2)) / notas.length), bien === notas.length ? 'Lo que se canta, después se toca solo.'
      : casi ? 'Las amarillas quedaron cerca. Afinar se aprende cantando: cada vez sale un poco más.' : 'Escucha la nota, imagínala un segundo y recién ahí canta.');
  };
  const pide = () => { m.aviso(`Canta ${nombre(notas[i])}`); if (ayuda || i === 0) oir(); };
  const conMic = await m.p.mic();
  if (!m.viva()) return;
  m.poner(lienzo, ...(conMic ? [aguja] : []), h('div', { class: 'acciones' },
    h('button', { onclick: oir }, 'Oír la nota'),
    h('button', { class: conMic ? undefined : 'principal', onclick: () => pasar(conMic ? MAL : BIEN) }, conMic ? 'Saltar' : 'Ya la canté')));
  pinta();
  addEventListener('resize', pinta);
  m.limpiar(() => removeEventListener('resize', pinta));
  pide();
  if (!conMic) return m.aviso(`Sin micrófono no te oigo. Canta ${nombre(notas[0])} y avísame.`);

  const voz = new Voz(contexto().sampleRate);
  m.limpiar(() => voz.free());
  const ultimas: number[] = [];
  microfono.oirCrudo(audio => {
    const t = voz.escuchar(audio);
    if (i >= notas.length || sonoHace() < 0.25) return;
    ultimas.push(t);
    if (ultimas.length > 5) ultimas.shift();
    const tono = [...ultimas].sort((a, b) => a - b)[ultimas.length >> 1];
    const paso = audio.length / contexto().sampleRate;
    bola.hidden = !tono;
    if (!tono) {
      firme = Math.max(0, firme - paso / 2);
      callado += paso;
      if (callado > 6 && avisos < 2) { callado = 0; avisos++; m.aviso(`No te oigo. Acércate y canta ${nombre(notas[i])} un poco más fuerte`); oir(); }
      return;
    }
    callado = 0;
    gesto();
    // Vale en cualquier octava: cada voz tiene la suya.
    const d = ((((tono - notas[i] + 6) % 12) + 12) % 12) - 6;
    const bien = Math.abs(d) < margen + pistas * 0.2;
    firme = bien ? firme + paso : Math.max(0, firme - paso);
    if (!bien) busca += paso;
    bola.style.top = `${50 - (Math.max(-6, Math.min(6, d)) / 6) * 42}%`;
    bola.style.background = bien ? BIEN : COLOR[1];
    zona.style.setProperty('--lleno', String(Math.min(1, firme / dura)));
    if (firme >= dura) return void pasar(BIEN);
    if (busca < BUSCA) return;
    busca = 0;
    if (++pistas > PISTAS) return void pasar(CASI);
    m.aviso(`${d > 0 ? 'Un poco más grave' : 'Un poco más agudo'}. Escucha: ${nombre(notas[i])}`);
    oir();
  });
  m.limpiar(() => microfono.oirCrudo());
}

// ---------- Lectura ----------

function leer(m: Marco, notas: number[], cuantas: number) {
  const lienzo = lienzoDe('Nota por leer');
  const grados = [...new Set(notas.map(t => t % 12))].sort((a, b) => a - b);
  let [n, bien, casi, errores, tono, libre] = [0, 0, 0, 0, 0, true];
  const pinta = (color = TINTA, texto?: string) => { if (lienzo.clientWidth) dibujarNotas(ajustarLienzo(lienzo), lienzo.clientWidth, lienzo.clientHeight, [{ tono, color, texto }]); };
  const otra = () => {
    const antes = tono;
    tono = elegirNota(notas, antes);
    [errores, libre] = [0, true];
    botones.forEach(b => b.classList.remove('mal', 'bien'));
    m.aviso(`Nota ${n + 1} de ${cuantas}. ¿Cuál es?`);
    pinta();
  };
  const responder = async (grado: number) => {
    if (!libre) return;
    const b = botones[grados.indexOf(grado)] as HTMLElement | undefined;
    if (grado !== tono % 12) {
      errores++;
      b?.classList.add('mal');
      const d = grado - (tono % 12);
      m.aviso(errores > 1 ? `Es ${nombre(tono)}` : d > 0 ? 'Más abajo' : 'Más arriba');
      if (errores > 1) botones[grados.indexOf(tono % 12)].classList.add('bien');
      return;
    }
    libre = false;
    // Corregirse con la pista también es saber: vale la mitad.
    if (!errores) bien++; else if (errores === 1) casi++;
    anotarNota(tono, !errores);
    b?.classList.add('bien');
    sonar(tono, 0.6);
    pinta(BIEN, nombre(tono));
    await espera(errores ? 1100 : 600);
    if (!m.viva()) return;
    if (++n < cuantas) return otra();
    m.fin(Math.round((100 * (bien + casi / 2)) / cuantas), `${bien} de ${cuantas} a la primera${casi ? ` y ${casi} a la segunda` : ''}.${bien < cuantas * 0.8 ? ' No cuentes cada línea: ubica una nota que ya sepas y mira cuánto sube o baja.' : ''}`);
  };
  const botones = grados.map(g => h('button', { onclick: () => responder(g) }, nombre(g)));
  alTocar = t => void responder(t % 12);
  m.poner(lienzo, h('div', { class: 'act-notas' }, ...botones));
  const repinta = () => pinta();
  addEventListener('resize', repinta);
  m.limpiar(() => removeEventListener('resize', repinta));
  otra();
}

// ---------- Dictado ----------

/** Melodía corta al azar, sin repetir la misma nota dos veces seguidas. */
function inventar({ teclas, largo, salto }: { teclas: number[]; largo: number; salto: number }) {
  let i = Math.floor(Math.random() * teclas.length);
  return Array.from({ length: largo }, (_, k) => {
    if (k) {
      const van = teclas.map((_, j) => j).filter(j => j !== i && Math.abs(j - i) <= salto);
      i = van[Math.floor(Math.random() * van.length)];
    }
    return teclas[i];
  });
}

async function dictado(m: Marco, a: Extract<Actividad, { tipo: 'dictado' }>) {
  const lienzo = lienzoDe('Notas que has acertado');
  const teclado = h('canvas', { class: 'act-teclado', role: 'img', 'aria-label': 'Teclado para responder' });
  const lo = Math.floor(Math.min(...a.teclas) / 12) * 12;
  const rango = [lo, Math.max(lo + 11, ...a.teclas)] as const;
  /** `k`: nota que toca; `suena`: la que toca la app en este momento. */
  let [n, bien, puntos, k, errores, fallos, libre, suena, ultimaBien] = [0, 0, 0, 0, 0, 0, false, -1, 0];
  let notas = inventar(a);
  const marcas = new Map<number, Marca>();

  const pinta = () => {
    if (!lienzo.clientWidth) return;
    dibujarNotas(ajustarLienzo(lienzo), lienzo.clientWidth, lienzo.clientHeight, notas.map((tono, i) => ({
      tono, oculta: i > 0 && i >= k, texto: i === 0 || i < k ? nombre(tono) : undefined, color: i === suena ? COLOR[1] : i < k ? BIEN : i === 0 ? TINTA : '#ab9fbd',
    })));
    dibujarTeclado(ajustarLienzo(teclado), medirTeclas(...rango, teclado.clientWidth).teclas, 0, teclado.clientHeight, marcas, new Set(), true);
  };
  /** Toca esas notas; mientras, no se responde. */
  const tocar = async (desde: number, hasta: number) => {
    libre = false;
    repetir.disabled = true;
    for (suena = desde; suena < hasta; suena++) {
      pinta();
      sonar(notas[suena], 0.6);
      await espera(700);
      if (!m.viva()) return;
    }
    suena = -1;
    repetir.disabled = false;
    libre = true;
    pinta();
  };
  const turno = () => m.aviso(k ? 'Ahora la que sigue' : `Tu turno. Empieza en ${nombre(notas[0])}`);
  const escucha = async () => {
    k = 0;
    marcas.clear();
    m.aviso(`Escucha, ${n + 1} de ${a.cuantas}`);
    await tocar(0, notas.length);
    if (m.viva()) turno();
  };
  const repetir = h('button', { onclick: () => { if (libre) void escucha(); } }, 'Oír de nuevo');

  const responder = async (tono: number) => {
    if (!libre) return;
    const debe = notas[k];
    // Vale en cualquier octava del piano.
    const d = (tono % 12) - (debe % 12);
    // Una tecla que rebota no es una respuesta nueva.
    if (d && k && tono % 12 === notas[k - 1] % 12 && performance.now() - ultimaBien < 400) return;
    const enPantalla = debe - (debe % 12) + (tono % 12);
    marcas.clear();
    if (d) {
      marcas.set(enPantalla, { color: MAL });
      if (!k) { m.aviso(`Empieza en ${nombre(debe)}`); return pinta(); }
      errores++;
      if (++fallos > 1) {
        marcas.set(debe, { color: BIEN });
        m.aviso(`Es ${nombre(debe)}. Tócala`);
        return pinta();
      }
      m.aviso(d > 0 ? 'Más abajo. Escucha otra vez' : 'Más arriba. Escucha otra vez');
      libre = false;
      repetir.disabled = true;
      pinta();
      await espera(600);
      if (!m.viva()) return;
      await tocar(k - 1, k + 1);
      if (m.viva()) m.aviso(`Más ${d > 0 ? 'abajo' : 'arriba'} que ${nombre(enPantalla)}. Prueba otra vez`);
      return;
    }
    marcas.set(debe, { color: BIEN });
    ultimaBien = performance.now();
    // Cada nota cuenta por separado, y a la segunda vale la mitad. La primera es regalada.
    if (k) puntos += fallos ? (fallos === 1 ? 0.5 : 0) : 1;
    fallos = 0;
    k++;
    if (k < notas.length) { turno(); return pinta(); }
    libre = false;
    repetir.disabled = true;
    if (!errores) bien++;
    m.aviso(errores ? `Era ${notas.map(t => nombre(t)).join(', ')}` : `Eso es: ${notas.map(t => nombre(t)).join(', ')}`);
    pinta();
    await espera(1300);
    if (!m.viva()) return;
    if (++n >= a.cuantas) {
      return m.fin(Math.round((100 * puntos) / (a.cuantas * (a.largo - 1))), `${bien} de ${a.cuantas} a la primera.${bien < a.cuantas * 0.8 ? ' Cántala en voz baja antes de buscarla: el oído guía a la mano.' : ''}`);
    }
    const antes = notas.join();
    for (let v = 0; v < 9 && notas.join() === antes; v++) notas = inventar(a);
    errores = 0;
    void escucha();
  };

  alTocar = t => void responder(t);
  teclado.onpointerdown = e => {
    e.preventDefault();
    const caja = teclado.getBoundingClientRect();
    const [x, y] = [e.clientX - caja.left, e.clientY - caja.top];
    const debajo = [...medirTeclas(...rango, caja.width).teclas].filter(([, t]) => x >= t.x && x < t.x + t.ancho && (!t.negra || y < caja.height * 0.62));
    const tono = (debajo.find(([, t]) => t.negra) ?? debajo[0])?.[0];
    if (tono === undefined || !libre) return;
    sonar(tono, 0.5);
    void responder(tono);
  };
  if (ajustes.entrada === 'microfono') {
    m.aviso('Preparando el micrófono');
    await m.p.mic(); // si no se puede, quedan las teclas de la pantalla
    if (!m.viva()) return;
    porTocar = () => (libre ? [notas[k]] : []);
  }
  m.poner(lienzo, teclado, h('div', { class: 'acciones' }, repetir));
  addEventListener('resize', pinta);
  m.limpiar(() => removeEventListener('resize', pinta));
  void escucha();
}

// ---------- Gimnasia de dedos ----------

function gimnasia(m: Marco, mano: 1 | 2, series: string[]) {
  const lienzo = lienzoDe('Dónde va cada dedo');
  const lugar: [number, number][] = [];
  const abajo = new Map<number, number>();
  let [serie, k, bien, mal, falla] = [0, 0, 0, 0, -1];
  let [desde, activo] = [0, 0]; // para la velocidad: solo cuenta el tiempo dentro de cada serie
  const DICE = ['pulgar', 'índice', 'medio', 'anular', 'meñique'];
  const partes = () => series[serie].split(' ');
  const quietos = () => partes().filter(x => x.endsWith('=')).map(x => parseInt(x));
  const pasos = () => partes().filter(x => !x.endsWith('=')).map(Number);
  const apoyados = () => new Set(abajo.values());
  // Una pantalla de un solo toque no puede sostener.
  const faltaApoyar = () => navigator.maxTouchPoints > 1 && quietos().find(d => !apoyados().has(d));
  const pide = () => {
    if (lugar.length < 5) return m.aviso(`${lugar.length ? 'Ahora el' : `Mano ${mano === 1 ? 'derecha' : 'izquierda'}, curva y suelta. Toca donde te acomode el`} ${DICE[lugar.length]}`);
    if (k >= pasos().length) return;
    const f = faltaApoyar();
    m.aviso(f ? `Deja apoyado el ${DICE[f - 1]} (${f})` : `Serie ${serie + 1} de ${series.length}. Toca con el ${pasos()[k]}`);
  };
  const TONOS = mano === 1 ? [60, 62, 64, 65, 67] : [55, 53, 52, 50, 48];
  const saltar = h('button', { onclick: () => siguiente() }, 'Saltar serie');
  const siguiente = async () => {
    if (lugar.length < 5) {
      // Sin medir la mano: posiciones de fábrica.
      lugar.splice(0, 5, ...manoAbierta(mano).map(([x, y]) => [x * lienzo.clientWidth, y * lienzo.clientHeight] as [number, number]));
      saltar.textContent = 'Saltar serie';
      return pide();
    }
    if (k < pasos().length) mal += pasos().length - k;
    k = 0;
    if (++serie < series.length) return pide();
    serie = series.length - 1;
    k = pasos().length;
    m.aviso('Listo');
    saltar.disabled = true;
    // Que el último toque no caiga sobre los botones del resultado.
    await espera(450);
    const puntaje = Math.round((100 * bien) / Math.max(1, bien + mal));
    // La primera nota de cada serie solo echa a andar el reloj.
    const porMinuto = activo > 0 ? Math.round((60_000 * (bien - series.length)) / activo) : 0;
    const marca = leerGuardado<number>(`marca:dedos:${mano}`, 0);
    const mejora = puntaje >= 90 && porMinuto > marca;
    if (mejora) guardar(`marca:dedos:${mano}`, porMinuto);
    m.fin(puntaje, `${porMinuto} toques por minuto. ${mejora ? (marca ? `Nueva marca: antes, ${marca}.` : 'Esa es tu marca a superar.') : `Tu marca es ${marca || 'para otro día'}. Primero parejo, después rápido.`}`);
  };
  saltar.textContent = 'Usar posición normal';
  lienzo.onpointerdown = e => {
    e.preventDefault();
    const caja = lienzo.getBoundingClientRect();
    const [x, y] = [e.clientX - caja.left, e.clientY - caja.top];
    if (lugar.length < 5) {
      if (lugar.some(([a, b]) => Math.hypot(a - x, b - y) < 48)) return m.aviso('Un poco más separado del anterior');
      lugar.push([x, y]);
      sonar(TONOS[lugar.length - 1], 0.3);
      if (lugar.length === 5) saltar.textContent = 'Saltar serie';
      return pide();
    }
    const dedo = lugar.reduce((a, q, i) => (Math.hypot(q[0] - x, q[1] - y) < Math.hypot(lugar[a][0] - x, lugar[a][1] - y) ? i : a), 0) + 1;
    abajo.set(e.pointerId, dedo);
    lienzo.setPointerCapture(e.pointerId);
    if (k >= pasos().length) return;
    sonar(TONOS[dedo - 1], 0.35);
    if (quietos().includes(dedo) || faltaApoyar()) return pide();
    if (dedo === pasos()[k]) { if (!k) desde = performance.now(); bien++; k++; if (k === pasos().length) activo += performance.now() - desde; if (k === pasos().length) return void siguiente(); }
    else { mal++; falla = dedo; setTimeout(() => { falla = -1; }, 250); }
    pide();
  };
  lienzo.onpointerup = lienzo.onpointercancel = e => { if (abajo.delete(e.pointerId) && lugar.length === 5 && m.viva()) pide(); };
  m.poner(lienzo, h('div', { class: 'acciones' }, saltar));
  pide();
  m.cuadro(() => {
    if (!lienzo.clientWidth) return;
    const c = ajustarLienzo(lienzo);
    if (lugar.length < 5) manoAbierta(mano).slice(lugar.length).forEach(([x, y], i) => circulo(c, x * lienzo.clientWidth, y * lienzo.clientHeight, 30, i ? '#ece6f4' : '#ddd3ea', String(i + lugar.length + 1), '#665578'));
    const cerca = Math.min(...lugar.flatMap((a, i) => lugar.slice(i + 1).map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))), 110);
    const r = Math.max(24, Math.min(52, cerca * 0.46));
    lugar.forEach(([x, y], i) => {
      const d = i + 1;
      const quieto = lugar.length === 5 && quietos().includes(d);
      const toca = lugar.length === 5 && !faltaApoyar() && pasos()[k] === d;
      if (toca || (quieto && faltaApoyar() === d)) { c.fillStyle = '#ffb80066'; c.beginPath(); c.arc(x, y, r * 1.28, 0, 7); c.fill(); }
      circulo(c, x, y, r, falla === d ? MAL : quieto ? (apoyados().has(d) ? BIEN : TINTA) : toca || lugar.length < 5 ? COLOR[mano] : '#cbbfd9', String(d));
    });
  });
}

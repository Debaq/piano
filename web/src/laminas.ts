// Láminas: cada concepto explicado con un dibujo que se mueve y suena. Se ven al llegar a la lección que lo estrena, y siempre en el glosario.
import { dibujarRitmo, leerRitmo } from './actividades';
import { calma } from './animar';
import { LECCIONES, conPedal, unidadDe } from './camino';
import { activarAudio, clic, presionar, soltar, sonar } from './audio';
import { h } from './dom';
import { conSignos } from './fuentes';
import { guardar, leer } from './guardado';
import { pasada } from './nivelacion';
import { BASE, CLAVE, SIGNO, SIGNOS, pasoDe } from './partitura';
import { COLOR, LETRA, TINTA, ajustarLienzo, conCifra, dibujarTeclado, esNegra, medirTeclas, nombre, type Marca, type Tecla } from './teclado';

type Lado = 1 | 2;
interface Toque { tonos: number[]; t: number; d: number; lado: Lado; fuerza: number }
/** Dónde va cada dedo, del 1 al 5, desde el segundo `t`. */
interface Mano { lado: Lado; en: [t: number, teclas: number[]][] }
interface Paso {
  texto: string;
  toca?: Toque[];
  /** Teclas que se ven. Sin esto no hay teclado. */
  rango?: [number, number];
  manos?: Mano[];
  /** Encendidas todo el rato, con un rótulo encima. */
  marcas?: { tonos: number[]; color?: string; dice?: string }[];
  /** Escribe lo que se toca. */
  pauta?: { clave: 0 | 1; notas?: number[][]; bemoles?: boolean; nombres?: boolean; armadura?: number[] };
  /** Un ritmo con sus sílabas y la bola que marca el pulso. */
  ritmo?: { figuras: string; compas: number; bpm: number };
  /** Ritmos que van a la vez, uno por línea. `golpes` en pulsos. */
  carriles?: { pulsos: number; bpm: number; lineas: { dice: string; golpes: number[]; tono: number; color: string }[] };
  /** Cuándo está pisado el pedal. */
  pie?: [number, number][];
  /** Escribe el nombre de cada tecla que se enciende. */
  mudo?: boolean;
  /** Cuenta las teclas a medida que suenan. */
  cuenta?: boolean;
  dura?: number;
  dibuja?(c: CanvasRenderingContext2D, w: number, alto: number, t: number): void;
}
export interface Lamina { id: string; nombre: string; breve: string; grupo: string; pasos: Paso[] }

const PIEL = '#f6cfae', BORDE = '#a5694a', ORO = '#ffb800', GRIS = '#8d7da3', VERDE = '#13965c';

/** «60 62:2 60+64+67 -»: notas, cuánto duran, acordes y silencios. */
function sec(texto: string, paso = 0.7, lado: Lado = 1, desde = 0.4, fuerza = 0.6): Toque[] {
  let t = desde;
  return texto.split(' ').flatMap(x => {
    const [que, largo = '1'] = x.split(':'), d = Number(largo) * paso, r = que === '-' ? [] : [{ tonos: que.split('+').map(Number), t, d: d * 0.92, lado, fuerza }];
    t += d;
    return r;
  });
}
const cinco = (lado: Lado, teclas: number[]): Mano => ({ lado, en: [[0, teclas]] });
const DO_SOL = [60, 62, 64, 65, 67], GRAVES = [55, 53, 52, 50, 48];

// ---------- Dibujo ----------

/** Una mano vista desde arriba. `teclas`: la de cada dedo, del pulgar al meñique; se puede pedir entre dos con decimales. */
export function dibujarMano(c: CanvasRenderingContext2D, teclas: Map<number, Tecla>, arriba: number, alto: number, fondo: number, lado: Lado, x5: number[], negras: boolean[], activos: boolean[]) {
  const w = [...teclas.values()].find(k => !k.negra)!.ancho, g = Math.min(w * 0.72, alto * 0.2);
  const largo = [0.9, 0.7, 0.63, 0.68, 0.82], sube = lado === 1 ? 1 : -1;
  const puntas = x5.map((x, i) => ({ x, y: arriba + alto * (negras[i] ? 0.44 : largo[i]) - (activos[i] ? 0 : 3) }));
  const medio = (puntas[1].x + puntas[2].x + puntas[3].x + puntas[4].x) / 4, ancho = Math.max(g * 3.5, Math.min(w * 3.3, Math.abs(puntas[4].x - puntas[1].x) + g * 0.6));
  const palma = arriba + alto + g * 0.8;
  const nudillo = (i: number) => (i ? { x: medio + sube * ((i - 2.5) / 3) * (ancho - g), y: palma } : { x: medio - sube * ancho * 0.42, y: palma + g * 1.6 });
  const forma = (color: string, mas: number) => {
    c.strokeStyle = c.fillStyle = color;
    c.lineCap = 'round';
    c.beginPath();
    c.roundRect(medio - ancho / 2 - mas, palma - g * 0.5 - mas, ancho + mas * 2, Math.max(fondo - palma + g * 3, g * 3), g);
    c.fill();
    puntas.forEach((p, i) => {
      const n = nudillo(i);
      c.lineWidth = g * (i ? 1 : 1.12) * (i === 4 ? 0.88 : 1) + mas * 2;
      c.beginPath();
      c.moveTo(n.x, n.y);
      c.quadraticCurveTo((n.x + p.x) / 2 + (i ? 0 : -sube * g * 0.5), (n.y + p.y) / 2, p.x, p.y);
      c.stroke();
    });
  };
  c.save();
  forma(BORDE, 1.6);
  forma(PIEL, 0);
  puntas.forEach((p, i) => {
    const r = Math.min(g * 0.44, 15);
    c.fillStyle = activos[i] ? COLOR[lado] : '#fff';
    c.beginPath();
    c.arc(p.x, p.y, r, 0, 7);
    c.fill();
    c.fillStyle = activos[i] ? '#fff' : TINTA;
    c.font = `800 ${r * 1.4}px ${LETRA}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(i + 1), p.x, p.y + r * 0.08);
  });
  c.restore();
}

/** Dónde está cada dedo ahora: viaja un poco antes de que le toque. */
function posicion(m: Mano, teclas: Map<number, Tecla>, t: number) {
  const x = (tono: number) => { const k = teclas.get(tono)!; return k.x + k.ancho / 2; };
  let k = m.en.findLastIndex(([desde]) => desde <= t);
  if (k < 0) k = 0;
  const [desde, van] = m.en[k], antes = m.en[k - 1]?.[1] ?? van, p = calma.matches ? 1 : Math.min(1, (t - desde) / 0.3), q = p * p * (3 - 2 * p);
  return { x5: van.map((v, i) => x(antes[i]) + (x(v) - x(antes[i])) * q), teclas: van };
}

function pauta(c: CanvasRenderingContext2D, w: number, alto: number, p: NonNullable<Paso['pauta']>, notas: number[][], va: number) {
  const e = Math.min(alto / 11, 15, w / 24), linea = alto / 2 + 2 * e, x0 = Math.max(e, w / 2 - 26 * e), ancho = w - 2 * x0;
  const signo = (s: string, x: number, y: number) => { c.font = `${4 * e}px ${SIGNOS}`; c.fillText(s, x, y); };
  const y = (t: number) => linea - ((pasoDe(t, p.bemoles) - BASE[p.clave]) * e) / 2;
  c.textBaseline = 'alphabetic';
  c.fillStyle = GRIS;
  for (let l = 0; l < 5; l++) c.fillRect(x0, linea - l * e, ancho, 1.4);
  c.fillStyle = TINTA;
  c.textAlign = 'left';
  signo(CLAVE[p.clave], x0 + 0.8 * e, linea - (p.clave ? 3 : 1) * e);
  c.textAlign = 'center';
  c.fillStyle = COLOR[1];
  (p.armadura ?? []).forEach((t, i) => signo(p.bemoles ? '\uE260' : SIGNO.sostenido, x0 + (4.6 + i * 1.1) * e, y(t)));
  const x1 = x0 + (6 + (p.armadura?.length ?? 0)) * e;
  notas.forEach((grupo, i) => {
    const x = x1 + ((x0 + ancho - x1) * (i + 0.5)) / notas.length;
    grupo.forEach(t => {
      const yy = y(t);
      c.fillStyle = GRIS;
      for (let l = linea + e; l <= yy + 1; l += e) c.fillRect(x - e, l, 2 * e, 1.4);
      for (let l = linea - 5 * e; l >= yy - 1; l -= e) c.fillRect(x - e, l, 2 * e, 1.4);
      c.fillStyle = i === va ? COLOR[p.clave + 1] : TINTA;
      signo(SIGNO.negra, x, yy);
      if (esNegra(t) && !p.armadura) signo(p.bemoles ? '\uE260' : SIGNO.sostenido, x - 1.4 * e, yy);
    });
    const ys = grupo.map(y), sube = Math.max(...ys) > linea - 2 * e;
    c.fillRect(x + (sube ? 0.5 : -0.58) * e, sube ? Math.min(...ys) - 3.3 * e : Math.min(...ys), 1.8, Math.max(...ys) - Math.min(...ys) + 3.3 * e);
    if (p.nombres) { c.font = `750 ${Math.max(13, e)}px ${LETRA}`; c.fillText(nombre(grupo[0], p.bemoles), x, linea + 3.6 * e); }
  });
}

/** Un cuadro de la lámina en el segundo `t`. `mias`: las que toca quien mira. */
function cuadro(c: CanvasRenderingContext2D, w: number, alto: number, p: Paso, t: number, mias = new Set<number>()) {
  c.clearRect(0, 0, w, alto);
  if (p.dibuja) return p.dibuja(c, w, alto, t);
  if (p.ritmo) {
    const r = leerRitmo(p.ritmo.figuras), bola = ((t - 0.4) * p.ritmo.bpm) / 60, sigue = r.findIndex(f => f.t > bola + 1e-6);
    return dibujarRitmo(c, w, alto, r, p.ritmo.compas, r.map((_, i) => (bola >= 0 && i === (sigue < 0 ? r.length : sigue) - 1 ? COLOR[1] : TINTA)), bola);
  }
  if (p.carriles) return carriles(c, w, alto, p.carriles, ((t - 0.4) * p.carriles.bpm) / 60);
  const suenan = (p.toca ?? []).filter(x => t >= x.t && t < x.t + x.d);
  const alPiso = p.manos?.length || p.pie ? alto * 0.24 : 0, arriba = p.pauta ? alto * 0.46 : 30, altoTeclas = alto - arriba - alPiso;
  if (p.pauta) {
    const grupos = p.pauta.notas ?? (p.toca ?? []).map(x => x.tonos);
    pauta(c, w, p.rango ? alto * 0.44 : alto, p.pauta, grupos, (p.toca ?? []).findLastIndex(x => t >= x.t && t < x.t + x.d));
  }
  if (!p.rango) return;
  const { teclas } = medirTeclas(...p.rango, w), marcas = new Map<number, Marca>(), bajas = new Set(mias);
  for (const m of p.marcas ?? []) for (const x of m.tonos) marcas.set(x, { color: m.color ?? ORO });
  // Con el pedal abajo sigue sonando lo que ya se soltó.
  const pisa = p.pie?.find(([a, b]) => t >= a && t < b);
  if (pisa) for (const x of p.toca ?? []) if (x.t < t && x.t + x.d > pisa[0]) for (const y of x.tonos) marcas.set(y, { color: '#f0a48f' });
  for (const x of suenan) for (const y of x.tonos) { marcas.set(y, { color: COLOR[x.lado] }); bajas.add(y); }
  for (const x of mias) marcas.set(x, { color: VERDE });
  dibujarTeclado(c, teclas, arriba, altoTeclas, marcas, bajas, false, undefined, true);
  const centro = (x: number) => teclas.get(x)!.x + teclas.get(x)!.ancho / 2;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.font = `800 ${w < 420 ? 14 : 17}px ${LETRA}`;
  if (!p.pauta) for (const m of p.marcas ?? []) if (m.dice) {
    c.fillStyle = TINTA;
    c.fillText(conCifra(m.dice), Math.min(w - 20, Math.max(20, m.tonos.reduce((a, x) => a + centro(x), 0) / m.tonos.length)), 21);
  }
  if (!p.mudo && !p.marcas?.some(m => m.dice) && !p.pauta) for (const x of new Set([...suenan.flatMap(x => x.tonos), ...mias])) { c.fillStyle = TINTA; c.fillText((p.cuenta ? `${p.toca!.findIndex(q => q.tonos.includes(x)) + 1} · ` : '') + nombre(x, p.toca?.some(q => q.tonos.some(y => y === 70 || y === 58))), Math.min(w - 20, Math.max(20, centro(x))), 21); }
  if (suenan[0] && suenan[0].fuerza !== 0.6) { c.textAlign = 'left'; c.fillText(suenan[0].fuerza < 0.6 ? 'p, suave' : 'f, fuerte', 12, 21); }
  // Lo fuerte se ve más grande que lo suave.
  for (const s of suenan) if (s.fuerza !== 0.6 && !calma.matches) for (const x of s.tonos) {
    c.strokeStyle = COLOR[s.lado]; c.lineWidth = 3; c.globalAlpha = Math.max(0, 1 - (t - s.t) / s.d);
    c.beginPath(); c.arc(centro(x), arriba + altoTeclas * 0.6, (12 + (t - s.t) * 60) * s.fuerza * 1.6, 0, 7); c.stroke(); c.globalAlpha = 1;
  }
  c.save();
  c.beginPath(); c.rect(0, arriba, w, alto - arriba); c.clip();
  for (const m of p.manos ?? []) {
    const { x5, teclas: van } = posicion(m, teclas, t), toca = new Set(suenan.filter(x => x.lado === m.lado).flatMap(x => x.tonos));
    dibujarMano(c, teclas, arriba, altoTeclas, alto, m.lado, x5, van.map(esNegra), van.map(x => toca.has(x)));
  }
  c.restore();
  if (p.pie) {
    const y = alto - 34 + (pisa ? 8 : 0);
    c.fillStyle = pisa ? COLOR[1] : ORO; c.beginPath(); c.roundRect(18, y, 44, 12, [3, 9, 9, 3]); c.fill();
    c.fillStyle = TINTA; c.textAlign = 'left'; c.font = `700 14px ${LETRA}`; c.fillText(pisa ? 'Pedal abajo' : 'Pedal arriba', 74, alto - 22);
  }
}

/** Cada ritmo en su línea, con los pulsos marcados y una raya que avanza. */
function carriles(c: CanvasRenderingContext2D, w: number, alto: number, p: NonNullable<Paso['carriles']>, va: number) {
  const x0 = 26, paso = (w - x0 - 20) / p.pulsos, x = (b: number) => x0 + b * paso, fila = (alto - 34) / p.lineas.length, r = Math.min(13, fila * 0.16, paso * 0.17);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = `700 14px ${LETRA}`;
  for (let k = 0; k < p.pulsos; k++) { c.fillStyle = Math.floor(va) === k ? '#ffe9b8' : k % 2 ? '#f3eef9' : '#ece4f5'; c.fillRect(x(k), 28, paso, alto - 34); c.fillStyle = GRIS; c.fillText(String((k % 4) + 1), x(k), 20); }
  p.lineas.forEach((l, i) => {
    const y = 28 + fila * (i + 0.62);
    c.fillStyle = l.color; c.textAlign = 'left'; c.font = `750 15px ${LETRA}`; c.fillText(l.dice, x0, y - r - 12);
    c.fillStyle = GRIS; c.fillRect(x0, y - 0.8, p.pulsos * paso, 1.6);
    for (const g of l.golpes) { const recien = va >= g && va < g + 0.3; c.fillStyle = l.color; c.globalAlpha = va < g ? 0.55 : 1; c.beginPath(); c.arc(x(g), y, recien && !calma.matches ? r * 1.45 : r, 0, 7); c.fill(); c.globalAlpha = 1; }
  });
  if (va >= 0 && va <= p.pulsos) { c.fillStyle = TINTA; c.fillRect(x(va) - 1, 28, 2.4, alto - 34); }
}
/** Las tres partes de una sonata, con sus dos temas. */
function sonata(c: CanvasRenderingContext2D, w: number, alto: number, t: number) {
  const partes: [string, string[]][] = [['Presenta', ['A', 'B']], ['Desarma', ['A', 'B', 'A', 'B']], ['Regresa', ['A', 'B']]], ancho = (w - 40) / 3, va = calma.matches ? 9 : t / 1.5;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  partes.forEach(([dice, temas], i) => {
    const x = 10 + i * (ancho + 10), aqui = Math.min(1, Math.max(0, (va - i) * 2)), alta = alto * 0.5, y = alto * 0.3;
    c.globalAlpha = 0.18 + 0.82 * aqui;
    temas.forEach((q, k) => {
      // En el medio los temas salen en pedazos y a distinta altura.
      const b = ancho / temas.length, s = i === 1 ? [0, 24, -18, 12][k] * aqui * Math.min(1, alto / 300) : 0;
      c.fillStyle = COLOR[q === 'A' ? 1 : 2]; c.beginPath(); c.roundRect(x + k * b + 2, y + s, b - 4, i === 1 ? alta * 0.7 : alta, 10); c.fill();
      c.fillStyle = '#fff'; c.font = `800 ${i === 1 ? 17 : 26}px ${LETRA}`; c.fillText(q, x + (k + 0.5) * b, y + s + alta * (i === 1 ? 0.35 : 0.5));
    });
    c.fillStyle = TINTA; c.font = `750 ${w < 420 ? 13 : 16}px ${LETRA}`; c.fillText(`${i + 1}. ${dice}`, x + ancho / 2, alto * 0.13);
    c.globalAlpha = 1;
  });
}

const trazo = (c: CanvasRenderingContext2D, color: string, ancho: number, puntos: [number, number][]) => {
  c.strokeStyle = color; c.lineWidth = ancho; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); puntos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
};
/** Alguien sentado al piano, de lado. */
function sentado(c: CanvasRenderingContext2D, w: number, alto: number, t: number) {
  c.save();
  const e = Math.min(w / 340, alto / 230);
  c.translate(w / 2 - 170 * e, alto - 226 * e); c.scale(e, e);
  // Parte encorvado y se endereza.
  const q = calma.matches ? 1 : Math.min(1, Math.max(0, (t - 0.8) / 0.9)), mal = 1 - q * q * (3 - 2 * q);
  c.fillStyle = '#d9cfe8'; c.fillRect(0, 214, 340, 5);
  c.fillStyle = TINTA; c.beginPath(); c.roundRect(226, 40, 92, 174, 8); c.fill();
  c.fillStyle = '#4a3563'; c.beginPath(); c.roundRect(186, 116, 60, 16, 4); c.fill();
  c.fillStyle = '#fff'; c.fillRect(186, 110, 44, 7);
  c.fillStyle = '#7d5230'; c.beginPath(); c.roundRect(46, 150, 74, 11, 5); c.fill(); trazo(c, '#7d5230', 7, [[56, 160], [52, 212]]); trazo(c, '#7d5230', 7, [[110, 160], [114, 212]]);
  const hombro: [number, number] = [88 + mal * 24, 78 + mal * 14], codo: [number, number] = [104 + mal * 20, 116 + mal * 20];
  trazo(c, '#3f6db5', 24, [[86, 140], [146, 146], [150, 200]]); trazo(c, TINTA, 13, [[150, 206], [168, 207]]);
  trazo(c, COLOR[1], 34, [[86, 134], [86 + mal * 14, 104], hombro]);
  c.fillStyle = PIEL; c.beginPath(); c.arc(hombro[0] + 6 + mal * 14, 38 + mal * 22, 21, 0, 7); c.fill();
  c.fillStyle = '#4a2f20'; c.beginPath(); c.arc(hombro[0] + 2 + mal * 14, 32 + mal * 22, 21, 2.6, 6.1); c.fill();
  trazo(c, '#a52e10', 15, [hombro, codo]); trazo(c, PIEL, 12, [codo, [172, 112 + mal * 10], [194, 106]]);
  if (!mal) { c.setLineDash([5, 6]); trazo(c, VERDE, 3, [[100, 132], [210, 132]]); c.setLineDash([]); c.fillStyle = VERDE; c.font = `800 15px ${LETRA}`; c.textAlign = 'left'; c.fillText('✓ antebrazo derecho', 4, 20); }
  c.restore();
}
/** Un dedo de lado: plano y después curvo, como sobre una pelota. */
function curva(c: CanvasRenderingContext2D, w: number, alto: number, t: number) {
  c.save();
  const e = Math.min(w / 340, alto / 230);
  c.translate(w / 2 - 170 * e, alto - 226 * e); c.scale(e, e);
  const q = calma.matches ? 1 : Math.min(1, Math.max(0, (t - 0.9) / 0.8)), v = q * q * (3 - 2 * q), baja = !calma.matches && t > 2.2 && (t - 2.2) % 1 < 0.45 ? 9 : 0;
  c.fillStyle = '#d9cfe8'; c.fillRect(0, 214, 340, 5);
  c.fillStyle = '#fff'; c.strokeStyle = GRIS; c.lineWidth = 2; c.beginPath(); c.roundRect(150, 170 + baja, 180, 40, 6); c.fill(); c.stroke();
  c.globalAlpha = v; c.fillStyle = `${ORO}66`; c.beginPath(); c.arc(176, 142, 32, 0, 7); c.fill(); c.globalAlpha = 1;
  const arco: [number, number][] = [[20, 128 - v * 8], [100, 128 - v * 24], [160, 134 - v * 46], [206, 146 - v * 34], [236 - v * 6, 158 + baja * v]];
  trazo(c, BORDE, 37, arco); trazo(c, PIEL, 33, arco);
  c.fillStyle = v > 0.5 ? VERDE : '#c81e4a'; c.font = `800 16px ${LETRA}`; c.textAlign = 'left'; c.fillText(v > 0.5 ? '✓ curva, como con una pelota' : '✗ dedos planos', 20, 30);
  c.restore();
}

// ---------- Conceptos ----------

const pareja = [61, 63];
const n = (id: string, nombre: string, breve: string, grupo: string, ...pasos: Paso[]): Lamina => ({ id, nombre, breve, grupo, pasos });
const TECLADO = 'El piano y tus manos', LEER = 'Leer la partitura', RITMO = 'El ritmo', ARMONIA = 'Escalas y acordes', EXPRESION = 'Cómo se toca', ESTILOS = 'Estilos y formas';
const cada = (paso: number, hasta: number) => Array.from({ length: Math.round(hasta / paso) }, (_, i) => i * paso);
const pulso = (pulsos: number) => ({ dice: 'El pulso', golpes: cada(1, pulsos), tono: 48, color: GRIS });
export const LAMINAS: Lamina[] = [
  n('teclas', 'Teclas blancas y negras', 'El dibujo que se repite en todo el piano', TECLADO,
    { texto: 'Las teclas negras van en grupos: dos, tres, dos, tres. Ese dibujo se repite de punta a punta y te sirve para ubicarte.', rango: [48, 83], mudo: true, marcas: [{ tonos: [49, 51], color: COLOR[1], dice: '2' }, { tonos: [54, 56, 58], color: COLOR[2], dice: '3' }, { tonos: [61, 63], color: COLOR[1], dice: '2' }, { tonos: [66, 68, 70], color: COLOR[2], dice: '3' }, { tonos: [73, 75], color: COLOR[1], dice: '2' }, { tonos: [78, 80, 82], color: COLOR[2], dice: '3' }] },
    { texto: 'Las blancas tienen siete nombres: Do, Re, Mi, Fa, Sol, La, Si. Después del Si viene otro Do y todo parte de nuevo.', rango: [60, 83], toca: sec('60 62 64 65 67 69 71 72:2', 0.55) }),
  n('do-central', 'El Do central', 'El Do del medio, tu punto de partida', TECLADO,
    { texto: 'Busca un grupo de dos negras. La blanca que está justo a su izquierda es un Do. Hay varios, y todos se encuentran igual.', rango: [48, 83], toca: sec('48 60 72', 1), marcas: [{ tonos: [49, 51, ...pareja, 73, 75], color: '#ab9fbd' }] },
    { texto: 'El Do central es el que queda más cerca del medio del piano. Tócalo con el pulgar de la mano derecha, el dedo 1.', rango: [53, 76], toca: sec('60:2 60:2', 0.8), manos: [cinco(1, DO_SOL)] }),
  n('postura', 'Cómo sentarse', 'Espalda, brazos y altura del asiento', TECLADO,
    { texto: 'Siéntate en la mitad de adelante del asiento, con los pies en el suelo. Espalda suelta y derecha, hombros abajo y el antebrazo a la altura de las teclas.', dibuja: sentado, dura: 5 },
    { texto: 'Los dedos van curvos, como si sostuvieras una pelota. Se toca con la yema, no con el dedo estirado.', dibuja: curva, dura: 5 }),
  n('mano', 'Los dedos y sus números', 'Del 1 al 5, y dónde va cada uno', TECLADO,
    { texto: 'Cada dedo tiene un número. El pulgar es el 1 y el meñique es el 5, en las dos manos. En la partitura, el numerito junto a la nota dice qué dedo usar.', rango: [48, 72], toca: [...sec('60 62 64 65 67', 0.6), ...sec('55 53 52 50 48', 0.6, 2, 3.8)], manos: [cinco(1, DO_SOL), cinco(2, GRAVES)] },
    { texto: 'Esta es la posición de Do: el pulgar en Do y un dedo por tecla hasta el Sol. La mano se queda quieta; solo bajan los dedos.', rango: [57, 74], toca: sec('60 62 64 65 67 65 64 62 60:2', 0.5), manos: [cinco(1, DO_SOL)] }),
  n('mano-izquierda', 'La mano izquierda', 'Los mismos números, al revés', TECLADO,
    { texto: 'La izquierda es el espejo de la derecha: el pulgar también es el 1, pero queda al lado derecho. El meñique, el 5, va en el Do grave.', rango: [45, 62], toca: sec('48 50 52 53 55 53 52 50 48:2', 0.5, 2), manos: [cinco(2, GRAVES)] },
    { texto: 'La izquierda toca los sonidos graves, hacia la izquierda del piano. La derecha, los agudos.', rango: [43, 74], toca: [...sec('48 52 55', 0.7, 2), ...sec('60 64 67:2', 0.7, 1, 2.6)], manos: [cinco(2, GRAVES), cinco(1, DO_SOL)] }),
  n('octava', 'La octava', 'De un Do al Do que sigue', TECLADO,
    { texto: 'De un Do al siguiente Do hay ocho teclas blancas: una octava. Suenan parecidos, uno más grave y otro más agudo.', rango: [57, 76], toca: sec('60 72 60 72 60+72:2', 0.8), marcas: [{ tonos: [60, 72], dice: '' }] },
    { texto: 'Cuéntalas: Do es la 1 y el otro Do es la 8.', rango: [57, 76], cuenta: true, toca: sec('60 62 64 65 67 69 71 72:2', 0.5) }),
  n('sostenido', 'El sostenido ♯', 'Una tecla hacia la derecha', TECLADO,
    { texto: 'El sostenido sube la nota a la tecla de al lado, hacia la derecha. Fa sostenido es la negra que está a la derecha del Fa.', rango: [60, 76], toca: sec('65 66:2', 0.8), pauta: { clave: 0 } },
    { texto: 'Las teclas negras no tienen nombre propio: lo toman de su vecina. Vale para esa nota hasta que termina el compás.', rango: [60, 76], toca: sec('60 61 62 63', 0.7) }),
  n('bemol', 'El bemol ♭', 'Una tecla hacia la izquierda', TECLADO,
    { texto: 'El bemol baja la nota a la tecla de al lado, hacia la izquierda. Si bemol es la negra que está a la izquierda del Si.', rango: [60, 76], toca: sec('71 70:2', 0.8), pauta: { clave: 0, bemoles: true } },
    { texto: 'La misma tecla puede tener dos nombres: esta es La sostenido si vienes del La, y Si bemol si vienes del Si.', rango: [60, 76], toca: sec('69 70 - 71 70', 0.7), marcas: [{ tonos: [70], dice: 'La♯ = Si♭' }] }),
  n('semitono', 'Tono y medio tono', 'La distancia más chica del piano', TECLADO,
    { texto: 'De una tecla a la que está pegada, blanca o negra, hay medio tono. Es la distancia más chica del piano.', rango: [60, 72], toca: sec('60 61 62 63 64', 0.6) },
    { texto: 'Dos medios tonos son un tono: te saltas una tecla. Entre Mi y Fa, y entre Si y Do, no hay negra: ahí hay medio tono.', rango: [60, 72], toca: sec('60 62 - 64 65 - 71 72', 0.6) }),
  n('pulgar', 'El paso del pulgar', 'Seguir subiendo cuando se acaban los dedos', TECLADO,
    { texto: 'Con cinco dedos no alcanza para ocho teclas. Después del dedo 3, el pulgar pasa por debajo de la mano y toca el Fa.', rango: [57, 76], toca: sec('60 62 64 65 67 69 71 72:2', 0.7), manos: [{ lado: 1, en: [[0, DO_SOL], [1.9, [65, 62, 64, 65, 67]], [2.6, [65, 67, 69, 71, 72]]] }] },
    { texto: 'De bajada es al revés: cuando llegas al pulgar, el dedo 3 cruza por encima.', rango: [57, 76], toca: sec('72 71 69 67 65 64 62 60:2', 0.7), manos: [{ lado: 1, en: [[0, [65, 67, 69, 71, 72]], [3.6, [65, 62, 64, 65, 67]], [4.5, DO_SOL]] }] }),

  n('pentagrama', 'El pentagrama', 'Cinco líneas donde se escribe la música', LEER,
    { texto: 'Son cinco líneas y los cuatro espacios que quedan entre ellas. Cada nota se sienta en una línea o en un espacio.', dibuja: lineas, dura: 7 },
    { texto: 'Se lee de izquierda a derecha. Mientras más arriba está la nota, más a la derecha está la tecla y más agudo suena.', rango: [60, 79], toca: sec('60 64 67 72 67 64 60', 0.7), pauta: { clave: 0 } },
    { texto: 'Una nota en línea y la siguiente en espacio son teclas vecinas. El Do central queda debajo, con su propia rayita.', rango: [60, 79], toca: sec('60 62 64 65 67', 0.7), pauta: { clave: 0, nombres: true } }),
  n('clave-sol', 'La clave de Sol', 'Dice dónde vive el Sol', LEER,
    { texto: 'Este signo se enrosca en la segunda línea y avisa: ahí va el Sol. Desde él se cuentan las demás. Casi siempre es la mano derecha.', rango: [60, 79], toca: sec('67:2 67 65 64 62 60:2', 0.7), pauta: { clave: 0, nombres: true } }),
  n('clave-fa', 'La clave de Fa', 'Dice dónde vive el Fa', LEER,
    { texto: 'Sus dos puntos abrazan la cuarta línea: ahí va el Fa. Se usa para los graves, casi siempre con la mano izquierda.', rango: [43, 62], toca: sec('53:2 53 52 50 48:2', 0.7, 2), pauta: { clave: 1, nombres: true } }),
  n('paso-salto', 'Paso y salto', 'Leer la distancia, no cada nombre', LEER,
    { texto: 'De línea a espacio hay un paso: la tecla vecina.', rango: [60, 76], toca: sec('60 62 64 65 67', 0.7), pauta: { clave: 0 } },
    { texto: 'De línea a línea, o de espacio a espacio, hay un salto: dejas una tecla blanca en medio.', rango: [60, 76], toca: sec('60 64 67 71', 0.8), pauta: { clave: 0 } }),
  n('armadura', 'La armadura', 'Los signos junto a la clave', LEER,
    { texto: 'Los sostenidos o bemoles que van junto a la clave valen para toda la pieza. Aquí, cada Fa se toca Fa sostenido aunque no lo diga la nota.', rango: [60, 79], toca: sec('62 64 66:2 67 66 64 62', 0.6), pauta: { clave: 0, armadura: [78] } }),

  n('pulso', 'El pulso', 'El latido parejo de la música', RITMO,
    { texto: 'La música late, como el corazón. Ese latido parejo es el pulso. La negra dura uno y se dice «ta».', ritmo: { figuras: 'nnnn nnnn', compas: 4, bpm: 76 } },
    { texto: 'El tempo es qué tan rápido va el pulso. Más lento o más rápido, siempre parejo.', ritmo: { figuras: 'nnnn nnnn', compas: 4, bpm: 116 } }),
  n('figuras', 'Las figuras', 'El dibujo de la nota dice cuánto dura', RITMO,
    { texto: 'La negra dura un latido. La blanca, que es hueca, dura dos. La redonda, hueca y sin palito, dura cuatro. Sigue la bola.', ritmo: { figuras: 'nnnn bb r r', compas: 4, bpm: 84 } },
    { texto: 'Una nota larga se sostiene: la tecla queda abajo hasta que termina.', rango: [57, 74], toca: sec('60 62 64:2 67:4', 0.65), pauta: { clave: 0 } }),
  n('corcheas', 'Las corcheas', 'Dos en cada latido', RITMO,
    { texto: 'Dos corcheas caben en un latido: «ti-ti». Van unidas por una barra.', ritmo: { figuras: 'nncccc nccnn', compas: 4, bpm: 72 } }),
  n('silencio', 'Los silencios', 'También se cuentan', RITMO,
    { texto: 'Este signo dura un latido en el que no suena nada. Suelta la tecla y sigue contando.', ritmo: { figuras: 'nsns nnns', compas: 4, bpm: 76 } }),
  n('compas', 'El compás', 'Cómo se agrupan los latidos', RITMO,
    { texto: 'Los latidos se agrupan, y una raya vertical separa cada grupo. Lo más común es de a cuatro. El primero pesa un poco más.', ritmo: { figuras: 'nnnn nnnn', compas: 4, bpm: 92 } },
    { texto: 'También se agrupan de a tres, como en el vals: uno, dos, tres.', ritmo: { figuras: 'nnn nnn', compas: 3, bpm: 104 } }),
  n('puntillo', 'El puntillo', 'Un punto que alarga la nota', RITMO,
    { texto: 'El punto al lado alarga la nota la mitad de lo que dura. La blanca con punto dura tres; la negra con punto, uno y medio.', ritmo: { figuras: 'tn pcnn', compas: 4, bpm: 72 } }),
  n('sincopa', 'La síncopa', 'La nota que cae entre los pulsos', RITMO,
    { texto: 'La nota larga no cae con el latido, sino entre dos. Marca el pulso con el pie y deja que se corra.', ritmo: { figuras: 'cncnn cncnn', compas: 4, bpm: 66 } }),

  n('escala', 'La escala', 'Las notas en fila, de un Do al otro', ARMONIA,
    { texto: 'Una escala es una fila ordenada de notas, como los peldaños de una escalera. La de Do son las ocho blancas de un Do al siguiente.', rango: [57, 76], toca: sec('60 62 64 65 67 69 71 72:2', 0.55), pauta: { clave: 0 } },
    { texto: 'La nota donde parte es la casa. Escucha cómo falta algo en el Si, y cómo descansa al llegar al Do.', rango: [57, 76], toca: sec('67 69 71:3 72:3', 0.7), marcas: [{ tonos: [60, 72] }] }),
  n('acorde', 'El acorde', 'Varias notas a la vez', ARMONIA,
    { texto: 'Un acorde son tres o más notas juntas. El más simple salta teclas: toca una, deja una. Do, Mi y Sol.', rango: [57, 74], toca: sec('60 64 67 60+64+67:3', 0.7), manos: [cinco(1, DO_SOL)] },
    { texto: 'Escrito parece un muñeco de nieve: tres notas apiladas. La de abajo le da el nombre.', rango: [60, 79], toca: sec('60+64+67:2 65+69+72:2 67+71+74:2', 0.7), pauta: { clave: 0 } }),
  n('arpegio', 'El arpegio', 'Un acorde, nota por nota', ARMONIA,
    { texto: 'Son las mismas notas del acorde, pero una tras otra, como en un arpa.', rango: [57, 76], toca: sec('60+64+67:3 60 64 67 72:3', 0.45), pauta: { clave: 0 } }),
  n('mayor-menor', 'Mayor y menor', 'Luz y sombra', ARMONIA,
    { texto: 'Baja medio tono la nota del medio y el acorde cambia de ánimo. Primero mayor, después menor.', rango: [57, 74], toca: sec('60+64+67:3 60+63+67:3', 0.6), pauta: { clave: 0, bemoles: true } }),
  n('inversion', 'La inversión', 'El mismo acorde, con otra nota abajo', ARMONIA,
    { texto: 'Do, Mi y Sol siguen siendo el mismo acorde aunque cambie cuál va abajo. Así la mano se mueve menos entre un acorde y otro.', rango: [57, 81], toca: sec('60+64+67:2 64+67+72:2 67+72+76:2', 0.7), pauta: { clave: 0 } }),

  n('ligado', 'Ligado y picado', 'Notas unidas o cortadas', EXPRESION,
    { texto: 'Ligado: cada tecla se suelta justo cuando baja la siguiente. No queda hueco.', rango: [57, 74], toca: sec('60 62 64 65 67:2', 0.6).map(x => ({ ...x, d: x.d * 1.1 })), manos: [cinco(1, DO_SOL)] },
    { texto: 'Picado: el dedo rebota y la nota queda corta. En la partitura lleva un punto encima o debajo.', rango: [57, 74], toca: sec('60 62 64 65 67', 0.6).map(x => ({ ...x, d: 0.14 })), manos: [cinco(1, DO_SOL)] }),
  n('matices', 'Los matices', 'Suave y fuerte', EXPRESION,
    { texto: 'La letra p, de piano, pide suave. La f, de forte, pide fuerte. No se golpea: se deja caer más o menos peso.', rango: [57, 74], toca: [...sec('60 64 67', 0.7, 1, 0.4, 0.25), ...sec('60 64 67', 0.7, 1, 2.9, 1)], manos: [cinco(1, DO_SOL)] }),
  n('pedal', 'El pedal', 'Deja sonando lo que tocaste', EXPRESION,
    { texto: 'Mientras lo pisas, las notas siguen sonando aunque sueltes la tecla. Al cambiar de acorde se levanta y se vuelve a pisar, para que no se mezclen.', rango: [48, 76], toca: [...sec('48 55 64', 0.6, 1, 0.4), ...sec('53 60 69', 0.6, 1, 2.6)], pie: [[0.5, 2.55], [2.85, 5]] }),

  // De la cuarta etapa en adelante.
  n('alberti', 'El bajo de Alberti', 'Un acorde que se mueve sin parar', ESTILOS,
    { texto: 'En vez de tocar el acorde junto, la izquierda lo reparte: grave, agudo, medio, agudo. La mano no se mueve de su lugar.', rango: [45, 62], toca: [...sec('48+52+55:3', 0.5, 2), ...sec('48 55 52 55 48 55 52 55', 0.32, 2, 2.2)], manos: [cinco(2, GRAVES)] }),
  n('septima', 'El acorde de séptima', 'Una nota más, que pide seguir', ARMONIA,
    { texto: 'Al acorde de siempre se le suma una cuarta nota arriba. Esa nota deja el sonido en el aire, con ganas de ir a otro acorde.', rango: [57, 76], toca: sec('60+64+67:2 60+64+67+70:3 60+65+69:3', 0.6), pauta: { clave: 0, bemoles: true } }),
  n('cromatica', 'La escala cromática', 'Todas las teclas, sin saltarse ninguna', ARMONIA,
    { texto: 'Sube de medio tono en medio tono, blancas y negras. El 3 va en las negras y el 1 en las blancas; cuando hay dos blancas pegadas, la segunda lleva el 2.', rango: [57, 76], toca: sec('60 61 62 63 64 65 66 67 68 69 70 71 72:3', 0.3) }),
  n('trino', 'El trino', 'Dos vecinas que se persiguen', EXPRESION,
    { texto: 'Dos notas vecinas que se alternan muy rápido. En la partitura es una «tr» sobre una sola nota. El brazo va suelto y los dedos casi no se levantan.', rango: [64, 79], toca: sec('72:4 72 74 72 74 72 74 72 74 72 74 72 74 72:6', 0.13, 1, 0.4), manos: [cinco(1, [71, 72, 74, 76, 77])] }),
  n('mordente', 'El mordente', 'Un pellizco a la nota', EXPRESION,
    { texto: 'La nota, su vecina de arriba y vuelta, tan rápido que parece una sola. Primero sin adorno, después con él.', rango: [64, 79], toca: [...sec('72:5', 0.2), ...sec('72:0.6 74:0.6 72:5', 0.2, 1, 1.8)], manos: [cinco(1, [71, 72, 74, 76, 77])] }),
  n('swing', 'El swing', 'Corcheas que se mecen', ESTILOS,
    { texto: 'Escritas parejas, dos por pulso, suenan así: iguales.', carriles: { pulsos: 4, bpm: 96, lineas: [{ dice: 'Parejas', golpes: cada(0.5, 4), tono: 72, color: COLOR[1] }, pulso(4)] } },
    { texto: 'Con swing la primera se alarga y la segunda llega tarde: larga, corta, larga, corta. En el blues y el jazz casi siempre van así, aunque se escriban parejas.', carriles: { pulsos: 4, bpm: 96, lineas: [{ dice: 'Con swing', golpes: cada(1, 4).flatMap(b => [b, b + 2 / 3]), tono: 72, color: COLOR[1] }, pulso(4)] } }),
  n('walking', 'El bajo que camina', 'Una nota por pulso, siempre avanzando', ESTILOS,
    { texto: 'La izquierda da un paso en cada pulso, sin detenerse, por las notas del acorde y sus vecinas. En inglés: walking bass.', rango: [45, 62], toca: sec('48 52 55 57 58 57 55 52 48:2', 0.45, 2) }),
  n('habanera', 'La habanera', 'El ritmo que viajó de Cuba al tango', ESTILOS,
    { texto: 'Larga, corta, y dos iguales. Casi siempre la lleva el bajo y se repite toda la pieza, mientras la derecha canta encima.', carriles: { pulsos: 8, bpm: 116, lineas: [{ dice: 'Habanera', golpes: [0, 1.5, 2, 3, 4, 5.5, 6, 7], tono: 60, color: COLOR[2] }, pulso(8)] } }),
  n('clave', 'La clave cubana', 'Tres golpes y dos golpes', ESTILOS,
    { texto: 'Cinco golpes en dos compases: tres en el primero y dos en el segundo. Todos los demás instrumentos se acomodan a ellos. No tiene que ver con la clave de Sol.', carriles: { pulsos: 8, bpm: 126, lineas: [{ dice: 'Clave', golpes: [0, 1.5, 3, 5, 6], tono: 84, color: COLOR[1] }, pulso(8)] } }),
  n('tresillo', 'El tresillo', 'Tres notas parejas en un pulso', RITMO,
    { texto: 'Donde caben dos corcheas entran tres notas iguales. Se escribe con un 3 encima. Dilo: «tre-si-llo», una sílaba por nota.', carriles: { pulsos: 4, bpm: 66, lineas: [{ dice: 'Tresillos', golpes: cada(1 / 3, 4), tono: 72, color: COLOR[1] }, pulso(4)] } }),
  n('tres-dos', 'Tres contra dos', 'Cada mano con su cuenta', RITMO,
    { texto: 'Una mano reparte el pulso en tres y la otra en dos. Caen juntas al comienzo. La segunda de la izquierda entra justo entre la segunda y la tercera de la derecha.', carriles: { pulsos: 2, bpm: 26, lineas: [{ dice: 'Derecha: tres', golpes: cada(1 / 3, 2), tono: 76, color: COLOR[1] }, { dice: 'Izquierda: dos', golpes: cada(0.5, 2), tono: 60, color: COLOR[2] }] } },
    { texto: 'A su velocidad ya no se cuenta: se oye como un solo tejido.', carriles: { pulsos: 4, bpm: 60, lineas: [{ dice: 'Derecha: tres', golpes: cada(1 / 3, 4), tono: 76, color: COLOR[1] }, { dice: 'Izquierda: dos', golpes: cada(0.5, 4), tono: 60, color: COLOR[2] }] } }),
  n('octavas-llenas', 'Tocar en octavas', 'La misma nota, dos veces, con una mano', EXPRESION,
    { texto: 'El pulgar y el meñique tocan la misma nota a una octava de distancia. La mano queda abierta como un arco y la muñeca, suelta. Si cansa, para.', rango: [57, 81], toca: sec('60+72 62+74 64+76 62+74 60+72:2', 0.75), manos: [{ lado: 1, en: [[0, [60, 64, 67, 69, 72]], [0.95, [62, 65, 69, 71, 74]], [1.7, [64, 67, 71, 72, 76]], [2.45, [62, 65, 69, 71, 74]], [3.2, [60, 64, 67, 69, 72]]] }] }),
  n('voces', 'Dos voces', 'Dos melodías a la vez', ESTILOS,
    { texto: 'Aquí ninguna mano acompaña: las dos cantan. La derecha empieza y la izquierda la imita un compás después, una octava más abajo.', rango: [57, 81], toca: [...sec('72 74 76 72 76 77 79:2', 0.5), ...sec('60 62 64 60 64 65 67:2', 0.5, 2, 2.4)] }),
  n('sonata', 'La forma sonata', 'Un viaje de ida y vuelta', ESTILOS,
    { texto: 'Primero presenta dos temas, A y B. Después los desarma y los pasea por otros tonos. Al final regresan los dos, y se siente como llegar a casa.', dibuja: sonata, dura: 7 }),
  n('rubato', 'El rubato', 'Robarle tiempo al pulso, y devolverlo', EXPRESION,
    { texto: 'La melodía se demora un poco y después se apura para alcanzar. El acompañamiento sigue parejo. Primero aprende la pieza derecha; el rubato viene al final.', carriles: { pulsos: 8, bpm: 84, lineas: [{ dice: 'Melodía', golpes: [0, 1.3, 2.55, 3.4, 4, 5.35, 6.5, 7.2], tono: 76, color: COLOR[1] }, { ...pulso(8), dice: 'Acompañamiento' }] } }),
];
/** Las líneas aparecen una por una, y después los espacios. */
function lineas(c: CanvasRenderingContext2D, w: number, alto: number, t: number) {
  const e = Math.min(alto / 9, 26), y = (l: number) => alto / 2 + (2 - l) * e, van = calma.matches ? 9 : t / 0.55;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let l = 0; l < 5; l++) if (van > l) {
    c.fillStyle = TINTA; c.fillRect(56, y(l) - 1, (w - 72) * Math.min(1, van - l), 2.4);
    c.fillStyle = COLOR[1]; c.font = `800 16px ${LETRA}`; c.fillText(String(l + 1), 34, y(l));
  }
  for (let l = 0; l < 4; l++) if (van > 5.5 + l) { c.fillStyle = `${COLOR[2]}2b`; c.fillRect(56, y(l + 1) + 2, w - 72, e - 3); c.fillStyle = COLOR[2]; c.font = `800 14px ${LETRA}`; c.fillText(String(l + 1), w - 40, y(l) - e / 2); }
}

// ---------- Cuándo se muestran ----------

/** La lección que estrena cada concepto. */
const ESTRENA: Record<string, string[]> = {
  'do-central': ['teclas', 'do-central'], 'dedos-derecha': ['mano', 'postura'], 'palmas-pulso': ['pulso'], lineas: ['pentagrama', 'clave-sol'], escalones: ['paso-salto'], figuras: ['figuras'],
  menique: ['mano-izquierda'], 'cinco-dedos-izq': ['clave-fa'], 'palmas-hueco': ['silencio'], 'palmas-tres': ['compas'], 'tres-tiempos': ['puntillo'], 'acorde-do': ['acorde'], 'palmas-corcheas': ['corcheas'],
  pulgar: ['pulgar'], 'escala-do': ['escala'], 'fa-sostenido': ['sostenido'], 'si-bemol': ['bemol'], 'dictado-negras': ['semitono'], 'octavas-sueltas': ['octava'], arpegio: ['arpegio'], 'escala-fa': ['armadura'],
  'la-menor': ['mayor-menor'], 'inversiones-do': ['inversion'], ligado: ['ligado'], 'pregunta-fuerte': ['matices'], 'palmas-sincopa': ['sincopa'],
  alberti: ['alberti'], 'blues-acordes': ['septima'], 'blues-shuffle': ['swing'], walking: ['walking'], 'palmas-habanera': ['habanera'], 'palmas-clave': ['clave'], cromatica: ['cromatica'], mordente: ['mordente'], trino: ['trino'],
  tresillos: ['tresillo'], 'tres-contra-dos': ['tres-dos'], 'octavas-izq': ['octavas-llenas'], 'canon-propio': ['voces'], 'kuhlau-0-20-3': ['sonata'], 'chopin7-0-8-3': ['rubato'],
};
/** Lo que conviene tener a mano en cada unidad. */
const REPASA: Record<string, string[]> = {
  'Tu mano derecha': ['mano', 'do-central', 'teclas'], 'Leer notas': ['pentagrama', 'clave-sol', 'figuras'], 'Tus primeras canciones': ['pentagrama', 'figuras', 'mano'], 'Tu mano izquierda': ['mano-izquierda', 'clave-fa', 'pentagrama'],
  'Las dos manos': ['clave-sol', 'clave-fa', 'figuras'], 'Sonidos y silencios': ['silencio', 'compas', 'figuras'], 'Ojos que leen': ['paso-salto', 'pentagrama'], 'Manos independientes': ['figuras', 'silencio'], Acordes: ['acorde', 'mano'],
  Ritmo: ['corcheas', 'puntillo', 'compas'], 'Canciones con acordes': ['acorde', 'mano-izquierda'], 'La mano viaja': ['pulgar', 'escala'], 'Teclas negras': ['sostenido', 'bemol', 'teclas'], 'Manos que saltan': ['octava', 'mano-izquierda'], 'Leer de a grupos': ['paso-salto', 'acorde'],
  Acompañar: ['alberti', 'arpegio', 'acorde'], 'Fa mayor y Re mayor': ['armadura', 'escala', 'pulgar'], 'El modo menor': ['mayor-menor', 'escala'], 'Acordes que se dan vuelta': ['inversion', 'acorde'], 'Seis tiempos': ['compas', 'corcheas'], 'Frases que respiran': ['ligado', 'matices'],
  'Rumbo a las intermedias': ['sincopa', 'corcheas'], 'El ojo rápido': ['armadura', 'acorde'], 'Escalas a dos manos': ['pulgar', 'escala', 'armadura'], 'Arpegios y cadencias': ['arpegio', 'inversion'],
  'El cuaderno de Anna Magdalena': ['armadura', 'voces'], Blues: ['septima', 'swing', 'walking'], 'Ritmos de nuestra América': ['habanera', 'clave', 'sincopa'], 'Cromatismos y adornos': ['cromatica', 'trino', 'mordente'], 'Un salón clásico': ['alberti', 'matices'], 'Leer con matices': ['matices', 'inversion'],
  'Estudios con nombre': ['matices', 'arpegio'], 'El pedal': ['pedal', 'arpegio'], 'Tres contra dos': ['tresillo', 'tres-dos'], 'Octavas y acordes llenos': ['octavas-llenas', 'acorde'], 'Séptimas y jazz': ['septima', 'swing', 'walking'], 'Dos voces iguales': ['voces'], 'Para Elisa, entera': ['pedal', 'arpegio'], 'Poesía sin palabras': ['rubato', 'pedal', 'tresillo'], 'Lectura de verdad': ['armadura', 'inversion'],
  'Escalas de concierto': ['pulgar', 'armadura'], 'Estudios de velocidad': ['pulgar', 'arpegio'], 'La sonata': ['sonata', 'alberti'], 'Chopin canta': ['rubato', 'pedal'], 'Valses para no bailar': ['rubato', 'compas'], Colores: ['tres-dos', 'pedal'], Ragtime: ['sincopa', 'octavas-llenas'],
};
export const laminaDe = (id: string) => LAMINAS.find(l => l.id === id)!;
const vistas = new Set(leer<string[]>('laminas', []));
const estrenaDe = (id: string) => LECCIONES.find(l => ESTRENA[l.id]?.includes(id) || (id === 'pedal' && conPedal(l)))!;
/** Ya la vio, o ya pasó por la lección que la trae. */
const conocida = (l: Lamina) => vistas.has(l.id) || pasada(estrenaDe(l.id));
/** En el orden del camino. */
const enOrden = () => [...LAMINAS].sort((a, b) => LECCIONES.indexOf(estrenaDe(a.id)) - LECCIONES.indexOf(estrenaDe(b.id)));
/** Lo nuevo que trae una lección y todavía no ha visto. */
export const porVer = (leccion: string, pedal = false) => [...(ESTRENA[leccion] ?? []), ...(pedal ? ['pedal'] : [])].filter(id => !vistas.has(id));
export const aMano = (leccion: string, unidad: string) => [...new Set([...(ESTRENA[leccion] ?? []), ...(REPASA[unidad] ?? [])])].slice(0, 4).map(laminaDe);

// ---------- Hojas ----------

export interface Marco {
  hoja: HTMLDialogElement;
  mostrar(clase: string, ...hijos: Node[]): void;
  /** Avisa cada tecla del piano de verdad. */
  alTocar(f: (tono: number) => void): void;
}
const finDe = (p: Paso) => p.dura ?? (p.carriles ? 1 + (p.carriles.pulsos * 60) / p.carriles.bpm : p.ritmo ? 0.4 + (leerRitmo(p.ritmo.figuras).reduce((a, f) => Math.max(a, f.t), 0) + 2) * 60 / p.ritmo.bpm : p.toca ? Math.max(...p.toca.map(x => x.t + x.d)) + 0.9 : 4);

let detener = () => {};
/** Muestra varias láminas seguidas, un paso por toque. Al terminar, o al saltarlas, sigue con `luego`. */
export function verLaminas(m: Marco, ids: string[], luego: () => unknown, ultimo = 'Listo') {
  const pasos = ids.flatMap(id => laminaDe(id).pasos.map(p => ({ l: laminaDe(id), p })));
  // Saltarlas también vale: no se insiste.
  const terminar = () => { detener(); ids.forEach(id => vistas.add(id)); guardar('laminas', [...vistas]); luego(); };
  const ver = (k: number) => {
    detener();
    const { l, p } = pasos[k], fin = k === pasos.length - 1;
    const lienzo = h('canvas', { class: 'lamina', role: 'img', 'aria-label': `Dibujo: ${l.nombre}` });
    if (!vistas.has(l.id)) { vistas.add(l.id); guardar('laminas', [...vistas]); }
    const suena = !!(p.toca || p.ritmo || p.carriles);
    m.mostrar('laminas', h('p', { class: 'migaja' }, l.grupo), h('h2', {}, l.nombre), lienzo, h('p', { class: 'texto', 'aria-live': 'polite' }, conCifra(p.texto)),
      h('div', { class: 'puntos', 'aria-hidden': 'true' }, ...pasos.map((_, i) => h('i', { class: i === k ? 'va' : '' }))),
      h('div', { class: 'acciones' }, !fin && h('button', { onclick: terminar }, 'Saltar'), suena && h('button', { onclick: () => partir() }, 'Otra vez'), h('button', { class: 'principal', onclick: () => (fin ? terminar() : ver(k + 1)) }, fin ? ultimo : 'Sigue')));
    // Suena una vez; el dibujo sigue repitiéndose en silencio.
    let inicio = 0, antes = -1, vuelta = 0, viva = true, dedo: number | undefined;
    const mias = new Set<number>(), dura = finDe(p);
    const partir = () => { activarAudio(); inicio = performance.now(); antes = -1; vuelta = 0; };
    const golpes: [number, () => void][] = p.carriles
      ? p.carriles.lineas.flatMap(l => l.golpes.map(g => [0.4 + (g * 60) / p.carriles!.bpm, () => (l.color === GRIS ? clic(g % 4 === 0) : sonar(l.tono, 0.35, 0.6))] as [number, () => void]))
      : p.ritmo
      ? leerRitmo(p.ritmo.figuras).flatMap(f => { const t = 0.4 + (f.t * 60) / p.ritmo!.bpm; return f.signo === 's' ? [] : [[t, () => sonar(72, 0.3, 0.6)] as [number, () => void]]; })
        .concat(Array.from({ length: Math.round(leerRitmo(p.ritmo.figuras).at(-1)!.t) + 1 }, (_, i) => [0.4 + (i * 60) / p.ritmo!.bpm, () => clic(i % p.ritmo!.compas === 0)]))
      : (p.toca ?? []).map(x => { const suelta = p.pie?.find(([a, b]) => x.t < b && x.t + x.d > a); return [x.t, () => x.tonos.forEach(y => sonar(y, suelta ? suelta[1] - x.t : x.d, x.fuerza))]; });
    const pintar = (ahora: number) => {
      if (!viva) return;
      if (!m.hoja.open || !lienzo.isConnected) return detener();
      let t = (ahora - inicio) / 1000;
      if (t >= dura) { inicio = ahora; t = 0; antes = -1; vuelta++; }
      if (!vuelta) for (const [en, f] of golpes) if (en > antes && en <= t) f();
      antes = t;
      if (lienzo.clientWidth) {
        const dpr = Math.min(devicePixelRatio, 2);
        const c = lienzo.width === Math.floor(lienzo.clientWidth * dpr) && lienzo.height === Math.floor(lienzo.clientHeight * dpr) ? lienzo.getContext('2d')! : ajustarLienzo(lienzo);
        cuadro(c, lienzo.clientWidth, lienzo.clientHeight, p, t, mias);
      }
      requestAnimationFrame(pintar);
    };
    // Las teclas dibujadas también se tocan.
    const suelta = () => { if (dedo !== undefined) { soltar(dedo); mias.delete(dedo); dedo = undefined; } };
    if (p.rango) {
      lienzo.onpointerdown = e => {
        const r = lienzo.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, arriba = p.pauta ? r.height * 0.46 : 30, alto = r.height - arriba - (p.manos?.length || p.pie ? r.height * 0.24 : 0);
        if (y < arriba) return;
        const cual = [...medirTeclas(...p.rango!, r.width).teclas].filter(([, k]) => x >= k.x && x < k.x + k.ancho), t = (y < arriba + alto * 0.62 && cual.find(([, k]) => k.negra) || cual.find(([, k]) => !k.negra))?.[0];
        if (t === undefined) return;
        suelta(); dedo = t; mias.add(t); activarAudio(); presionar(t, 0.7);
      };
      lienzo.onpointerup = lienzo.onpointercancel = lienzo.onpointerleave = suelta;
      m.alTocar(t => { mias.add(t); setTimeout(() => mias.delete(t), 500); });
    }
    detener = () => { viva = false; suelta(); detener = () => {}; };
    partir();
    requestAnimationFrame(pintar);
  };
  ver(0);
}

const sinTilde = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Todos los conceptos: primero los que ya vio, y después los que vienen, que también se pueden abrir. */
export function glosario(m: Marco, buscado = '') {
  detener();
  const orden = enOrden(), sabidas = orden.filter(conocida), vienen = orden.filter(l => !conocida(l));
  // Lo que se sumó desde la última vez que lo abrió.
  const antes = leer<string[] | null>('glosario', null), nuevas = new Set(antes ? sabidas.filter(l => !antes.includes(l.id)).map(l => l.id) : []);
  const ficha = (l: Lamina, viene: boolean) => {
    const muestra = h('canvas', { 'aria-hidden': 'true' });
    const p = l.pasos.at(-1)!, quieto = p.toca ? p.toca[0].t + 0.1 : p.ritmo || p.carriles ? 0 : 99;
    conSignos(() => { if (muestra.clientWidth) cuadro(ajustarLienzo(muestra), muestra.clientWidth, muestra.clientHeight, p, quieto); });
    return h('button', { class: viene ? 'viene' : undefined, onclick: () => verLaminas(m, [l.id], () => glosario(m, campo.value), 'Volver al glosario') }, muestra,
      h('b', {}, l.nombre, nuevas.has(l.id) && h('i', { class: 'nueva' }, 'Nuevo')), h('small', {}, conCifra(l.breve)), viene && h('small', { class: 'cuando' }, `Etapa ${unidadDe(estrenaDe(l.id)).etapa}`));
  };
  const lista = h('div', {}), campo = h('input', { type: 'search', class: 'buscar', placeholder: `Buscar en ${LAMINAS.length} palabras`, 'aria-label': 'Buscar en el glosario', value: buscado, oninput: () => pintar() });
  const pintar = () => {
    const q = sinTilde(campo.value.trim()), da = (l: Lamina) => !q || sinTilde([l.nombre, l.breve, l.grupo, ...l.pasos.map(p => p.texto)].join(' ')).includes(q);
    // Primero las que se llaman así, y después las que lo mencionan.
    const van = (x: Lamina[]) => x.filter(da).sort((a, b) => Number(!sinTilde(a.nombre).includes(q)) - Number(!sinTilde(b.nombre).includes(q)) || Number(nuevas.has(b.id)) - Number(nuevas.has(a.id)));
    const [ya, faltan] = [van(sabidas), van(vienen)];
    const parte = (titulo: string, x: Lamina[], viene: boolean) => (x.length ? [h('h3', {}, titulo), h('div', { class: 'fichas-glosario' }, ...x.map(l => ficha(l, viene)))] : []);
    lista.replaceChildren(...parte(`Lo que ya viste · ${sabidas.length} de ${LAMINAS.length}`, ya, false), ...parte('Lo que viene, por si quieres mirar', faltan, true),
      ...(ya.length + faltan.length ? [] : [h('p', { class: 'texto' }, 'No está esa palabra. Prueba con otra, como «escala» o «dedo».')]));
  };
  m.mostrar('glosario', h('div', { class: 'cabecera-glosario' }, h('h2', { tabindex: '-1', autofocus: true }, 'Glosario'), campo), lista,
    h('div', { class: 'acciones' }, h('button', { class: 'principal', onclick: () => m.hoja.close() }, 'Cerrar')));
  pintar();
  guardar('glosario', sabidas.map(l => l.id));
}

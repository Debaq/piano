// Leer partitura más allá de nombrar notas: distancias, acordes de un vistazo, escribir y los signos.
import { circuloDe, dibujarNotas, espera, lienzoDe, type Actividad, type Marco } from './actividades';
import { sonar } from './audio';
import { h } from './dom';
import { anotarNota, elegirNota, estadoNota, nivelLectura, type Estado } from './lectura-datos';
import { BASE, CLAVE, SIGNO, SIGNOS, pasoDe } from './partitura';
import { BIEN, COLOR, LETRA, TINTA, ajustarLienzo, esNegra, nombre } from './teclado';

const LINEA = '#8d7da3';
const alAzar = <T>(x: T[]) => x[Math.floor(Math.random() * x.length)];
const mezclar = <T>(x: T[]) => x.map(v => [Math.random(), v] as const).sort((a, b) => a[0] - b[0]).map(v => v[1]);
const BLANCAS = Array.from({ length: 49 }, (_, i) => 36 + i).filter(t => !esNegra(t));

/** Dibuja ahora y cada vez que cambie el tamaño. */
function siempre(m: Marco, lienzo: HTMLCanvasElement, f: (c: CanvasRenderingContext2D, w: number, alto: number) => void) {
  const pinta = () => { if (lienzo.clientWidth) f(ajustarLienzo(lienzo), lienzo.clientWidth, lienzo.clientHeight); };
  const ro = new ResizeObserver(pinta);
  ro.observe(lienzo);
  addEventListener('resize', pinta); // también avisa que llegó la fuente de signos
  m.limpiar(() => { ro.disconnect(); removeEventListener('resize', pinta); });
  return pinta;
}
interface Pregunta { opciones: string[]; buena: string; aviso: string; pista: string; dibuja(c: CanvasRenderingContext2D, w: number, alto: number, resuelta: boolean): void; suena(): void; explica: string; tecla?(tono: number): boolean | undefined }
/** Preguntas de elegir: la primera vez que falla da una pista; la segunda, muestra la respuesta. */
function preguntar(m: Marco, cuantas: number, etiqueta: string, nueva: (n: number) => Pregunta, consejo: string) {
  const lienzo = lienzoDe(etiqueta), caja = h('div', { class: 'act-notas opciones-lectura' });
  let [n, bien, casi, errores, libre, resuelta] = [0, 0, 0, 0, true, false];
  let p: Pregunta;
  const pinta = siempre(m, lienzo, (c, w, alto) => p.dibuja(c, w, alto, resuelta));
  const responder = async (cual: string, b?: HTMLElement) => {
    if (!libre) return;
    if (cual !== p.buena) {
      b?.classList.add('mal');
      if (!errores++) { m.aviso(p.pista); return; }
    } else if (!errores) bien++;
    else casi++; // con la pista vale la mitad
    libre = false;
    resuelta = true;
    [...caja.children].find(x => (x as HTMLElement).dataset.v === p.buena)?.classList.add('bien');
    m.aviso(p.explica);
    pinta();
    p.suena();
    await espera(errores ? 2300 : 1300);
    if (!m.viva()) return;
    if (++n < cuantas) return otra();
    m.fin(Math.round((100 * (bien + casi / 2)) / cuantas), `${bien} de ${cuantas} a la primera${casi ? ` y ${casi} a la segunda` : ''}.${bien < cuantas * 0.8 ? ` ${consejo}` : ''}`);
  };
  const otra = () => {
    p = nueva(n);
    [errores, libre, resuelta] = [0, true, false];
    caja.replaceChildren(...p.opciones.map(o => h('button', { 'data-v': o, onclick: (e: Event) => void responder(o, e.currentTarget as HTMLElement) }, o)));
    m.aviso(`${n + 1} de ${cuantas}. ${p.aviso}`);
    pinta();
  };
  m.alTocar(t => { const r = libre ? p.tecla?.(t) : undefined; if (r !== undefined) void responder(r ? p.buena : ''); });
  m.poner(lienzo, caja);
  otra();
}

// ---------- Distancias ----------

const CHICA = ['Se repite', 'paso', 'salto'];
const DISTANCIA = ['Se repite', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava'];
const POR_FORMA = ['', 'De línea a espacio, o al revés: la tecla de al lado.', 'De línea a línea, o de espacio a espacio: se salta una tecla.', 'De línea a espacio, con una línea en medio.', 'De línea a línea, con otra línea en medio.', 'De línea a espacio, con dos líneas en medio.', 'De línea a línea, con dos líneas en medio.', 'El mismo nombre: una en línea y la otra en espacio, lejos.'];
export function distancia(m: Marco, a: Extract<Actividad, { tipo: 'distancia' }>) {
  // Con distancias chicas también importa hacia dónde va.
  const conRumbo = Math.max(...a.saltos) <= 2;
  let antes = '';
  preguntar(m, a.cuantas, 'Dos notas en el pentagrama', () => {
    let i: number, j: number, s: number;
    do {
      const grave = a.graves && Math.random() < 0.5;
      const pueden = BLANCAS.filter(t => (grave ? t >= 41 && t <= 59 : t >= 60 && t <= 79));
      s = alAzar(a.saltos) * (Math.random() < 0.5 ? 1 : -1);
      i = BLANCAS.indexOf(alAzar(pueden));
      j = i + s;
      if (!pueden.includes(BLANCAS[j])) j = i - s;
      if (!pueden.includes(BLANCAS[j])) j = i;
    } while ((j === i && s) || `${i},${j}` === antes);
    antes = `${i},${j}`;
    const [uno, dos] = [BLANCAS[i], BLANCAS[j]], d = Math.abs(j - i);
    const rumbo = (x: number, sube: boolean) => (x ? `${sube ? 'Sube' : 'Baja'} un ${CHICA[x]}` : CHICA[0]);
    const buena = conRumbo ? rumbo(d, j > i) : DISTANCIA[d];
    return {
      opciones: conRumbo ? [...(a.saltos.includes(2) ? [rumbo(2, false)] : []), rumbo(1, false), ...(a.saltos.includes(0) ? [CHICA[0]] : []), rumbo(1, true), ...(a.saltos.includes(2) ? [rumbo(2, true)] : [])] : [...a.saltos].sort((x, y) => x - y).map(x => DISTANCIA[x]),
      buena, aviso: `La primera es ${nombre(uno)}. ¿Cómo llega a la otra?`,
      pista: d ? POR_FORMA[d] : 'Mira la altura: están en el mismo lugar.', explica: `${buena}: ${nombre(uno)}, ${nombre(dos)}`,
      dibuja: (c, w, alto, lista) => dibujarNotas(c, w, alto, [{ tono: uno, color: TINTA, texto: nombre(uno), x: 0.3 }, { tono: dos, color: lista ? BIEN : COLOR[1], texto: lista ? nombre(dos) : undefined, x: 0.62 }], uno < 60 ? 1 : 0),
      suena: () => { sonar(uno, 0.45); setTimeout(() => sonar(dos, 0.7), 450); },
      // En el piano: la segunda nota es la respuesta; la primera no cuenta como error.
      tecla: t => (t % 12 === dos % 12 ? true : t % 12 === uno % 12 ? undefined : false),
    };
  }, 'No nombres las dos: ubica la primera y mide el salto con los ojos.');
}

// ---------- Acordes ----------

const FORMA = [[0, 2, 4], [2, 4, 7], [4, 7, 9]];
const GRADOS = [0, 2, 4, 5, 7, 9, 11];
/** `raiz`: grado de la escala de Do, de 0 a 5. Los de Re, Mi y La son menores. */
const nombreAcorde = (raiz: number) => `${nombre(60 + GRADOS[raiz])}${[1, 2, 5].includes(raiz) ? ' menor' : ''}`;
export function acorde(m: Marco, a: Extract<Actividad, { tipo: 'acorde' }>) {
  let antes = '';
  preguntar(m, a.cuantas, 'Un acorde en el pentagrama', () => {
    let raiz: number, vuelta: number;
    do [raiz, vuelta] = [alAzar(a.raices), alAzar(a.vueltas)]; while (`${raiz},${vuelta}` === antes && a.raices.length * a.vueltas.length > 1);
    antes = `${raiz},${vuelta}`;
    const baja = raiz >= 5 && vuelta === 2 ? 7 : 0; // que no se vaya muy arriba
    const tonos = FORMA[vuelta].map(g => { const x = raiz + g - baja; return 60 + 12 * Math.floor(x / 7) + GRADOS[((x % 7) + 7) % 7]; });
    const tocadas = new Set<number>();
    const buena = nombreAcorde(raiz);
    return {
      opciones: a.raices.map(nombreAcorde), buena, aviso: '¿Qué acorde es?',
      pista: vuelta === 0 ? 'Tres seguidas en línea, o tres en espacio: la de abajo le da el nombre.' : 'Busca el hueco: la nota de arriba del hueco le da el nombre.',
      explica: `${buena}: ${tonos.map(t => nombre(t)).join(', ')}`,
      dibuja: (c, w, alto, lista) => dibujarNotas(c, w, alto, tonos.map((tono, i) => ({ tono, color: lista ? (i === FORMA[vuelta].findIndex(g => g % 7 === 0) ? BIEN : TINTA) : TINTA, x: 0.45, redonda: true })), 0),
      suena: () => tonos.forEach((t, i) => setTimeout(() => sonar(t, 1.1), i * 130)),
      tecla: t => {
        if (!tonos.some(x => x % 12 === t % 12)) return false;
        tocadas.add(t % 12);
        return tocadas.size === 3 ? true : undefined;
      },
    };
  }, a.vueltas.length > 1 ? 'Si hay un hueco, la nota que está justo arriba de él es la que manda.' : 'Mira solo la nota de abajo y la forma: no cuentes las tres.');
}

// ---------- Escribir ----------

export function escribir(m: Marco, a: Extract<Actividad, { tipo: 'escribir' }>) {
  const lienzo = lienzoDe('Pentagrama para poner la nota');
  let [n, bien, casi, errores, tono, puesta, libre, muestra] = [0, 0, 0, 0, a.notas[0], 0, true, false];
  let geo = { linea: 0, e: 10 };
  const deFa = () => tono < 60;
  const pueden = () => BLANCAS.filter(t => (deFa() ? t >= 38 && t <= 60 : t >= 57 && t <= 84));
  const pinta = siempre(m, lienzo, (c, w, alto) => {
    geo = dibujarNotas(c, w, alto, [
      ...(puesta ? [{ tono: puesta, color: muestra ? (puesta % 12 === tono % 12 ? BIEN : '#ab9fbd') : COLOR[1], x: 0.45, texto: muestra ? nombre(puesta) : undefined }] : []),
      ...(muestra && puesta % 12 !== tono % 12 ? [{ tono, color: BIEN, x: 0.75, texto: nombre(tono) }] : []),
    ], deFa() ? 1 : 0);
  });
  const poner = (e: PointerEvent) => {
    if (!libre) return;
    const paso = Math.round(((geo.linea - (e.clientY - lienzo.getBoundingClientRect().top)) * 2) / geo.e) + BASE[deFa() ? 1 : 0];
    const cerca = pueden().reduce((x, y) => (Math.abs(pasoDe(y) - paso) < Math.abs(pasoDe(x) - paso) ? y : x));
    if (cerca === puesta) return;
    puesta = cerca;
    listo.disabled = false;
    pinta();
  };
  lienzo.onpointerdown = e => { lienzo.setPointerCapture(e.pointerId); poner(e); };
  lienzo.onpointermove = e => { if (e.buttons || e.pressure) poner(e); };
  const pide = () => { m.aviso(`${n + 1} de ${a.cuantas}. Pon un ${nombre(tono)} en la clave de ${deFa() ? 'Fa' : 'Sol'}`); sonar(tono, 0.8); };
  const revisar = async () => {
    if (!libre || !puesta) return;
    if (puesta % 12 !== tono % 12 && !errores++) {
      const d = pasoDe(puesta) - pasoDe(tono);
      sonar(puesta, 0.6);
      return m.aviso(`Ese es ${nombre(puesta)}. El ${nombre(tono)} está más ${d > 0 ? 'abajo' : 'arriba'}`);
    }
    libre = false;
    muestra = true;
    listo.disabled = true;
    const acierta = puesta % 12 === tono % 12;
    if (acierta) { if (errores) casi++; else bien++; }
    anotarNota(tono, acierta && !errores);
    m.aviso(acierta ? `Eso es, ${nombre(tono)}` : `Este es ${nombre(tono)}`);
    sonar(tono, 0.8);
    pinta();
    await espera(acierta ? 1000 : 2000);
    if (!m.viva()) return;
    if (++n >= a.cuantas) return m.fin(Math.round((100 * (bien + casi / 2)) / a.cuantas), `${bien} de ${a.cuantas} a la primera${casi ? ` y ${casi} a la segunda` : ''}.${bien < a.cuantas * 0.8 ? ' Parte de una que ya sepas y cuenta línea, espacio, línea.' : ' Quien escribe, lee el doble.'}`);
    tono = elegirNota(a.notas, tono);
    [errores, puesta, libre, muestra] = [0, 0, true, false];
    pinta();
    pide();
  };
  const listo = h('button', { class: 'principal', disabled: true, onclick: () => void revisar() }, 'Listo');
  tono = elegirNota(a.notas);
  m.poner(lienzo, h('div', { class: 'acciones' }, h('button', { onclick: () => sonar(tono, 0.8) }, 'Oír la nota'), listo));
  pide();
}

// ---------- Signos ----------

interface Ficha { nombre: string; que: string; /** Nota, cuándo (en pulsos), cuánto dura y con qué fuerza. */ demo: [number, number, number, number][] }
const frase = (fuerza: (i: number) => number, dura = 0.95): Ficha['demo'] => [60, 62, 64, 65, 67].map((t, i) => [t, i, dura, fuerza(i)]);
const escala = (cambia: Record<number, number>): Ficha['demo'] => [0, 2, 4, 5, 7, 9, 11, 12].map((g, i) => [60 + g + (cambia[g] ?? 0), i * 0.6, 0.55, 0.6]);
export const FICHAS: Record<string, Ficha> = {
  piano: { nombre: 'Piano', que: 'Toca suave', demo: frase(() => 0.28) },
  forte: { nombre: 'Forte', que: 'Toca fuerte', demo: frase(() => 0.95) },
  mezzo: { nombre: 'Mezzoforte', que: 'Ni suave ni fuerte: a media voz', demo: frase(() => 0.6) },
  calderon: { nombre: 'Calderón', que: 'Quédate en la nota un momento más', demo: [[64, 0, 0.9, 0.6], [62, 1, 0.9, 0.6], [60, 2, 3, 0.7]] },
  staccato: { nombre: 'Staccato', que: 'Corta y salta, como si quemara', demo: frase(() => 0.6, 0.18) },
  ligadura: { nombre: 'Ligadura de frase', que: 'Une las notas, sin soltar entre ellas', demo: frase(i => 0.5 + 0.08 * i, 1.15) },
  union: { nombre: 'Ligadura de unión', que: 'Son una sola nota larga: no se repite', demo: [[67, 0, 3.6, 0.65]] },
  acento: { nombre: 'Acento', que: 'Esa nota va más marcada', demo: [[60, 0, 0.9, 0.4], [60, 1, 0.9, 1], [60, 2, 0.9, 0.4], [60, 3, 0.9, 1]] },
  crescendo: { nombre: 'Crescendo', que: 'Cada vez más fuerte', demo: frase(i => 0.25 + 0.18 * i) },
  diminuendo: { nombre: 'Diminuendo', que: 'Cada vez más suave', demo: frase(i => 0.97 - 0.18 * i) },
  repeticion: { nombre: 'Barra de repetición', que: 'Vuelve atrás y toca ese trozo otra vez', demo: [[60, 0, 0.5, 0.6], [64, 0.5, 0.5, 0.6], [67, 1, 0.9, 0.6], [60, 2, 0.5, 0.6], [64, 2.5, 0.5, 0.6], [67, 3, 0.9, 0.6]] },
  becuadro: { nombre: 'Becuadro', que: 'Borra el sostenido o el bemol: tecla blanca', demo: [[66, 0, 0.9, 0.6], [65, 1, 1.4, 0.6]] },
  'sostenido-1': { nombre: 'Un sostenido en la armadura', que: 'Todos los Fa van en la tecla negra', demo: escala({ 5: 1 }) },
  'sostenido-2': { nombre: 'Dos sostenidos en la armadura', que: 'Fa y Do van en la tecla negra', demo: [62, 64, 66, 67, 69, 71, 73, 74].map((t, i) => [t, i * 0.6, 0.55, 0.6]) },
  'bemol-1': { nombre: 'Un bemol en la armadura', que: 'Todos los Si van en la tecla negra', demo: escala({ 11: -1 }) },
  'bemol-2': { nombre: 'Dos bemoles en la armadura', que: 'Si y Mi van en la tecla negra', demo: [58, 60, 62, 63, 65, 67, 69, 70].map((t, i) => [t, i * 0.6, 0.55, 0.6]) },
  'compas-34': { nombre: 'Tres por cuatro', que: 'Tres negras por compás, como un vals', demo: [0, 1, 2, 3, 4, 5].map(i => [i % 3 ? 64 : 48, i * 0.8, 0.6, i % 3 ? 0.4 : 0.8]) },
  'compas-44': { nombre: 'Cuatro por cuatro', que: 'Cuatro negras por compás, como una marcha', demo: [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i % 4 ? 64 : 48, i * 0.7, 0.5, i % 4 ? 0.4 : 0.8]) },
  'compas-68': { nombre: 'Seis por ocho', que: 'Seis corcheas por compás, en dos grupos de tres', demo: Array.from({ length: 12 }, (_, i) => [i % 6 === 0 ? 48 : i % 3 === 0 ? 55 : 64, i * 0.4, 0.35, i % 3 ? 0.35 : 0.75]) },
  pedal: { nombre: 'Pedal', que: 'Pisa el pedal derecho', demo: [[48, 0, 5, 0.6], [55, 0.5, 4.5, 0.5], [60, 1, 4, 0.5], [64, 1.5, 3.5, 0.5], [67, 2, 3, 0.5]] },
  'pedal-fuera': { nombre: 'Fin del pedal', que: 'Suelta el pedal', demo: [[48, 0, 1.5, 0.6], [55, 0.5, 1, 0.5], [60, 1, 0.5, 0.5]] },
};

/** El signo en su lugar de siempre: sobre un pentagrama corto con notas. */
export function dibujarFicha(c: CanvasRenderingContext2D, w: number, alto: number, id: string) {
  c.clearRect(0, 0, w, alto);
  const e = Math.min(alto / 12, w / 21, 18), ancho = 19 * e, x0 = (w - ancho) / 2, linea = alto / 2 + 1.6 * e;
  const signo = (s: string, x: number, y: number, tam = 4 * e) => { c.font = `${tam}px ${SIGNOS}`; c.textAlign = 'center'; c.fillText(s, x, y); };
  const y = (tono: number) => linea - ((pasoDe(tono) - BASE[0]) * e) / 2;
  const nota = (tono: number, px: number, figura: 'negra' | 'blanca' = 'negra') => {
    c.fillStyle = TINTA; signo(SIGNO[figura], px, y(tono));
    c.fillRect(px + 0.5 * e, y(tono) - 3.5 * e, 1.8, 3.5 * e);
  };
  c.textBaseline = 'alphabetic';
  c.fillStyle = LINEA;
  for (let l = 0; l < 5; l++) c.fillRect(x0, linea - l * e, ancho, 1.4);
  c.fillStyle = TINTA;
  signo(CLAVE[0], x0 + 1.8 * e, linea - e);
  const [a1, b1, c1, d1] = [6.5, 9.8, 13.1, 16.4].map(k => x0 + k * e);
  const arco = (de: number, a: number, py: number, hondo: number) => {
    c.beginPath(); c.moveTo(de, py); c.quadraticCurveTo((de + a) / 2, py + hondo * 2, a, py); c.quadraticCurveTo((de + a) / 2, py + hondo * 2 - 0.55 * e, de, py); c.fill();
  };
  const rojo = () => { c.fillStyle = COLOR[1]; c.strokeStyle = COLOR[1]; };
  if (/^(sostenido|bemol)-/.test(id)) {
    const cuantos = Number(id.at(-1)), sost = id[0] === 's';
    rojo();
    (sost ? [77, 72] : [71, 76]).slice(0, cuantos).forEach((t, i) => signo(sost ? SIGNO.sostenido : '\uE260', x0 + (4.4 + i * 1.15) * e, y(t)));
    nota(67, b1 + e); nota(69, c1 + e); nota(71, d1 + e);
  } else if (id.startsWith('compas-')) {
    rojo();
    signo(String.fromCodePoint(0xE080 + Number(id.at(-2))), x0 + 4.9 * e, linea - 3 * e);
    signo(String.fromCodePoint(0xE080 + Number(id.at(-1))), x0 + 4.9 * e, linea - e);
    nota(64, b1); nota(67, c1); nota(69, d1);
  } else if (id === 'repeticion') {
    nota(60 + 4, a1); nota(67, b1);
    rojo();
    c.fillRect(d1, linea - 4 * e, 0.5 * e, 4 * e + 1.4); c.fillRect(d1 - 0.55 * e, linea - 4 * e, 1.8, 4 * e + 1.4);
    for (const k of [1.5, 2.5]) { c.beginPath(); c.arc(d1 - 1.2 * e, linea - k * e, 0.27 * e, 0, 7); c.fill(); }
  } else if (id === 'becuadro') {
    nota(65, a1 + e); rojo(); signo(SIGNO.sostenido, a1 - 0.4 * e, y(65)); nota(65, c1 + e); rojo(); signo('\uE261', c1 - 0.4 * e, y(65));
  } else if (id === 'union') {
    nota(67, a1 + e, 'blanca'); nota(67, c1, 'blanca'); rojo(); arco(a1 + 1.3 * e, c1 - 0.3 * e, y(67) + 0.8 * e, 0.8 * e);
  } else {
    const tonos = id === 'calderon' ? [67, 65, 64] : [64, 65, 67, 69];
    const xs = [a1, b1, c1, d1].slice(0, tonos.length);
    tonos.forEach((t, i) => nota(t, xs[i], id === 'calderon' && i === 2 ? 'blanca' : 'negra'));
    rojo();
    const abajo = linea + 3.3 * e;
    if (id === 'staccato') tonos.forEach((t, i) => { c.beginPath(); c.arc(xs[i], y(t) + 1.15 * e, 0.28 * e, 0, 7); c.fill(); });
    else if (id === 'acento') [1, 3].forEach(i => signo('\uE4A0', xs[i], y(tonos[i]) + 2 * e));
    else if (id === 'ligadura') arco(a1 - 0.2 * e, d1 + 0.2 * e, y(64) + e, 1.1 * e);
    else if (id === 'calderon') signo('\uE4C0', xs[2], linea - 5.2 * e);
    else if (id === 'piano' || id === 'forte' || id === 'mezzo') signo({ piano: '\uE520', forte: '\uE522', mezzo: '\uE52D' }[id], a1, abajo, 5 * e);
    else if (id === 'pedal' || id === 'pedal-fuera') signo(id === 'pedal' ? '\uE650' : '\uE655', id === 'pedal' ? a1 : d1, abajo + 0.6 * e);
    else {
      const crece = id === 'crescendo', [chico, grande] = crece ? [a1, d1] : [d1, a1];
      c.lineWidth = 0.22 * e; c.beginPath(); c.moveTo(grande, abajo - 1.2 * e); c.lineTo(chico, abajo - 0.4 * e); c.lineTo(grande, abajo + 0.4 * e); c.stroke();
    }
  }
}

/** Primero se presentan uno por uno, con su sonido; después, a reconocerlos. */
export function signos(m: Marco, a: Extract<Actividad, { tipo: 'signos' }>) {
  let relojes: number[] = [];
  const calla = () => { relojes.forEach(clearTimeout); relojes = []; };
  m.limpiar(calla);
  const suena = (id: string) => { calla(); relojes = FICHAS[id].demo.map(([t, cuando, dura, f]) => window.setTimeout(() => sonar(t, dura * 0.42, f), cuando * 420)); };
  const quiz = () => {
    calla();
    const bolsa: string[] = [];
    preguntar(m, a.cuantas, 'Un signo de la partitura', () => {
      if (!bolsa.length) bolsa.push(...mezclar(a.cuales));
      const id = bolsa.pop()!, f = FICHAS[id];
      const otras = mezclar([...a.cuales, ...Object.keys(FICHAS)].filter((x, i, l) => x !== id && l.indexOf(x) === i).map(x => [a.cuales.includes(x) ? 0 : 1, x] as const)).sort((x, y) => x[0] - y[0]).slice(0, 2).map(x => FICHAS[x[1]].que);
      return { opciones: mezclar([f.que, ...otras]), buena: f.que, aviso: '¿Qué te pide?', pista: `Se llama ${f.nombre.toLowerCase()}. Prueba otra vez`, explica: `${f.nombre}: ${f.que.toLowerCase()}`, dibuja: (c, w, alto) => dibujarFicha(c, w, alto, id), suena: () => suena(id) };
    }, 'Los signos dicen cómo tocar; las notas, solo cuál.');
  };
  if (!a.presenta) return quiz();
  const lienzo = lienzoDe('Un signo de la partitura');
  let k = 0;
  const pinta = siempre(m, lienzo, (c, w, alto) => dibujarFicha(c, w, alto, a.cuales[k]));
  const sigue = h('button', { class: 'principal', onclick: () => { if (++k < a.cuales.length) muestra(); else quiz(); } }, 'Sigue');
  const muestra = () => { const f = FICHAS[a.cuales[k]]; m.aviso(`${f.nombre}. ${f.que}`); sigue.textContent = k === a.cuales.length - 1 ? 'A reconocerlos' : 'Sigue'; pinta(); suena(a.cuales[k]); };
  m.poner(lienzo, h('div', { class: 'acciones' }, h('button', { onclick: () => suena(a.cuales[k]) }, 'Oír otra vez'), sigue));
  muestra();
}

// ---------- Mapa ----------

export const COLOR_ESTADO: Record<Estado, string> = { nueva: '#d3c8e0', cuesta: '#d8431f', aprende: '#e0a000', firme: BIEN };
/** Las dos claves completas; cada nota, con el color de cómo va. */
export function dibujarMapa(lienzo: HTMLCanvasElement) {
  const c = ajustarLienzo(lienzo), [w, alto] = [lienzo.clientWidth, lienzo.clientHeight];
  c.clearRect(0, 0, w, alto);
  const filas = [{ clave: 0 as const, tonos: BLANCAS.filter(t => t >= 60 && t <= 81) }, { clave: 1 as const, tonos: BLANCAS.filter(t => t >= 40 && t < 60) }];
  const e = Math.min(alto / 21, w / 34, 13);
  filas.forEach(({ clave, tonos }, f) => {
    const linea = alto * (f ? 0.79 : 0.33);
    c.fillStyle = LINEA;
    for (let l = 0; l < 5; l++) c.fillRect(0, linea - l * e, w, 1.2);
    c.fillStyle = TINTA; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `${4 * e}px ${SIGNOS}`;
    c.fillText(CLAVE[clave], 0.6 * e, linea - (clave ? 3 : 1) * e);
    tonos.forEach((t, i) => {
      const x = 5.5 * e + ((w - 6.5 * e) * (i + 0.5)) / tonos.length, y = linea - ((pasoDe(t) - BASE[clave]) * e) / 2;
      c.fillStyle = LINEA;
      for (let l = linea + e; l <= y + 1; l += e) c.fillRect(x - e, l, 2 * e, 1.2);
      for (let l = linea - 5 * e; l >= y - 1; l -= e) c.fillRect(x - e, l, 2 * e, 1.2);
      circuloDe(c, x, y, 0.62 * e, COLOR_ESTADO[estadoNota(t)]);
      c.fillStyle = estadoNota(t) === 'nueva' ? '#8d7da3' : TINTA; c.textAlign = 'center'; c.font = `650 ${Math.max(9, 0.95 * e)}px ${LETRA}`;
      c.fillText(nombre(t), x, linea + 3.2 * e);
    });
  });
}

// ---------- A la medida ----------

export type Sala = 'distancia' | 'acorde' | 'escribir' | 'signos';
const POR_NIVEL = [['piano', 'forte', 'calderon', 'staccato', 'ligadura'], ['union', 'acento', 'repeticion'], ['becuadro', 'sostenido-1', 'bemol-1'], ['crescendo', 'diminuendo', 'mezzo', 'compas-34', 'compas-44'], ['compas-68', 'pedal', 'pedal-fuera', 'sostenido-2', 'bemol-2']];
export function aMedida(que: Sala): Actividad {
  const n = nivelLectura();
  if (que === 'distancia') return { tipo: 'distancia', saltos: n <= 2 ? [0, 1, 2] : n <= 4 ? [1, 2, 3, 4] : [1, 2, 3, 4, 5, 7], graves: n >= 3, cuantas: 10 };
  if (que === 'acorde') return { tipo: 'acorde', raices: n <= 3 ? [0, 3, 4] : [0, 1, 2, 3, 4, 5], vueltas: n <= 5 ? [0] : [0, 1, 2], cuantas: 8 };
  if (que === 'escribir') return { tipo: 'escribir', notas: n <= 2 ? [60, 62, 64, 65, 67] : n <= 4 ? [48, 50, 52, 53, 55, 60, 62, 64, 65, 67, 69, 71] : BLANCAS.filter(t => t >= 43 && t <= 79), cuantas: 8 };
  return { tipo: 'signos', cuales: mezclar(POR_NIVEL.slice(0, Math.ceil((n + 1) / 2)).flat()).slice(0, 8), cuantas: 8 };
}

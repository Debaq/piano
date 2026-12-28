import type { Motor } from './wasm/motor.js';
import { BIEN, COLOR, LETRA, MAL, TINTA, esNegra, nombre } from './teclado';

export const SIGNOS = 'SignosPiano';
// Códigos SMuFL
export const CLAVE = ['\uE050', '\uE062'];
const [REDONDA, BLANCA, NEGRA, SOSTENIDO, BEMOL] = ['\uE0A2', '\uE0A3', '\uE0A4', '\uE262', '\uE260'];
const CORCHETE = { arriba: ['\uE240', '\uE242'], abajo: ['\uE241', '\uE243'] };
const SILENCIO: Record<string, string> = { 0: '\uE4E3', 2: '\uE4E4', 1: '\uE4E5', 0.5: '\uE4E6', 0.25: '\uE4E7' };
const FIGURAS = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
const SOL = 0, FA = 1;
export const BASE = [30, 18]; // Paso diatónico de la línea inferior: Mi4 y Sol2
const GRADO_SOST = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const GRADO_BEM = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];

/** Signos para dibujar fuera de la partitura. */
export const SIGNO = { redonda: REDONDA, blanca: BLANCA, negra: NEGRA, sostenido: SOSTENIDO, corchete: CORCHETE.arriba[0], silencio: '\uE4E5' };
export const pasoDe = (tono: number, bemoles = false) => Math.floor(tono / 12) * 7 - 7 + (bemoles ? GRADO_BEM : GRADO_SOST)[tono % 12];

interface Nota { i: number; tono: number; paso: number; dedo: number; mano: number }
interface Grupo { inicio: number; fin: number; figura: number; penta: number; notas: Nota[]; arriba: boolean; barra?: Barra; staccato?: boolean; acento?: boolean; /** Lo más lejos que llega su ligadura, en este cuadro. */ arco?: { abajo: boolean; y: number } }
interface Silencio { inicio: number; negras: number; penta: number; mano: number }
interface Signo { clase: number; inicio: number; fin: number; mano: number }
/** Los mismos números que `motor/src/signos.rs`. */
const LIGADURA = 0, CRESCENDO = 1, DIMINUENDO = 2, PEDAL = 3, STACCATO = 5, ACENTO = 6, MATIZ = 10;
const P = '\uE520', F = '\uE522';
const MATICES = [P + P, P, '\uE52D', F, F + F, '\uE52C'];
interface Arco { grupos: Grupo[]; abajo: boolean; mano: number }
interface Barra { grupos: Grupo[]; arriba: boolean }

/** Partitura que avanza hacia una línea fija. */
export class Partitura {
  private grupos: Grupo[] = [];
  private silencios: Silencio[] = [];
  private signos: Signo[] = [];
  private arcos: Arco[] = [];
  private compases = new Float64Array() as Float64Array;
  private pentas: number[] = [];
  private pxNegra = 100;
  private segNegra = 1;
  private bemoles = false;
  private cabezas: { i: number; x: number; y: number }[] = [];
  pxPorSegundo = 100;

  /** Bajo la cabeza de una nota, si está a la vista. */
  lugarDe(i: number) {
    const c = this.cabezas.find(c => c.i === i);
    return c && { x: c.x, y: c.y + 34 };
  }
  /** Nota dibujada más cercana a un punto. */
  notaEn(x: number, y: number) {
    let [mejor, cerca] = [-1, 26];
    for (const c of this.cabezas) {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < cerca) [mejor, cerca] = [c.i, d];
    }
    return mejor;
  }

  cargar(m: Motor) {
    const [datos, dedos, negras, pulsos] = [m.notas(), m.dedos(), m.negras(), m.pulsos()];
    this.bemoles = m.bemoles();
    this.compases = m.compases();
    const grupos: Grupo[] = [];
    const razones: number[] = [];
    for (let i = 0; i * 4 < datos.length; i++) {
      const [tono, inicio, dur, mano] = datos.subarray(i * 4, i * 4 + 4);
      // Cada mano en su pentagrama, salvo que se vaya muy lejos.
      const penta = mano === 1 ? (tono < 53 ? FA : SOL) : tono > 67 ? SOL : FA;
      const paso = pasoDe(tono, this.bemoles);
      const n = negras[i];
      if (n > 0) razones.push(dur / n);
      const figura = FIGURAS.reduce((a, b) => (Math.abs(Math.log(b / n)) < Math.abs(Math.log(a / n)) ? b : a));
      let g: Grupo | undefined;
      for (let j = grupos.length - 1; j >= 0 && inicio - grupos[j].inicio < 0.02; j--) {
        if (grupos[j].penta === penta && grupos[j].figura === figura && grupos[j].notas[0].mano === mano) { g = grupos[j]; break; }
      }
      if (!g) grupos.push((g = { inicio, fin: inicio + dur, figura, penta, notas: [], arriba: true }));
      g.notas.push({ i, tono, paso, dedo: dedos[i], mano });
    }
    for (const g of grupos) {
      g.notas.sort((a, b) => a.paso - b.paso);
      g.arriba = (g.notas[0].paso + g.notas.at(-1)!.paso) / 2 < BASE[g.penta] + 4;
    }
    // Corcheas y semicorcheas seguidas dentro del mismo pulso comparten barra.
    const pulsoDe = (t: number) => { let a = 0, b = pulsos.length; while (a < b) { const k = (a + b) >> 1; if (pulsos[k] <= t + 0.01) a = k + 1; else b = k; } return a; };
    for (const penta of [SOL, FA]) for (const mano of [1, 2]) {
      let previo: Grupo | undefined;
      for (const g of grupos) {
        if (g.penta !== penta || g.notas[0].mano !== mano) continue;
        if (g.figura < 1 && previo && previo.figura < 1 && Math.abs(previo.fin - g.inicio) < 0.06 && pulsoDe(previo.inicio) === pulsoDe(g.inicio)) {
          previo.barra ??= { grupos: [previo], arriba: true };
          previo.barra.grupos.push(g);
          g.barra = previo.barra;
        }
        previo = g;
      }
    }
    for (const g of grupos) if (g.barra?.grupos[0] === g) {
      const pasos = g.barra.grupos.flatMap(x => x.notas.map(n => n.paso));
      g.barra.arriba = pasos.reduce((a, b) => a + b) / pasos.length < BASE[g.penta] + 4;
      for (const x of g.barra.grupos) x.arriba = g.barra.arriba;
    }
    this.grupos = grupos;
    this.signos = [];
    this.arcos = [];
    const planos = m.signos();
    for (let i = 0; i < planos.length; i += 4) {
      const [clase, inicio, fin, mano] = planos.subarray(i, i + 4);
      const suyos = grupos.filter(g => g.notas[0].mano === mano && g.inicio > inicio - 0.01 && g.inicio < fin + 0.01);
      if (clase === STACCATO) for (const g of suyos) g.staccato = true;
      else if (clase === ACENTO) for (const g of suyos) g.acento = true;
      else if (clase === LIGADURA) {
        // Por el lado de las cabezas; si las plicas van mezcladas, por arriba.
        const abajo = suyos.every(g => g.arriba);
        if (suyos.length > 1) {
          this.arcos.push({ grupos: suyos, abajo, mano });
          for (const g of suyos) g.arco = { abajo, y: 0 };
        }
      } else this.signos.push({ clase, inicio, fin, mano });
    }
    this.pentas = [...new Set(grupos.map(g => g.penta))].sort();
    // Cada mano calla en su pentagrama; si ninguna nota suya lo usa, no se dibuja.
    this.silencios = [];
    const datosSilencio = m.silencios();
    for (let i = 0; i < datosSilencio.length; i += 3) {
      const [inicio, negras, mano] = datosSilencio.subarray(i, i + 3);
      const propios = grupos.filter(g => g.notas[0].mano === mano);
      const previo = propios.findLast(g => g.inicio < inicio + 0.01) ?? propios[0];
      const penta = previo.penta;
      // Si la otra mano está tocando ahí mismo, el silencio solo estorba.
      const fin = inicio + (negras || 4) * 0.2;
      if (!grupos.some(g => g.penta === penta && g.notas[0].mano !== mano && g.inicio < fin && g.fin > inicio + 0.01)) this.silencios.push({ inicio, negras, penta, mano });
    }
    this.segNegra = razones.sort((a, b) => a - b)[razones.length >> 1] || 0.6;
    // Las notas más juntas de la canción definen el espaciado.
    const saltos: number[] = [];
    for (let i = 1; i < grupos.length; i++) {
      const d = (grupos[i].inicio - grupos[i - 1].inicio) / this.segNegra;
      if (d > 0.1) saltos.push(d);
    }
    saltos.sort((a, b) => a - b);
    this.pxNegra = Math.min(150, Math.max(80, 42 / (saltos[Math.floor(saltos.length * 0.1)] ?? 1)));
  }

  dibujar(c: CanvasRenderingContext2D, ancho: number, alto: number, pos: number, estados: Uint8Array,
    esperadas: Set<number>, mias: (mano: number, tono: number) => boolean, nombres: boolean, dedos: boolean, tapar?: number, conPedal = true) {
    const doble = this.pentas.length > 1;
    const e = Math.min(alto / (alto < 300 ? (doble ? 22 : 13) : doble ? 25 : 15), 16); // espacio entre líneas
    const alturaTotal = doble ? 15 * e : 4 * e;
    const y0 = (alto - alturaTotal) / 2;
    // y de la línea inferior de cada pentagrama
    const linea = (p: number) => y0 + 4 * e + (doble && p === FA ? 11 * e : 0);
    const cabeza = Math.max(Math.min(150, 11 * e), ancho * 0.22);
    const pxSeg = (this.pxPorSegundo = this.pxNegra / this.segNegra);
    this.cabezas = [];
    const x = (t: number) => cabeza + (t - pos) * pxSeg;
    const y = (n: Nota, p: number) => linea(p) - ((n.paso - BASE[p]) * e) / 2;
    const signo = (s: string, px: number, py: number) => { c.font = `${4 * e}px ${SIGNOS}`; c.fillText(s, px, py); };

    c.fillStyle = '#fff';
    c.fillRect(0, 0, ancho, alto);
    c.textBaseline = 'alphabetic';

    // Línea del ahora
    c.fillStyle = '#ffe9b8';
    c.beginPath();
    c.roundRect(cabeza - e * 1.3, y0 - 3.4 * e, e * 2.6, alturaTotal + 6.8 * e, e);
    c.fill();

    c.fillStyle = '#8d7da3';
    for (const p of this.pentas) for (let l = 0; l < 5; l++) c.fillRect(0, Math.round(linea(p) - l * e), ancho, 1.2);
    for (let k = 0; k < this.compases.length; k++) {
      const xc = x(this.compases[k]) - 1.6 * e;
      if (xc < 0 || xc > ancho) continue;
      c.fillStyle = '#8d7da3';
      c.fillRect(xc, y0, 1.5, alturaTotal);
      c.font = `600 12px ${LETRA}`;
      c.textAlign = 'left';
      if (k < this.compases.length - 1) c.fillText(String(k + 1), xc + 4, y0 - 4.2 * e);
    }

    c.textAlign = 'center';
    for (const s of this.silencios) {
      let t = s.inicio;
      if (!s.negras) {
        // El silencio de compás entero va al centro.
        const k = this.compases.findIndex(x => x > s.inicio + 0.01);
        t = (s.inicio + this.compases[k]) / 2 - 0.8 * e / pxSeg;
      }
      const sx = x(t);
      if (sx < -60 || sx > ancho + 60) continue;
      c.fillStyle = mias(s.mano, 60) ? '#6d5c82' : '#c3b8d1';
      signo(SILENCIO[String(s.negras)], sx, linea(s.penta) - (s.negras ? 2 : 3) * e);
    }
    /** Dónde termina la plica. */
    const puntaDe = (g: Grupo) => {
      const ys = (g.barra?.grupos ?? [g]).flatMap(q => q.notas.map(n => y(n, q.penta)));
      const largo = g.barra ? 3.2 * e : 3.5 * e;
      return g.arriba ? Math.min(...ys) - largo : Math.max(...ys) + largo;
    };
    this.expresion(c, { e, x, y, linea, alto, ancho, puntaDe, mias, conPedal });
    const conHalo = new Set<number>();
    for (const g of this.grupos) {
      const gx = x(g.inicio);
      if (gx > ancho + 200) break;
      if (gx < -200) continue;
      const base = linea(g.penta);
      const ys = g.notas.map(n => y(n, g.penta));
      const [baja, alta] = [ys[0], ys.at(-1)!];
      const colorDe = (n: Nota) => {
        const s = estados[n.i];
        return s === 1 ? BIEN : s === 2 ? MAL : mias(n.mano, n.tono) ? COLOR[n.mano] : '#ab9fbd';
      };
      const color = colorDe(g.notas[0]);

      // Líneas adicionales
      c.fillStyle = '#8d7da3';
      for (let l = base + e; l <= baja + 1; l += e) c.fillRect(gx - e, Math.round(l), 2 * e, 1.2);
      for (let l = base - 5 * e; l >= alta - 1; l -= e) c.fillRect(gx - e, Math.round(l), 2 * e, 1.2);

      let tope = alta - e;
      let fondo = baja + e;
      if (g.figura < 4) {
        const xs = g.arriba ? gx + 0.55 * e : gx - 0.55 * e;
        const punta = puntaDe(g);
        c.fillStyle = color;
        c.fillRect(xs - 0.8, Math.min(punta, g.arriba ? baja : alta), 1.6, Math.abs(punta - (g.arriba ? baja : alta)));
        if (g.barra) {
          const k = g.barra.grupos.indexOf(g);
          const sig = g.barra.grupos[k + 1];
          const desfase = g.arriba ? 0 : -0.5 * e;
          const paso2 = g.arriba ? 0.8 * e : -0.8 * e;
          const semi = (q: Grupo) => q.figura < 0.5;
          if (sig) {
            const w = (sig.inicio - g.inicio) * pxSeg;
            c.fillRect(xs - 0.8, punta + desfase, w + 1.6, 0.5 * e);
            if (semi(g) && semi(sig)) c.fillRect(xs - 0.8, punta + desfase + paso2, w + 1.6, 0.5 * e);
          }
          const ant = g.barra.grupos[k - 1];
          if (semi(g) && !(sig && semi(sig)) && !(ant && semi(ant))) {
            c.fillRect(ant ? xs - e : xs, punta + desfase + paso2, e, 0.5 * e);
          }
        } else if (g.figura < 1) {
          c.textAlign = 'left';
          signo(CORCHETE[g.arriba ? 'arriba' : 'abajo'][g.figura < 0.5 ? 1 : 0], xs - 0.8, punta);
          c.textAlign = 'center';
        }
        if (g.arriba) tope = punta; else fondo = punta;
      }

      const puntillo = [3, 1.5, 0.75].includes(g.figura);
      g.notas.forEach((n, k) => {
        const espera = estados[n.i] === 0 && esperadas.has(n.tono) && Math.abs(g.inicio - pos) < 1.2 && !conHalo.has(n.tono);
        if (espera) {
          conHalo.add(n.tono);
          c.fillStyle = `${COLOR[n.mano]}2e`;
          c.beginPath();
          c.arc(gx, ys[k], 1.5 * e, 0, 7);
          c.fill();
        }
        c.fillStyle = colorDe(n);
        // Segunda dentro de un acorde: la cabeza va al otro lado de la plica
        const corrida = k > 0 && n.paso - g.notas[k - 1].paso === 1 ? 1.1 * e : 0;
        this.cabezas.push({ i: n.i, x: gx + corrida, y: ys[k] });
        signo(g.figura >= 4 ? REDONDA : g.figura >= 2 ? BLANCA : NEGRA, gx + corrida, ys[k]);
        if (esNegra(n.tono)) signo(this.bemoles ? BEMOL : SOSTENIDO, gx - 1.35 * e, ys[k]);
        if (puntillo) {
          c.beginPath();
          c.arc(gx + corrida + 1.1 * e, ys[k] - (n.paso % 2 === BASE[g.penta] % 2 ? e / 2 : 0), 0.22 * e, 0, 7);
          c.fill();
        }
      });

      let sobre = Math.min(tope, base - 4 * e) - 0.9 * e;
      c.fillStyle = color;
      if (g.staccato) {
        const lado = g.arriba ? 1 : -1, cerca = g.arriba ? baja : alta;
        // Sobre una línea no se vería: baja o sube medio espacio más.
        const enLinea = Math.abs(((base - cerca) / e) % 1) < 0.1;
        c.beginPath();
        c.arc(gx, cerca + lado * (enLinea ? 1.5 : 1.05) * e, 0.24 * e, 0, 7);
        c.fill();
        if (!g.arriba) sobre = Math.min(sobre, alta - 2.1 * e);
      }
      if (g.arco && !g.arco.abajo) sobre = Math.min(sobre, g.arco.y - 0.5 * e);
      if (g.acento) { signo('\uE4A0', gx, sobre + 0.1 * e); sobre -= 1.2 * e; }
      if (dedos) {
        const arriba = sobre;
        const conDedo = g.notas.filter(n => n.dedo && mias(n.mano, n.tono));
        c.font = `800 ${1.35 * e}px ${LETRA}`;
        // Con borde blanco: que ni un regulador ni una plica los tape.
        c.strokeStyle = '#fff';
        c.lineWidth = 0.35 * e;
        c.lineJoin = 'round';
        conDedo.forEach((n, k) => {
          if (this.signos.length) c.strokeText(String(n.dedo), gx, arriba - k * 1.3 * e);
          c.fillStyle = colorDe(n);
          c.fillText(String(n.dedo), gx, arriba - k * 1.3 * e);
        });
      }
      if (nombres) {
        c.font = `650 ${Math.max(11, 1.05 * e)}px ${LETRA}`;
        const abajo = Math.max(Math.max(fondo, base) + 1.7 * e, g.arco?.abajo ? g.arco.y + 1.3 * e : 0);
        [...g.notas].reverse().forEach((n, k) => { c.fillStyle = colorDe(n); c.fillText(nombre(n.tono, this.bemoles), gx, abajo + k * 1.15 * e); });
      }
    }

    // Una hoja que tapa lo que se está tocando: el ojo tiene que ir adelante de la mano.
    if (tapar !== undefined) {
      const hasta = cabeza + tapar * this.pxNegra + 1.5 * e;
      c.fillStyle = '#2a1a3e1f';
      c.fillRect(hasta, 0, 5, alto);
      c.fillStyle = '#e9e1f6';
      c.fillRect(0, 0, hasta, alto);
      c.fillStyle = '#c9b8e6';
      c.fillRect(hasta - 4, 0, 4, alto);
    }

    // Claves, siempre a la vista
    const orilla = 5 * e;
    const g = c.createLinearGradient(orilla, 0, orilla + 3 * e, 0);
    g.addColorStop(0, tapar === undefined ? '#ffffff' : '#e9e1f6');
    g.addColorStop(1, tapar === undefined ? '#ffffff00' : '#e9e1f600');
    c.fillStyle = g;
    c.fillRect(0, 0, orilla + 3 * e, alto);
    for (const p of this.pentas) {
      c.fillStyle = '#8d7da3';
      for (let l = 0; l < 5; l++) c.fillRect(0, Math.round(linea(p) - l * e), orilla + 3 * e, 1.2);
      c.fillStyle = TINTA;
      c.textAlign = 'left';
      signo(CLAVE[p], 1.4 * e, linea(p) - (p === SOL ? e : 3 * e));
    }
    if (doble) c.fillRect(0, y0, 3, alturaTotal);
  }

  /** Ligaduras, matices, reguladores y pedal. Staccato y acento van con su nota. */
  private expresion(c: CanvasRenderingContext2D, o: {
    e: number; alto: number; ancho: number; conPedal: boolean; x(t: number): number; y(n: Nota, p: number): number;
    linea(p: number): number; puntaDe(g: Grupo): number; mias(mano: number, tono: number): boolean;
  }) {
    const { e, x, linea } = o;
    const fuera = (a: number, b: number) => b < -60 || a > o.ancho + 60;
    const signo = (s: string, px: number, py: number, tam = 4) => { c.font = `${tam * e}px ${SIGNOS}`; c.fillText(s, px, py); };
    const tinta = (mano: number) => (o.mias(mano, 60) ? '#4a3862' : '#ab9fbd');
    for (const a of this.arcos) {
      const lado = a.abajo ? 1 : -1;
      const borde = (g: Grupo) => (a.abajo ? o.y(g.notas[0], g.penta) + 0.9 * e : g.arriba && g.figura < 4 ? o.puntaDe(g) - 0.4 * e : o.y(g.notas.at(-1)!, g.penta) - 0.9 * e);
      const [xa, xb] = [x(a.grupos[0].inicio), x(a.grupos.at(-1)!.inicio)];
      if (fuera(xa, xb)) continue;
      const ys = a.grupos.map(g => borde(g) + (g.staccato ? lado * 0.7 * e : 0));
      const [ya, yb] = [ys[0], ys.at(-1)!];
      // La curva pasa por fuera de todas las notas que abraza.
      const medio = (a.abajo ? Math.max(...ys) : Math.min(...ys)) + lado * 0.9 * e;
      for (const g of a.grupos) g.arco!.y = medio;
      const control = (medio - (ya + yb) / 8) / 0.75;
      const [p1, p2] = [xa + (xb - xa) * 0.22, xb - (xb - xa) * 0.22];
      c.fillStyle = tinta(a.mano);
      c.beginPath();
      c.moveTo(xa, ya);
      c.bezierCurveTo(p1, control, p2, control, xb, yb);
      c.bezierCurveTo(p2, control - lado * 0.32 * e, p1, control - lado * 0.32 * e, xa, ya);
      c.fill();
    }
    // Entre los dos pentagramas, o debajo del único que hay.
    const yMatiz = linea(this.pentas[0]) + (this.pentas.length > 1 ? 4.6 : 4.3) * e;
    const yPedal = Math.min(linea(this.pentas.at(-1)!) + 4.4 * e, o.alto - 0.6 * e);
    for (const s of this.signos) {
      const [xa, xb] = [x(s.inicio), x(s.fin)];
      if (fuera(xa, xb)) continue;
      c.fillStyle = c.strokeStyle = tinta(s.mano);
      if (s.clase >= MATIZ) {
        // A la izquierda de su nota: justo debajo van los dedos de la otra mano.
        c.textAlign = 'right';
        signo(MATICES[s.clase - MATIZ], xa - 1.1 * e, yMatiz, 4.4);
        c.textAlign = 'center';
      }
      else if (s.clase === PEDAL) {
        if (!o.conPedal) continue;
        signo('\uE650', xa, yPedal, 3.2);
        // Se suelta justo antes del que sigue.
        signo('\uE655', xb - 2.6 * e, yPedal, 3.2);
      } else if (s.clase === CRESCENDO || s.clase === DIMINUENDO) {
        const [ini, fin] = [xa - 0.6 * e, xb - 3.4 * e];
        const [chico, grande] = s.clase === CRESCENDO ? [ini, fin] : [fin, ini];
        c.lineWidth = 0.18 * e;
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(grande, yMatiz - 1.1 * e);
        c.lineTo(chico, yMatiz - 0.4 * e);
        c.lineTo(grande, yMatiz + 0.3 * e);
        c.stroke();
      }
    }
  }

  /** Dónde estallan las chispas de un acierto. */
  foco(ancho: number, alto: number) {
    return { x: Math.max(110, ancho * 0.22), y: alto / 2 };
  }
}

import type { Motor } from './wasm/motor.js';

const NOMBRES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
// Por mano: [luz, color, sombra]
const PALETA = [['', '', ''], ['#ffd9a3', '#ffb26b', '#f0825a'], ['#c4f5e4', '#7fdcc4', '#3fb0a8']];
const LETRA = `'Bricolage Grotesque Variable', system-ui, sans-serif`;
const calma = matchMedia('(prefers-reduced-motion: reduce)');

/** Portada: los primeros segundos de la canción, dibujados como rollo de pianola. */
export function dibujarPortada(lienzo: HTMLCanvasElement, notas: Float64Array, tono: number) {
  const [w, h] = [420, 224];
  lienzo.width = w;
  lienzo.height = h;
  const c = lienzo.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, `hsl(${tono} 52% 46%)`);
  g.addColorStop(1, `hsl(${tono + 45} 48% 24%)`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const inicio = notas[1];
  const fin = inicio + 12;
  const vistas = [];
  for (let i = 0; i < notas.length && notas[i + 1] < fin; i += 4) vistas.push(notas.subarray(i, i + 4));
  const lo = Math.min(...vistas.map(n => n[0]));
  const alto = Math.min(16, (h - 60) / (Math.max(...vistas.map(n => n[0])) - lo + 1));
  const arriba = h / 2 + (alto * (Math.max(...vistas.map(n => n[0])) - lo)) / 2;
  for (const [t, ini, dur, mano] of vistas) {
    c.fillStyle = mano === 1 ? '#fff6e8' : `hsl(${tono + 20} 85% 80% / .65)`;
    c.beginPath();
    c.roundRect(16 + ((ini - inicio) / 12) * w, arriba - (t - lo) * alto - alto / 2, Math.max((dur / 12) * w - 3, 5), Math.max(alto - 1.5, 4), 4);
    c.fill();
  }
}

interface Chispa { x: number; y: number; vx: number; vy: number; vida: number; color: string }
const SEGUNDOS_VISIBLES = 4;
const esNegra = (t: number) => [1, 3, 6, 8, 10].includes(t % 12);

interface Tecla { x: number; ancho: number; negra: boolean }

export class Vista {
  presionadas = new Set<number>();
  private ctx: CanvasRenderingContext2D;
  private teclas = new Map<number, Tecla>();
  private destellos = new Map<number, { hasta: number; bien: boolean }>();
  private chispas: Chispa[] = [];
  private manoDe = new Map<number, number>();
  private fondo!: CanvasGradient;
  private notas: Float64Array = new Float64Array();
  private compases: Float64Array = new Float64Array();
  private min = 48;
  private max = 83;
  private ancho = 0;
  private alto = 0;
  private altoTeclado = 0;

  constructor(private lienzo: HTMLCanvasElement) {
    this.ctx = lienzo.getContext('2d')!;
    new ResizeObserver(() => this.medir()).observe(lienzo);
  }

  cargar(m: Motor) {
    this.notas = m.notas();
    this.compases = m.compases();
    let [lo, hi] = [127, 0];
    for (let i = 0; i < this.notas.length; i += 4) {
      lo = Math.min(lo, this.notas[i]);
      hi = Math.max(hi, this.notas[i]);
    }
    // Octavas completas, tres como mínimo.
    lo = Math.floor(lo / 12) * 12;
    hi = Math.floor(hi / 12) * 12 + 11;
    while (hi - lo < 35) lo > 48 || hi >= 83 ? (lo -= 12) : (hi += 12);
    [this.min, this.max] = [Math.max(0, lo), Math.min(127, hi)];
    this.destellos.clear();
    this.medir();
  }

  destello(tono: number, bien: boolean) {
    this.destellos.set(tono, { hasta: performance.now() + 350, bien });
    const k = this.teclas.get(tono);
    if (!bien || !k || calma.matches) return;
    const color = PALETA[this.manoDe.get(tono) ?? 1][0];
    for (let i = 0; i < 16; i++) {
      this.chispas.push({
        x: k.x + k.ancho * Math.random(), y: this.alto - this.altoTeclado,
        vx: (Math.random() - 0.5) * 160, vy: -90 - Math.random() * 230, vida: 0.5 + Math.random() * 0.4, color,
      });
    }
  }

  avance(pos: number) {
    return Math.min(1, Math.max(0, pos / this.compases[this.compases.length - 1]));
  }

  teclaEn(clientX: number, clientY: number): number | undefined {
    const r = this.lienzo.getBoundingClientRect();
    const [x, y] = [clientX - r.left, clientY - r.top - (this.alto - this.altoTeclado)];
    if (y < 0) return;
    let blanca: number | undefined;
    for (const [t, k] of this.teclas) {
      if (x < k.x || x >= k.x + k.ancho) continue;
      if (!k.negra) blanca = t;
      else if (y < this.altoTeclado * 0.62) return t;
    }
    return blanca;
  }

  private medir() {
    const dpr = Math.min(devicePixelRatio, 2);
    this.ancho = this.lienzo.clientWidth;
    this.alto = this.lienzo.clientHeight;
    this.lienzo.width = this.ancho * dpr;
    this.lienzo.height = this.alto * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.fondo = this.ctx.createLinearGradient(0, 0, 0, this.alto);
    this.fondo.addColorStop(0, '#1b1322');
    this.fondo.addColorStop(1, '#4b2440');
    this.teclas.clear();
    let blancas = 0;
    for (let t = this.min; t <= this.max; t++) if (!esNegra(t)) blancas++;
    const w = this.ancho / blancas;
    this.altoTeclado = Math.min(this.alto * 0.36, w * 4.6, 230);
    let i = 0;
    for (let t = this.min; t <= this.max; t++) {
      if (esNegra(t)) this.teclas.set(t, { x: i * w - w * 0.3, ancho: w * 0.6, negra: true });
      else this.teclas.set(t, { x: i++ * w, ancho: w, negra: false });
    }
  }

  dibujar(m: Motor, guiar: boolean, dt: number) {
    const { ctx, ancho, alto } = this;
    const base = alto - this.altoTeclado;
    const pos = m.posicion();
    const estados = m.estados();
    const esperadas = new Set(guiar ? m.esperadas() : []);
    const escala = base / SEGUNDOS_VISIBLES;
    const y = (t: number) => base - (t - pos) * escala;

    ctx.fillStyle = this.fondo;
    ctx.fillRect(0, 0, ancho, alto);
    // Una línea tenue en cada Do y Fa, para ubicarse como en el teclado.
    ctx.fillStyle = '#fbf1e612';
    for (const [t, k] of this.teclas) if (t % 12 === 0 || t % 12 === 5) ctx.fillRect(Math.round(k.x), 0, 1, base);

    ctx.font = `550 13px ${LETRA}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    for (let c = 0; c < this.compases.length; c++) {
      const yc = Math.round(y(this.compases[c]));
      if (yc < -20 || yc > base) continue;
      ctx.fillStyle = '#fbf1e626';
      ctx.fillRect(0, yc, ancho, 1);
      if (c < this.compases.length - 1) {
        ctx.fillStyle = '#bfb0c6';
        ctx.fillText(String(c + 1), 8, yc - 6);
      }
    }

    // Notas que caen
    const encendidas = new Map<number, number>();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, ancho, base);
    ctx.clip();
    ctx.textAlign = 'center';
    for (let i = 0; i < estados.length; i++) {
      const [tono, ini, dur, mano] = this.notas.subarray(i * 4, i * 4 + 4);
      if (ini > pos + SEGUNDOS_VISIBLES) break;
      if (ini + dur < pos) continue;
      const k = this.teclas.get(tono);
      if (!k) continue;
      const estado = estados[i];
      const abajo = y(ini) - 1;
      const altura = Math.max(dur * escala - 3, 10);
      const [luz, color, sombra] = PALETA[mano];
      const [x, w] = [k.x + 2, k.ancho - 4];
      const sonando = (estado === 1 || estado === 3) && ini <= pos + 0.02;
      const lista = estado === 0 && esperadas.has(tono) && !encendidas.has(tono);
      if (sonando || lista) {
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(x - 6, abajo - altura - 6, w + 12, altura + 12, 14);
        ctx.fill();
      }
      ctx.globalAlpha = estado === 2 ? 0.22 : 1;
      const g = ctx.createLinearGradient(0, abajo - altura, 0, abajo);
      g.addColorStop(0, sombra);
      g.addColorStop(1, sonando ? luz : color);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, abajo - altura, w, altura, Math.min(9, w / 3));
      ctx.fill();
      if (altura > 20 && k.ancho > 20) {
        ctx.fillStyle = '#2a1420';
        ctx.font = `700 ${Math.min(k.ancho * 0.36, 18)}px ${LETRA}`;
        ctx.fillText(NOMBRES[tono % 12], k.x + k.ancho / 2, Math.min(abajo, base) - 8);
      }
      if (lista || (estado === 3 && ini <= pos)) encendidas.set(tono, mano);
      if (estado === 0) if (!this.manoDe.has(tono) || ini - pos < 0.5) this.manoDe.set(tono, mano);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Haz de luz sobre las teclas presionadas o que suenan
    const ahora = performance.now();
    for (const [t, d] of this.destellos) if (d.hasta < ahora) this.destellos.delete(t);
    const haz = (tono: number, color: string) => {
      const k = this.teclas.get(tono);
      if (!k) return;
      const g = ctx.createLinearGradient(0, base - 170, 0, base);
      g.addColorStop(0, `${color}00`);
      g.addColorStop(1, `${color}70`);
      ctx.fillStyle = g;
      ctx.fillRect(k.x, base - 170, k.ancho, 170);
    };
    for (const [t, d] of this.destellos) haz(t, d.bien ? PALETA[this.manoDe.get(t) ?? 1][0] : '#ff4d63');

    ctx.globalCompositeOperation = 'lighter';
    this.chispas = this.chispas.filter(c => (c.vida -= dt) > 0);
    for (const c of this.chispas) {
      c.vy += 420 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      ctx.globalAlpha = Math.min(1, c.vida * 2.5);
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 1 + c.vida * 3.2, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // Teclado
    ctx.fillStyle = '#120b18';
    ctx.fillRect(0, base, ancho, this.altoTeclado);
    const pintar = (tono: number, k: Tecla) => {
      const abajo = this.presionadas.has(tono) || encendidas.has(tono) && !guiar;
      const h = (k.negra ? this.altoTeclado * 0.62 : this.altoTeclado - 4) + (abajo ? 2 : 0);
      const d = this.destellos.get(tono);
      let [arriba, fin] = k.negra ? ['#17101d', '#43364d'] : ['#e6d8c9', '#fffaf1'];
      if (abajo) [arriba, fin] = k.negra ? ['#17101d', '#2a2031'] : ['#cdbdb0', '#e9dccd'];
      const mano = encendidas.get(tono);
      if (mano) [, fin, arriba] = PALETA[mano];
      if (d) [arriba, fin] = d.bien ? [PALETA[this.manoDe.get(tono) ?? 1][1], '#ffffff'] : ['#c2263f', '#ff6478'];
      const g = ctx.createLinearGradient(0, base, 0, base + h);
      g.addColorStop(0, arriba);
      g.addColorStop(k.negra ? 0.88 : 0.3, fin);
      if (k.negra) g.addColorStop(1, arriba);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(k.x + 1, base, k.ancho - 2, h, [0, 0, 7, 7]);
      ctx.fill();
      if (!k.negra && k.ancho > 20) {
        ctx.fillStyle = '#5c4a60';
        ctx.font = `600 ${Math.min(k.ancho * 0.34, 16)}px ${LETRA}`;
        ctx.fillText(NOMBRES[tono % 12], k.x + k.ancho / 2, alto - 18);
      }
    };
    ctx.textAlign = 'center';
    for (const [t, k] of this.teclas) if (!k.negra) pintar(t, k);
    for (const [t, k] of this.teclas) if (k.negra) pintar(t, k);
    // Fieltro rojo, como el que asoma tras las teclas de un piano
    ctx.fillStyle = '#a3213c';
    ctx.fillRect(0, base - 3, ancho, 6);
  }
}

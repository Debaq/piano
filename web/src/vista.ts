import type { Motor } from './wasm/motor.js';
import { ajustes } from './guardado';
import { Partitura } from './partitura';
import { BIEN, COLOR, LETRA, MAL, ajustarLienzo, dibujarTeclado, medirTeclas, nombre, type Marca, type Tecla } from './teclado';

const SEGUNDOS_VISIBLES = 4;
const calma = matchMedia('(prefers-reduced-motion: reduce)');

/** Portada: los primeros segundos de la canción, dibujados como rollo de pianola. */
export function dibujarPortada(lienzo: HTMLCanvasElement, notas: Float64Array, tono: number) {
  const [w, h] = [420, 240];
  lienzo.width = w;
  lienzo.height = h;
  const c = lienzo.getContext('2d')!;
  c.fillStyle = `hsl(${tono} 62% 46%)`;
  c.fillRect(0, 0, w, h);
  c.fillStyle = `hsl(${tono + 18} 68% 54%)`;
  c.beginPath();
  c.arc(w * 0.82, h * 0.2, h * 0.75, 0, 7);
  c.fill();
  const inicio = notas[1];
  const vistas = [];
  for (let i = 0; i < notas.length && notas[i + 1] < inicio + 9; i += 4) vistas.push(notas.subarray(i, i + 4));
  const lo = Math.min(...vistas.map(n => n[0]));
  const hi = Math.max(...vistas.map(n => n[0]));
  const alto = Math.min(20, (h - 60) / (hi - lo + 1));
  const arriba = h / 2 + (alto * (hi - lo)) / 2;
  for (const [t, ini, dur, mano] of vistas) {
    c.fillStyle = mano === 1 ? '#fff' : '#ffffff8c';
    c.beginPath();
    c.roundRect(18 + ((ini - inicio) / 9) * w, arriba - (t - lo) * alto - alto / 2, Math.max((dur / 9) * w - 4, 7), Math.max(alto - 2, 6), 5);
    c.fill();
  }
}

interface Chispa { x: number; y: number; vx: number; vy: number; vida: number; color: string }

export interface Aspecto { vista: 'partitura' | 'cascada'; nombres: boolean; nombresTeclas: boolean; dedos: boolean }

export class Vista {
  aspecto: Aspecto = { vista: 'partitura', nombres: true, nombresTeclas: true, dedos: true };
  presionadas = new Set<number>();
  private c!: CanvasRenderingContext2D;
  private teclas = new Map<number, Tecla>();
  private destellos = new Map<number, { hasta: number; bien: boolean }>();
  private chispas: Chispa[] = [];
  private partitura = new Partitura();
  private notas = new Float64Array() as Float64Array;
  private dedos = new Uint8Array() as Uint8Array;
  private compases = new Float64Array() as Float64Array;
  private bemoles = false;
  private min = 48;
  private max = 83;
  private ancho = 0;
  private alto = 0;
  private base = 0; // donde empieza el teclado

  constructor(private lienzo: HTMLCanvasElement) {
    new ResizeObserver(() => this.medir()).observe(lienzo);
  }

  cargar(m: Motor) {
    this.notas = m.notas();
    this.dedos = m.dedos();
    this.compases = m.compases();
    this.bemoles = m.bemoles();
    this.partitura.cargar(m);
    let [lo, hi] = [ajustes.grave, ajustes.agudo];
    if (!ajustes.pianoCompleto) {
      // Solo las octavas que usa la canción, dos como mínimo, sin salirse del piano.
      [lo, hi] = [127, 0];
      for (let i = 0; i < this.notas.length; i += 4) {
        lo = Math.min(lo, this.notas[i]);
        hi = Math.max(hi, this.notas[i]);
      }
      lo = Math.floor(lo / 12) * 12;
      hi = Math.floor(hi / 12) * 12 + 11;
      while (hi - lo < 23) if (lo >= 60) lo -= 12; else hi += 12;
      if (lo < ajustes.grave) lo = ajustes.grave;
      if (hi > ajustes.agudo) hi = ajustes.agudo;
      if (hi - lo < 23) [lo, hi] = [ajustes.grave, ajustes.agudo];
    }
    [this.min, this.max] = [lo, hi];
    this.destellos.clear();
    this.chispas = [];
    this.medir();
  }

  destello(tono: number, bien: boolean) {
    this.destellos.set(tono, { hasta: performance.now() + 350, bien });
    const k = this.teclas.get(tono);
    if (!bien || calma.matches) return;
    const f = this.aspecto.vista === 'partitura' ? this.partitura.foco(this.ancho, this.base) : k && { x: k.x + k.ancho / 2, y: this.base };
    if (!f) return;
    const colores = ['#ffb800', BIEN, '#ff8a5c', '#7d79ea'];
    for (let i = 0; i < 14; i++) {
      this.chispas.push({
        x: f.x, y: f.y, vx: (Math.random() - 0.5) * 320, vy: -60 - Math.random() * 280,
        vida: 0.4 + Math.random() * 0.4, color: colores[i % 4],
      });
    }
  }

  /** Al corregir manos: desplazamiento de la vista en segundos, o undefined si no se corrige. */
  corrigiendo?: number;
  mover(px: number) {
    if (this.corrigiendo !== undefined) this.corrigiendo -= px / this.partitura.pxPorSegundo;
  }
  notaEn(clientX: number, clientY: number) {
    const r = this.lienzo.getBoundingClientRect();
    return clientY - r.top < this.base ? this.partitura.notaEn(clientX - r.left, clientY - r.top) : -1;
  }

  teclaEn(clientX: number, clientY: number): number | undefined {
    const r = this.lienzo.getBoundingClientRect();
    const [x, y] = [clientX - r.left, clientY - r.top - this.base];
    if (y < 0) return;
    let blanca: number | undefined;
    for (const [t, k] of this.teclas) {
      if (x < k.x || x >= k.x + k.ancho) continue;
      if (!k.negra) blanca = t;
      else if (y < (this.alto - this.base) * 0.62) return t;
    }
    return blanca;
  }

  medir() {
    if (!this.lienzo.clientWidth) return;
    this.c = ajustarLienzo(this.lienzo);
    [this.ancho, this.alto] = [this.lienzo.clientWidth, this.lienzo.clientHeight];
    const { teclas, blanca } = medirTeclas(this.min, this.max, this.ancho);
    this.teclas = teclas;
    this.base = this.alto - Math.min(this.alto * (this.aspecto.vista === 'partitura' ? 0.32 : 0.36), Math.max(blanca * 4.6, 84), 220);
  }

  dibujar(m: Motor, o: { guiar: boolean; manos: number; modo: number; dt: number }) {
    if (!this.c || !this.ancho) return;
    const { c, ancho, alto, base } = this;
    const corrige = this.corrigiendo !== undefined;
    if (corrige) {
      const fin = this.compases[this.compases.length - 1];
      this.corrigiendo = Math.min(fin, Math.max(0, m.posicion() + this.corrigiendo!)) - m.posicion();
    }
    const pos = m.posicion() + (this.corrigiendo ?? 0);
    const estados = corrige ? new Uint8Array(m.estados().length) : m.estados();
    const esperadas = new Set(o.guiar && !corrige ? m.esperadas() : []);
    const mias = (mano: number, tono: number) =>
      o.modo === 2 || corrige || ((mano & o.manos) !== 0 && tono >= ajustes.grave && tono <= ajustes.agudo);

    // Teclas que hay que tocar o que suenan solas
    const marcas = new Map<number, Marca>();
    for (let i = 0; i < estados.length; i++) {
      const [tono, ini, dur, mano] = this.notas.subarray(i * 4, i * 4 + 4);
      if (ini > pos + SEGUNDOS_VISIBLES) break;
      const s = estados[i];
      if (s === 0 && esperadas.has(tono) && !marcas.has(tono) && mias(mano, tono)) {
        marcas.set(tono, { color: COLOR[mano], dedo: this.aspecto.dedos ? this.dedos[i] : 0 });
      } else if (s === 3 && ini <= pos && pos < ini + dur * 0.9) {
        marcas.set(tono, { color: mias(mano, tono) ? COLOR[mano] : '#ab9fbd', dedo: o.modo === 2 && this.aspecto.dedos ? this.dedos[i] : 0 });
      }
    }
    const ahora = performance.now();
    for (const [t, d] of this.destellos) {
      if (d.hasta < ahora) this.destellos.delete(t);
      else marcas.set(t, { color: d.bien ? BIEN : MAL });
    }

    if (this.aspecto.vista === 'partitura' || corrige) {
      c.save();
      c.beginPath();
      c.rect(0, 0, ancho, base);
      c.clip();
      this.partitura.dibujar(c, ancho, base, pos, estados, esperadas, mias, this.aspecto.nombres, this.aspecto.dedos);
      c.restore();
    } else this.cascada(pos, estados, esperadas, mias);

    this.chispas = this.chispas.filter(x => (x.vida -= o.dt) > 0);
    for (const x of this.chispas) {
      x.vy += 620 * o.dt;
      x.x += x.vx * o.dt;
      x.y += x.vy * o.dt;
      c.globalAlpha = Math.min(1, x.vida * 3);
      c.fillStyle = x.color;
      c.beginPath();
      c.arc(x.x, x.y, 2 + x.vida * 5, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    dibujarTeclado(c, this.teclas, base, alto - base, marcas, this.presionadas, this.aspecto.nombresTeclas);
    c.fillStyle = '#b3243f'; // fieltro
    c.fillRect(0, base - 2, ancho, 5);
  }

  private cascada(pos: number, estados: Uint8Array, esperadas: Set<number>, mias: (m: number, t: number) => boolean) {
    const { c, ancho, base } = this;
    const escala = base / SEGUNDOS_VISIBLES;
    const y = (t: number) => base - (t - pos) * escala;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, ancho, base);
    c.fillStyle = '#f5f1fb';
    for (const k of this.teclas.values()) if (k.negra) c.fillRect(k.x, 0, k.ancho, base);
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = `600 13px ${LETRA}`;
    for (let i = 0; i < this.compases.length; i++) {
      const yc = Math.round(y(this.compases[i]));
      if (yc < -20 || yc > base) continue;
      c.fillStyle = '#d9d0e6';
      c.fillRect(0, yc, ancho, 1.5);
      c.fillStyle = '#6d5c82';
      if (i < this.compases.length - 1) c.fillText(String(i + 1), 8, yc - 6);
    }
    c.textAlign = 'center';
    c.save();
    c.beginPath();
    c.rect(0, 0, ancho, base);
    c.clip();
    for (let i = 0; i < estados.length; i++) {
      const [tono, ini, dur, mano] = this.notas.subarray(i * 4, i * 4 + 4);
      if (ini > pos + SEGUNDOS_VISIBLES) break;
      const k = this.teclas.get(tono);
      if (ini + dur < pos || !k) continue;
      const s = estados[i];
      const abajo = y(ini) - 1;
      const altura = Math.max(dur * escala - 4, 12);
      const [x, w] = [k.x + 2, k.ancho - 4];
      if (s === 0 && esperadas.has(tono) && ini - pos < 1.2) {
        c.fillStyle = `${COLOR[mano]}33`;
        c.beginPath();
        c.roundRect(x - 6, abajo - altura - 6, w + 12, altura + 12, 14);
        c.fill();
      }
      c.fillStyle = s === 1 ? BIEN : s === 2 ? `${MAL}66` : mias(mano, tono) ? COLOR[mano] : '#c3b8d3';
      c.beginPath();
      c.roundRect(x, abajo - altura, w, altura, Math.min(10, w / 3));
      c.fill();
      if (k.ancho <= 18) continue;
      c.fillStyle = '#fff';
      const cy = Math.min(abajo, base) - 9;
      const dedo = this.aspecto.dedos && mias(mano, tono) ? this.dedos[i] : 0;
      if (this.aspecto.nombres && altura > 22) {
        c.font = `750 ${Math.min(k.ancho * 0.36, 18)}px ${LETRA}`;
        c.fillText(nombre(tono, this.bemoles), k.x + k.ancho / 2, cy);
      }
      if (dedo && altura > (this.aspecto.nombres ? 46 : 22)) {
        c.font = `800 ${Math.min(k.ancho * 0.44, 22)}px ${LETRA}`;
        c.fillText(String(dedo), k.x + k.ancho / 2, cy - (this.aspecto.nombres ? 21 : 0));
      }
    }
    c.restore();
  }
}

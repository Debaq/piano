import type { Motor } from './wasm/motor.js';
import { ajustes } from './guardado';
import { Efectos, fondoDe, pielDe, pintarFondo } from './apariencia';
import { Partitura } from './partitura';
import { BIEN, COLOR, LETRA, MAL, ajustarLienzo, dibujarTeclado, medirTeclas, nombre, type Marca, type Tecla } from './teclado';

const SEGUNDOS_VISIBLES = 4;
const calma = matchMedia('(prefers-reduced-motion: reduce)');

/** Portada: la canción entera como un disco. El giro es el tiempo y lo lejos del centro, la altura de la nota. */
/** El disco de la portada solo, para las listas. */
export function dibujarDisco(lienzo: HTMLCanvasElement, notas: Float64Array, tono: number) {
  dibujarPortada(lienzo, notas, tono, 144);
}

export function dibujarPortada(lienzo: HTMLCanvasElement, notas: Float64Array, tono: number, disco = 0) {
  const [w, h] = [480, 280];
  lienzo.width = disco || w;
  lienzo.height = disco || h;
  const c = lienzo.getContext('2d')!;
  if (disco) {
    c.scale(disco / 424, disco / 424);
    c.translate(212 - w * 0.66, 212 - h * 0.56);
  }
  const fondo = c.createLinearGradient(0, 0, w, h);
  fondo.addColorStop(0, `oklch(0.47 0.15 ${tono})`);
  fondo.addColorStop(1, `oklch(0.58 0.17 ${tono + 25})`);
  c.fillStyle = fondo;
  c.fillRect(-w, -h, w * 3, h * 3);
  const [x, y, centro, borde] = [w * 0.66, h * 0.56, 40, 200];
  c.fillStyle = `oklch(0.38 0.12 ${tono} / .55)`;
  c.beginPath();
  c.arc(x, y, borde + 12, 0, 7);
  c.fill();
  let [lo, hi, fin] = [127, 0, 0];
  const desde = notas[1];
  // Las piezas largas muestran su primer minuto: más notas ya no se distinguen.
  const n = notas.length;
  for (let i = 0; i < n && notas[i + 1] < desde + 60; i += 4) {
    lo = Math.min(lo, notas[i]);
    hi = Math.max(hi, notas[i]);
    fin = Math.max(fin, notas[i + 1] + notas[i + 2]);
  }
  const paso = (borde - centro - 14) / Math.max(hi - lo, 12);
  c.lineCap = 'round';
  c.lineWidth = Math.min(Math.max(paso * 1.5, 5), 11);
  for (let i = 0; i < n && notas[i + 1] < desde + 60; i += 4) {
    const r = centro + 14 + (notas[i] - lo) * paso;
    const a = ((notas[i + 1] - desde) / (fin - desde)) * Math.PI * 2 - Math.PI * 0.75;
    c.strokeStyle = notas[i + 3] === 1 ? '#fff' : `oklch(0.86 0.12 ${tono + 60})`;
    c.beginPath();
    c.arc(x, y, r, a, a + Math.max((notas[i + 2] / (fin - desde)) * Math.PI * 2 - (c.lineWidth + 3) / r, 0.01));
    c.stroke();
  }
  c.fillStyle = `oklch(0.86 0.12 ${tono + 60})`;
  c.beginPath();
  c.arc(x, y, centro - 8, 0, Math.PI * 2);
  c.moveTo(x + 7, y);
  c.arc(x, y, 7, 0, Math.PI * 2, true);
  c.fill();
}

export interface Aspecto { vista: 'partitura' | 'cascada'; nombres: boolean; nombresTeclas: boolean; dedos: boolean }

export class Vista {
  aspecto: Aspecto = { vista: 'partitura', nombres: true, nombresTeclas: true, dedos: true };
  presionadas = new Set<number>();
  private c!: CanvasRenderingContext2D;
  private teclas = new Map<number, Tecla>();
  private destellos = new Map<number, { hasta: number; bien: boolean }>();
  private efectos = new Efectos();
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
    this.efectos.limpiar();
    this.medir();
  }

  destello(tono: number, bien: boolean, racha = 0) {
    this.destellos.set(tono, { hasta: performance.now() + 350, bien });
    const k = this.teclas.get(tono);
    if (!bien || calma.matches) return;
    const f = this.aspecto.vista === 'partitura' ? this.partitura.foco(this.ancho, this.base) : k && { x: k.x + k.ancho / 2, y: this.base };
    if (f) this.efectos.lanzar(f.x, f.y, racha);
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

  dibujar(m: Motor, o: { guiar: boolean; manos: number; modo: number; dt: number; /** Leyendo: el teclado no sopla la respuesta. */ sinSoplar?: boolean; tapar?: number; /** Dice qué notas llegaron antes o después. */ desfases?: boolean; /** Marca dónde parte cada mano, desde ese momento. */ acomoda?: number }) {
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
    if (o.acomoda !== undefined && !corrige) {
      // Las primeras notas que le quedan a cada mano, aunque todavía no se vean venir.
      const parte = new Map<number, number>();
      for (let i = 0; i < estados.length; i++) {
        const [tono, ini, , mano] = this.notas.subarray(i * 4, i * 4 + 4);
        if (estados[i] !== 0 || ini < o.acomoda - 0.01 || !mias(mano, tono)) continue;
        if (!parte.has(mano)) parte.set(mano, ini);
        if (ini - parte.get(mano)! < 0.03) marcas.set(tono, { color: COLOR[mano], dedo: this.aspecto.dedos ? this.dedos[i] : 0 });
      }
    }
    for (let i = 0; i < estados.length; i++) {
      const [tono, ini, dur, mano] = this.notas.subarray(i * 4, i * 4 + 4);
      if (ini > pos + SEGUNDOS_VISIBLES) break;
      const s = estados[i];
      if (!o.sinSoplar && s === 0 && esperadas.has(tono) && !marcas.has(tono) && mias(mano, tono)) {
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
      this.partitura.dibujar(c, ancho, base, pos, estados, esperadas, mias, this.aspecto.nombres, this.aspecto.dedos, o.tapar, ajustes.pedal !== 'no');
      c.restore();
    } else this.cascada(pos, estados, esperadas, mias, marcas);

    if (o.desfases && !corrige) this.desfases(m.desfases(), pos, base, estados);
    this.efectos.dibujar(c, o.dt);
    dibujarTeclado(c, this.teclas, base, alto - base, marcas, this.presionadas, this.aspecto.nombresTeclas);
    c.fillStyle = pielDe().fieltro;
    c.fillRect(0, base - 2, ancho, 5);
  }

  /** «antes» o «tarde» donde se tocó cada nota corrida. En la partitura acompaña a la nota; en la cascada queda un momento sobre la tecla. */
  private desfases(d: Int8Array, pos: number, base: number, estados: Uint8Array) {
    const c = this.c, hechas = new Set<number>();
    c.font = `750 13px ${LETRA}`;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    for (let i = 0; i < d.length; i++) {
      const ini = this.notas[i * 4 + 1];
      if (ini > pos + 1) break;
      if (!d[i] || estados[i] !== 1 || ini < pos - (this.aspecto.vista === 'partitura' ? 6 : 0.9)) continue;
      const k = this.teclas.get(this.notas[i * 4]), lugar = this.aspecto.vista === 'partitura' ? this.partitura.lugarDe(i) : k && { x: k.x + k.ancho / 2, y: base - 22 };
      if (!lugar || hechas.has(Math.round(lugar.x))) continue;
      hechas.add(Math.round(lugar.x));
      const texto = d[i] < 0 ? 'antes' : 'tarde', w = c.measureText(texto).width + 12, y = Math.min(lugar.y, base - 8);
      c.fillStyle = '#ffffffe8';
      c.beginPath();
      c.roundRect(lugar.x - w / 2, y - 14, w, 19, 9);
      c.fill();
      c.fillStyle = d[i] < 0 ? '#4f49cf' : '#a8570a';
      c.fillText(texto, lugar.x, y);
    }
  }

  private cascada(pos: number, estados: Uint8Array, esperadas: Set<number>, mias: (m: number, t: number) => boolean, marcas: Map<number, Marca>) {
    const { c, ancho, base } = this;
    const escala = base / SEGUNDOS_VISIBLES;
    const y = (t: number) => base - (t - pos) * escala;
    const fondo = fondoDe();
    pintarFondo(c, ancho, base, fondo, calma.matches ? 0 : performance.now() / 1000);
    c.fillStyle = fondo.franja;
    for (const k of this.teclas.values()) if (k.negra) c.fillRect(k.x, 0, k.ancho, base);
    // Luz que sube desde las teclas encendidas
    for (const [t, x] of marcas) {
      const k = this.teclas.get(t);
      if (!k || x.color === '#ab9fbd') continue;
      const luz = c.createLinearGradient(0, base - 110, 0, base);
      luz.addColorStop(0, `${x.color}00`);
      luz.addColorStop(1, `${x.color}55`);
      c.fillStyle = luz;
      c.fillRect(k.x, base - 110, k.ancho, 110);
    }
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.font = `600 13px ${LETRA}`;
    for (let i = 0; i < this.compases.length; i++) {
      const yc = Math.round(y(this.compases[i]));
      if (yc < -20 || yc > base) continue;
      c.fillStyle = fondo.linea;
      c.fillRect(0, yc, ancho, 1.5);
      c.fillStyle = fondo.letra;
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
      const radio = Math.min(12, w / 3, altura / 2);
      c.roundRect(x, abajo - altura, w, altura, radio);
      c.fill();
      if (fondo.deco) { c.strokeStyle = '#ffffffb8'; c.lineWidth = 1.5; c.stroke(); }
      // Canto inferior, como los botones
      if (s !== 2 && altura > 16) {
        c.save();
        c.clip();
        c.fillStyle = '#2a1a3e33';
        c.fillRect(x, abajo - 5, w, 5);
        c.fillStyle = '#ffffff40';
        c.fillRect(x, abajo - altura, w, 3);
        c.restore();
      }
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

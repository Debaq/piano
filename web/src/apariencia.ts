// Lo que cambia de aspecto en la práctica: piel del teclado, efecto al acertar y fondo de la cascada.
// Los colores de las marcas (manos, bien, mal) no dependen de la piel: eso siempre se lee igual.
type Ctx = CanvasRenderingContext2D;

export interface Piel {
  blanca: string; blancaBaja: string; negra: string; negraBaja: string;
  /** Lo que se ve entre las teclas, los nombres y el fieltro. */
  hueco: string; letra: string; fieltro: string;
  /** Teclas blancas oscuras: las marcas llevan borde claro. */
  oscura?: boolean;
  /** Vetas, brillos y demás. Ya viene recortado a la tecla; `n` es su tono. */
  deco?(c: Ctx, x: number, y: number, w: number, h: number, negra: boolean, n: number): void;
}
/** Azar fijo: la misma tecla tiene siempre la misma veta. */
const fijo = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };
const linea = (c: Ctx, color: string, grosor: number, ...p: number[]) => {
  c.strokeStyle = color; c.lineWidth = grosor; c.beginPath(); c.moveTo(p[0], p[1]); c.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]); c.stroke();
};
const punto = (c: Ctx, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

const CLASICA: Piel = { blanca: '#fff', blancaBaja: '#ddd5ea', negra: '#2a1a3e', negraBaja: '#5b4a70', hueco: '#c9bedb', letra: '#6d5c82', fieltro: '#b3243f' };
export const PIELES: Record<string, Piel> = {
  'piel-madera': {
    blanca: '#f4dfba', blancaBaja: '#dcbd8b', negra: '#5a3316', negraBaja: '#7d4c26', hueco: '#8a5a2e', letra: '#69431f', fieltro: '#3f6b3a',
    deco(c, x, y, w, h, negra, n) { for (let i = 0; i < 4; i++) { const a = x + w * (0.12 + i * 0.25 + fijo(n + i) * 0.1), d = (fijo(n * 3 + i) - 0.5) * w * 0.35; linea(c, negra ? '#ffffff1c' : '#b9803f40', 1.3, a, y, a + d, y + h * 0.3, a - d, y + h * 0.65, a + d * 0.4, y + h); } },
  },
  'piel-marmol': {
    blanca: '#f7f7fa', blancaBaja: '#d9dce6', negra: '#39414f', negraBaja: '#5a6474', hueco: '#a9aebb', letra: '#525b6b', fieltro: '#39414f',
    deco(c, x, y, w, h, negra, n) { for (let i = 0; i < 2; i++) { const a = y + h * (0.1 + i * 0.4 + fijo(n + i) * 0.25); linea(c, negra ? '#ffffff30' : '#8b93a64d', 1 + fijo(n * 7 + i) * 1.6, x, a, x + w * 0.4, a + h * 0.12, x + w * 0.5, a - h * 0.04, x + w, a + h * (0.1 + fijo(n * 5 + i) * 0.15)); } },
  },
  'piel-caramelo': {
    blanca: '#fff0f7', blancaBaja: '#f9c9e0', negra: '#c93f86', negraBaja: '#e574ac', hueco: '#f0a3c8', letra: '#9a2a63', fieltro: '#3cb7a0',
    deco(c, x, y, w, h, negra) { c.strokeStyle = negra ? '#ffffff38' : '#ffabd03d'; c.lineWidth = negra ? 5 : 8; c.beginPath(); for (let i = -w; i < h; i += negra ? 16 : 26) { c.moveTo(x, y + i + w); c.lineTo(x + w, y + i); } c.stroke(); },
  },
  'piel-neon': {
    blanca: '#1d1540', blancaBaja: '#34276e', negra: '#07040f', negraBaja: '#2c1a4a', hueco: '#0a0618', letra: '#8ff4ff', fieltro: '#ff3fb4', oscura: true,
    deco(c, x, y, w, h, negra) { for (const [g, t] of [[7, '26'], [2, 'e6']] as const) { c.strokeStyle = (negra ? '#ff3fb4' : '#35e6ff') + t; c.lineWidth = g; c.beginPath(); c.roundRect(x + 1.5, y - 8, w - 3, h + 6.5, 7); c.stroke(); } },
  },
  'piel-galaxia': {
    blanca: '#34277a', blancaBaja: '#5443ab', negra: '#0d0824', negraBaja: '#2c2058', hueco: '#0a0618', letra: '#e4dbff', fieltro: '#8a4bd6', oscura: true,
    deco(c, x, y, w, h, negra, n) { if (!negra) { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `hsl(${265 + fijo(Math.floor(n / 3)) * 70} 70% 45% / .55)`); g.addColorStop(1, '#0000'); c.fillStyle = g; c.fillRect(x, y, w, h); } c.fillStyle = '#fff'; for (let i = 0; i < (negra ? 3 : 7); i++) punto(c, x + fijo(n * 11 + i) * w, y + fijo(n * 17 + i) * h * 0.9, 0.6 + fijo(n + i * 5) * 1.1); },
  },
  'piel-oro': {
    blanca: '#ffe7a0', blancaBaja: '#f0c35a', negra: '#74480a', negraBaja: '#a26a14', hueco: '#b8860b', letra: '#6b4300', fieltro: '#8c1d3f',
    deco(c, x, y, w, h, negra, n) { const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#fff0'); g.addColorStop(0.35 + fijo(n) * 0.1, negra ? '#ffd76655' : '#ffffffd0'); g.addColorStop(0.6, '#fff0'); g.addColorStop(1, negra ? '#ffd76630' : '#d9940055'); c.fillStyle = g; c.fillRect(x, y, w, h); },
  },
};

// ---------- Fondos de la cascada ----------

export interface Fondo { arriba: string; abajo: string; linea: string; letra: string; franja: string; oscuro?: boolean; deco?(c: Ctx, w: number, h: number, t: number): void }
const CLARO: Fondo = { arriba: '#ebe4f7', abajo: '#fff', linea: '#d9d0e6', letra: '#6d5c82', franja: '#5a3f8a0d' };
export const FONDOS: Record<string, Fondo> = {
  'fondo-noche': {
    arriba: '#17113a', abajo: '#43348a', linea: '#ffffff2b', letra: '#d9cffa', franja: '#ffffff0a', oscuro: true,
    deco(c, w, h, t) { c.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { c.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(t * (0.4 + fijo(i) * 0.9) + i)); punto(c, fijo(i * 3) * w, fijo(i * 7) * h * 0.92, 0.7 + fijo(i * 13) * 1.4); } c.globalAlpha = 1; const r = Math.min(26, w * 0.08); c.fillStyle = '#ffeeb8'; c.beginPath(); c.arc(w * 0.86, h * 0.3, r, -Math.PI / 2, Math.PI / 2); c.ellipse(w * 0.86, h * 0.3, r * 0.45, r, 0, Math.PI / 2, -Math.PI / 2, true); c.fill(); },
  },
  'fondo-mar': {
    arriba: '#d9f5fb', abajo: '#8fd2ea', linea: '#ffffff99', letra: '#1f5d78', franja: '#0d86b00d',
    deco(c, w, h, t) { c.fillStyle = '#ffffff2e'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) c.lineTo(x, h * (0.55 + k * 0.16) + Math.sin(x / 90 + t * (0.5 + k * 0.2) + k * 2) * 10); c.lineTo(w, h); c.fill(); } c.strokeStyle = '#ffffffc0'; c.lineWidth = 1.5; for (let i = 0; i < 16; i++) { const v = 14 + fijo(i) * 22, y = h - ((t * v + fijo(i * 5) * h) % (h + 30)); c.beginPath(); c.arc(fijo(i * 9) * w + Math.sin(t + i) * 7, y, 3 + fijo(i * 2) * 7, 0, 7); c.stroke(); } },
  },
  'fondo-atardecer': {
    arriba: '#ffe3b8', abajo: '#ffb3a7', linea: '#ffffff90', letra: '#8c3f32', franja: '#a83c1a0d',
    deco(c, w, h) { c.fillStyle = '#fff3c9b0'; punto(c, w * 0.5, h * 0.8, Math.min(w, h) * 0.32); c.fillStyle = '#e8838a66'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w + 30; x += 30) c.lineTo(x, h * 0.86 - Math.abs(Math.sin(x / 170)) * h * 0.13); c.lineTo(w, h); c.fill(); },
  },
  'fondo-bosque': {
    arriba: '#eaf7e2', abajo: '#c3e5b8', linea: '#ffffffb0', letra: '#3f6b3a', franja: '#2f6b1f0d',
    deco(c, w, h, t) { for (let k = 0; k < 2; k++) { c.fillStyle = k ? '#8cc98066' : '#a9d99c66'; for (let i = 0; i < 15; i++) { const x = (i + fijo(i + k * 40) * 0.8) * w / 14, a = h * (0.2 + fijo(i * 3 + k) * 0.18); c.beginPath(); c.moveTo(x, h - a); c.lineTo(x + a * 0.32, h); c.lineTo(x - a * 0.32, h); c.fill(); } } c.fillStyle = '#fff6a8'; for (let i = 0; i < 12; i++) { c.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t * 0.8 + i * 1.7)); punto(c, fijo(i * 4) * w + Math.sin(t * 0.5 + i) * 18, h * (0.35 + fijo(i * 6) * 0.55) + Math.cos(t * 0.4 + i) * 12, 2.6); } c.globalAlpha = 1; },
  },
  'fondo-escenario': {
    arriba: '#240c1c', abajo: '#5e1d38', linea: '#ffffff26', letra: '#ffd9c2', franja: '#ffffff08', oscuro: true,
    deco(c, w, h, t) { for (let i = 0; i < 3; i++) { const x = w * (0.2 + i * 0.3), d = Math.sin(t * 0.5 + i * 2) * w * 0.12, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, ['#ffe08a5c', '#ff9ed25c', '#9ad8ff5c'][i]); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 6, 0); c.lineTo(x + 6, 0); c.lineTo(x + d + w * 0.1, h); c.lineTo(x + d - w * 0.1, h); c.fill(); } const a = Math.min(90, w * 0.09); for (const s of [0, 1]) for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#8c1d3f' : '#a82a4e'; const x = s ? w - (k + 1) * a / 4 : k * a / 4; c.fillRect(x, 0, a / 4 + 0.5, h); } },
  },
};
export function pintarFondo(c: Ctx, w: number, h: number, f: Fondo, t = 0) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, f.arriba);
  g.addColorStop(1, f.abajo);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  f.deco?.(c, w, h, t);
}

// ---------- Efectos al acertar ----------

interface Chispa { x: number; y: number; vx: number; vy: number; g: number; vida: number; total: number; r: number; color: string; giro: number }
interface Efecto {
  /** Cuántas salen, y cómo nace cada una. */
  n: number; nace(i: number): Partial<Chispa>; pinta(c: Ctx, p: Chispa, k: number): void; colores: string[];
}
const a = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
const CHISPAS: Efecto = {
  n: 14, colores: ['#ffb800', '#13965c', '#ff8a5c', '#7d79ea'], nace: () => ({ vx: a(-160, 160), vy: a(-340, -60), g: 620, vida: a(0.4, 0.8) }),
  pinta: (c, p) => { c.fillStyle = p.color; punto(c, p.x, p.y, 2 + p.vida * 5); },
};
export const EFECTOS: Record<string, Efecto> = {
  'efecto-notas': {
    n: 6, colores: ['#e8502f', '#5a55d6', '#c23b7e', '#1f8a78', '#d98a00'], nace: () => ({ vx: a(-90, 90), vy: a(-260, -130), g: 130, vida: a(0.8, 1.2), r: a(20, 32), giro: a(-0.5, 0.5) }),
    pinta: (c, p) => { c.fillStyle = p.color; c.font = `800 ${p.r}px system-ui, sans-serif`; c.save(); c.translate(p.x, p.y); c.rotate(p.giro * (p.total - p.vida)); c.fillText(p.r > 26 ? '♫' : '♪', 0, 0); c.restore(); },
  },
  'efecto-burbujas': {
    n: 9, colores: ['#2f9fd6', '#5cc6e8', '#8a7ff0'], nace: () => ({ vx: a(-50, 50), vy: a(-190, -70), g: -40, vida: a(0.8, 1.4), r: a(4, 13) }),
    pinta: (c, p, k) => { const x = p.x + Math.sin(p.vida * 8 + p.r) * 4; c.fillStyle = `${p.color}38`; punto(c, x, p.y, p.r * (1.15 - k * 0.3)); c.strokeStyle = p.color; c.lineWidth = 1.6; c.stroke(); c.fillStyle = '#fff'; punto(c, x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.2); },
  },
  'efecto-petalos': {
    n: 10, colores: ['#f79ac0', '#fbc1d8', '#f0679c', '#fff0f6'], nace: () => ({ vx: a(-130, 130), vy: a(-230, -80), g: 190, vida: a(0.9, 1.5), r: a(5, 9), giro: a(-5, 5) }),
    pinta: (c, p) => { c.save(); c.translate(p.x + Math.sin(p.vida * 6) * 8, p.y); c.rotate(p.giro * p.vida); c.fillStyle = p.color; c.beginPath(); c.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 7); c.fill(); c.strokeStyle = '#d84f8655'; c.lineWidth = 1; c.stroke(); c.restore(); },
  },
  'efecto-ondas': {
    n: 3, colores: ['#2f7fd6', '#35b6c9', '#7d79ea'], nace: i => ({ vx: 0, vy: 0, vida: 0.55 + i * 0.16, r: 34 + i * 26 }),
    pinta: (c, p, k) => { c.strokeStyle = p.color; c.lineWidth = 1 + k * 4; c.beginPath(); c.ellipse(p.x, p.y - 3, p.r * (1 - k) + 6, (p.r * (1 - k) + 6) * 0.6, 0, 0, 7); c.stroke(); },
  },
  'efecto-fuego': {
    n: 20, colores: ['#ffd23f', '#ff9a1f', '#f0502f', '#d8315f'], nace: () => ({ vx: a(-46, 46), vy: a(-260, -90), g: -120, vida: a(0.3, 0.75), r: a(7, 14) }),
    pinta: (c, p, k) => { c.fillStyle = p.color; const r = p.r * k; c.beginPath(); c.moveTo(p.x, p.y - r * 2); c.quadraticCurveTo(p.x + r * 1.3, p.y, p.x, p.y + r); c.quadraticCurveTo(p.x - r * 1.3, p.y, p.x, p.y - r * 2); c.fill(); },
  },
  'efecto-rayos': {
    n: 4, colores: ['#8a4bd6', '#2f7fd6', '#ffc533', '#35c6e8'], nace: () => ({ vx: 0, vy: 0, vida: a(0.16, 0.34), r: a(90, 190), giro: a(-0.6, 0.6) }),
    pinta: (c, p) => { c.beginPath(); c.moveTo(p.x, p.y); for (let i = 1; i <= 6; i++) c.lineTo(p.x + Math.sin(p.giro) * p.r * i / 6 + (fijo(p.r + i) - 0.5) * 30, p.y - Math.cos(p.giro) * p.r * i / 6); c.lineJoin = 'round'; c.strokeStyle = `${p.color}55`; c.lineWidth = 8; c.stroke(); c.strokeStyle = p.color; c.lineWidth = 2.5; c.stroke(); },
  },
};
const MAXIMO = 170;

export class Efectos {
  private vivas: Chispa[] = [];
  /** Duración media de un cuadro: si el aparato va justo, salen menos. */
  private cuadro = 1 / 60;
  limpiar() { this.vivas = []; }
  /** `racha`: con diez seguidas sale más, y con treinta, el doble. */
  lanzar(x: number, y: number, racha = 0, e = puesta.efecto) {
    const ef = EFECTOS[e ?? ''] ?? CHISPAS;
    const lento = this.cuadro > 1 / 32 ? 0.35 : this.cuadro > 1 / 45 ? 0.6 : 1;
    const n = Math.max(1, Math.round(ef.n * lento * (racha >= 30 ? 2 : racha >= 10 ? 1.5 : 1)));
    for (let i = 0; i < n && this.vivas.length < MAXIMO; i++) {
      const p = { x, y, vx: 0, vy: 0, g: 0, vida: 0.6, r: 5, giro: 0, color: ef.colores[i % ef.colores.length], ...ef.nace(i) };
      this.vivas.push(Object.assign(p, { total: p.vida, pinta: ef.pinta }));
    }
  }
  dibujar(c: Ctx, dt: number) {
    this.cuadro += (dt - this.cuadro) * 0.05;
    if (!this.vivas.length) return;
    this.vivas = this.vivas.filter(p => (p.vida -= dt) > 0);
    c.textAlign = 'center';
    for (const p of this.vivas) {
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      c.globalAlpha = Math.min(1, p.vida * 3);
      (p as Chispa & { pinta: Efecto['pinta'] }).pinta(c, p, p.vida / p.total);
    }
    c.globalAlpha = 1;
  }
}

/** Lo que lleva puesto quien toca. */
export const puesta: { piel?: string; efecto?: string; fondo?: string } = {};
export const pielDe = (id = puesta.piel) => PIELES[id ?? ''] ?? CLASICA;
export const fondoDe = (id = puesta.fondo) => FONDOS[id ?? ''] ?? CLARO;

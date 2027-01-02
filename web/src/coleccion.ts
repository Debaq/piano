// Los premios como objetos de colección. Cada familia tiene su forma y sube de grado con `g` (desde 0).
import { COMPOSITORES } from './compositores';
import { ELENCO, type Quien } from './elenco';

export type Forma = 'pin' | 'estampilla' | 'diploma' | 'disco' | 'cuadro' | 'cielo' | 'trofeo' | 'planta' | 'calendario' | 'cinta' | 'escudo' | 'sticker';
export const FORMAS: Record<Forma, string> = {
  pin: 'Pin', estampilla: 'Estampilla', diploma: 'Diploma', disco: 'Disco', cuadro: 'Disco enmarcado', cielo: 'Constelación', trofeo: 'Trofeo', planta: 'Planta', calendario: 'Calendario', cinta: 'Medalla', escudo: 'Escudo', sticker: 'Sticker',
};

const TINTA = '#2a1a3e';
/** Bronce, plata, oro, esmeralda, zafiro, amatista: relleno, borde y brillo. */
const METAL = [['#d99058', '#a9622d', '#f3c39c'], ['#c3cad8', '#8791a6', '#eef1f7'], ['#ffc533', '#d99400', '#fff0b8'], ['#3cc48a', '#17875a', '#b9f2d9'], ['#4a9df0', '#1f66b3', '#c3e0ff'], ['#a77bf0', '#6b3fc0', '#e2d2ff']];
const metal = (g: number) => METAL[Math.min(g, METAL.length - 1)];
const VIVOS = ['#e8502f', '#1f8a78', '#5a54d6', '#c23b7e', '#d98a00', '#2f8f46', '#8a5fb8', '#1f7ab8'];
const ponTexto = (t: string | number, x: number, y: number, t0: number, color: string) => {
  const s = String(t);
  return `<text x="${x}" y="${y}" text-anchor="middle" font-size="${s.length > 3 ? t0 * 0.76 : t0}" font-weight="800" fill="${color}">${s}</text>`;
};
/** Un personaje a escala, con los pies en `y`. */
const figura = (q: Quien, x: number, y: number, e: number, animo: 'hola' | 'feliz' | 'sigue' = 'sigue') => `<g transform="translate(${x - 60 * e} ${y - 136 * e}) scale(${e})">${ELENCO[q].dibujo(animo)}</g>`;
const estrella = (x: number, y: number, r: number, color: string) =>
  `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.48 : r; return `${(x + d * Math.cos(a)).toFixed(1)} ${(y + d * Math.sin(a)).toFixed(1)}`; }).join('L')}z" fill="${color}" stroke="${color}" stroke-width="${r / 6}" stroke-linejoin="round"/>`;
const corazon = (x: number, y: number, e: number, color: string) => `<path transform="translate(${x} ${y}) scale(${e})" d="M0 9C-14-1-9-12 0-5 9-12 14-1 0 9z" fill="${color}" stroke="#fff" stroke-width="2.500"/>`;
const corchea = (x: number, y: number, e: number, color: string) => `<g transform="translate(${x} ${y}) scale(${e})" fill="${color}"><ellipse cx="-7" cy="10" rx="6" ry="4.500" transform="rotate(-20 -7 10)"/><ellipse cx="11" cy="7" rx="6" ry="4.500" transform="rotate(-20 11 7)"/><path d="M-3.500 9v-21l18-4v22h-3v-14l-12 2.700v14.300z"/></g>`;

// Lo que crece en la maceta.
const PLANTA = [
  '<path d="M60 74V62" class="tallo"/><path d="M60 64q-12-2-13-13 13 0 13 13zM60 64q12-2 13-13-13 0-13 13z" fill="#5cbf55"/>',
  '<path d="M60 74V44" class="tallo"/><path d="M60 62q-15-1-17-15 16 0 17 15zM60 54q15-1 17-15-16 0-17 15z" fill="#5cbf55"/><path d="M60 46q-8-9 0-18 8 9 0 18z" fill="#86d873"/>',
  '<path d="M60 74V40" class="tallo"/><path d="M60 66q-15-1-17-14 16 0 17 14zM60 60q15-1 17-14-16 0-17 14z" fill="#5cbf55"/><g fill="#f0679c"><circle cx="60" cy="20" r="9"/><circle cx="71" cy="28" r="9"/><circle cx="67" cy="41" r="9"/><circle cx="53" cy="41" r="9"/><circle cx="49" cy="28" r="9"/></g><circle cx="60" cy="32" r="8" fill="#ffc533"/>',
  '<path d="M60 74V46M60 66L40 50M60 62L80 48" class="tallo"/><g fill="#5cbf55"><circle cx="60" cy="38" r="20"/><circle cx="38" cy="46" r="15"/><circle cx="82" cy="44" r="15"/></g><g fill="#f0679c"><circle cx="40" cy="42" r="6"/><circle cx="60" cy="28" r="6"/><circle cx="80" cy="42" r="6"/><circle cx="58" cy="48" r="6"/></g>',
  '<path d="M60 76V44" class="tallo" style="stroke:#8a5a2e;stroke-width:9"/><g fill="#3fa348"><circle cx="60" cy="28" r="22"/><circle cx="36" cy="42" r="18"/><circle cx="84" cy="42" r="18"/></g><g fill="#f0502f"><circle cx="36" cy="40" r="6"/><circle cx="58" cy="22" r="6"/><circle cx="84" cy="38" r="6"/><circle cx="68" cy="42" r="6"/><circle cx="48" cy="48" r="6"/></g>',
  `<path d="M60 76V40" class="tallo" style="stroke:#8a5a2e;stroke-width:10"/><g fill="#ffc533"><circle cx="60" cy="26" r="23"/><circle cx="34" cy="42" r="19"/><circle cx="86" cy="42" r="19"/></g>${corchea(34, 40, 0.75, '#a9622d')}${corchea(58, 24, 0.85, '#a9622d')}${corchea(85, 41, 0.75, '#a9622d')}`,
];
const MACETA = '<path d="M36 78h48l-6 34H42z" fill="#e8713a"/><rect x="32" y="72" width="56" height="12" rx="4" fill="#c9541f"/>';
/** Mezcla un color con café seco. */
const secar = (color: string, cuanto: number) => `#${[1, 3, 5].map((i, k) => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - cuanto) + [150, 112, 62][k] * cuanto).toString(16).padStart(2, '0')).join('')}`;
const CIELO = [[60, 30], [36, 48], [84, 52], [48, 76], [76, 80], [60, 56], [28, 70], [92, 32]];

const HACE: Record<Forma, (g: number, de: number | string, quien: Quien) => string> = {
  // Pin esmaltado con forma de tecla y nota.
  pin: (g, de) => { const c = VIVOS[g % VIVOS.length], [m, b, l] = metal(Math.floor(g / 2)); return `<path d="M60 8l44 26v52L60 112 16 86V34z" fill="${m}" stroke="${b}" stroke-width="3" stroke-linejoin="round"/><path d="M60 18l35 21v42L60 102 25 81V39z" fill="${c}"/><path d="M60 18l35 21v8L60 27 25 47v-8z" fill="#fff" opacity=".28"/>${corchea(57, 44, 1.15, '#fff')}${ponTexto(de, 60, 87, 25, '#fff')}<circle cx="60" cy="13" r="3" fill="${l}"/>`; },
  estampilla: (g, de) => {
    const q = (['tempo', 'clavelina', 'bemol', 'sincopa', 'cola'] as Quien[])[g % 5], c = ELENCO[q].color;
    return `<g transform="rotate(${g % 2 ? 4 : -4} 60 60)"><rect x="18" y="8" width="84" height="104" fill="#fff" stroke="#fff" stroke-width="7" stroke-dasharray="0 9.400" stroke-linecap="round"/><rect x="17" y="7" width="86" height="106" fill="#fffdf6"/><rect x="24" y="14" width="72" height="92" fill="${c}" opacity=".22"/><path d="M24 86q18-14 36-4t36-6v30H24z" fill="${c}" opacity=".45"/>${figura(q, 60, 102, 0.55, 'hola')}<text x="29" y="28" font-size="14" font-weight="800" fill="${TINTA}">${de}</text>
      <g fill="none" stroke="${TINTA}" opacity=".35" stroke-width="2"><circle cx="90" cy="26" r="15"/><circle cx="90" cy="26" r="10"/></g></g>`;
  },
  diploma: (g, _de) => { const c = VIVOS[g % VIVOS.length]; return `<rect x="8" y="20" width="104" height="76" rx="4" fill="#fff6dc" stroke="#d9b45c" stroke-width="3"/><rect x="15" y="27" width="90" height="62" rx="2" fill="none" stroke="${c}" stroke-width="2"/><path d="M34 40h52" stroke="${TINTA}" stroke-width="5" stroke-linecap="round"/><path d="M28 52h64M28 60h64M28 68h34" stroke="#cbb98c" stroke-width="3" stroke-linecap="round"/><path d="M76 84l-5 28 12-7 12 7-5-28z" fill="${c}"/><circle cx="83" cy="78" r="16" fill="${c}"/><circle cx="83" cy="78" r="12" fill="none" stroke="#fff" stroke-width="1.500" stroke-dasharray="2 2"/>${ponTexto(['I', 'II', 'III', 'IV', 'V', 'VI'][g], 83, 84, 15, '#fff')}`; },
  disco: (g, de) => { const c = VIVOS[(g * 3 + 1) % VIVOS.length]; return `<circle cx="60" cy="60" r="52" fill="#1d1230"/><g fill="none" stroke="#4a3a66" stroke-width="1.500"><circle cx="60" cy="60" r="46"/><circle cx="60" cy="60" r="40"/><circle cx="60" cy="60" r="34"/></g><path d="M60 60L22 25a52 52 0 0 1 18-13zM60 60l38 35a52 52 0 0 1-18 13z" fill="#fff" opacity=".13"/><circle cx="60" cy="60" r="27" fill="${c}"/><path d="M33 60a27 27 0 0 1 54 0z" fill="#fff" opacity=".22"/>${ponTexto(de, 60, 54, 17, '#fff')}<circle cx="60" cy="61" r="4" fill="#f3eff9"/>${corchea(59, 76, 0.45, '#fff')}`; },
  cuadro: (g, de) => { const [m, b, l] = metal(g); return `<rect x="10" y="6" width="100" height="108" rx="5" fill="#5b3a20"/><rect x="17" y="13" width="86" height="94" fill="#2c2142"/><circle cx="60" cy="50" r="32" fill="${m}" stroke="${b}" stroke-width="2"/><g fill="none" stroke="${b}" opacity=".6"><circle cx="60" cy="50" r="26"/><circle cx="60" cy="50" r="21"/></g><path d="M60 50L36 29a32 32 0 0 1 12-9zM60 50l24 21a32 32 0 0 1-12 9z" fill="${l}" opacity=".85"/><circle cx="60" cy="50" r="12" fill="${TINTA}"/>${estrella(60, 50, 8, l)}<rect x="36" y="88" width="48" height="14" rx="2" fill="${l}"/>${ponTexto(`★ ${de}`, 60, 99, 11, TINTA)}`; },
  cielo: (g, de) => { const n = Math.min(g + 2, CIELO.length); return `<circle cx="60" cy="60" r="52" fill="#251a55" stroke="#8f7ae0" stroke-width="4"/><path d="M14 74q46-34 94-22a52 52 0 0 1-5 38Q56 66 20 92a52 52 0 0 1-6-18z" fill="#6a4bb5" opacity=".55"/><path d="M${CIELO.slice(0, n).map(p => p.join(' ')).join('L')}" fill="none" stroke="#b9a8ff" stroke-width="1.500" stroke-dasharray="3 3"/>${CIELO.slice(0, n).map(([x, y], i) => estrella(x, y, i % 2 ? 7 : 10, '#ffd24a')).join('')}<g fill="#fff"><circle cx="42" cy="26" r="1.500"/><circle cx="98" cy="66" r="1.500"/><circle cx="34" cy="88" r="1.500"/></g>${ponTexto(de, 60, 104, 14, '#fff')}`; },
  trofeo: (g, de) => { const [m, b, l] = metal(g); return `<path d="M34 24H16q-2 28 24 32M86 24h18q2 28-24 32" fill="none" stroke="${b}" stroke-width="7" stroke-linecap="round"/><path d="M30 12h60q0 58-30 60-30-2-30-60z" fill="${m}"/><path d="M38 18q0 34 12 44-14-10-14-44z" fill="${l}"/><path d="M54 70h12v16H54z" fill="${b}"/><path d="M40 86h40l5 8H35z" fill="${m}"/><rect x="28" y="93" width="64" height="20" rx="4" fill="${TINTA}"/>${estrella(60, 36, 15, l)}${ponTexto(de === 1 ? '100 %' : `100 % × ${de}`, 60, 107, 13, '#fff')}`; },
  planta: (g, de) => `${PLANTA[Math.min(g, PLANTA.length - 1)]}${MACETA}${ponTexto(de, 60, 105, 17, '#fff')}`,
  calendario: (g, de) => { const c = VIVOS[(g + 2) % VIVOS.length]; return `<rect x="14" y="18" width="92" height="92" rx="12" fill="#fff" stroke="${TINTA}" stroke-width="3"/><path d="M14 44V30a12 12 0 0 1 12-12h68a12 12 0 0 1 12 12v14z" fill="${c}" stroke="${TINTA}" stroke-width="3"/><path d="M38 10v16M82 10v16" stroke="${TINTA}" stroke-width="6" stroke-linecap="round"/>${ponTexto(de, 60, 86, 36, TINTA)}<circle cx="94" cy="98" r="15" fill="#2f8f46" stroke="#fff" stroke-width="3"/><path d="M87 98l5 6 9-11" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`; },
  cinta: (g, de) => { const [m, b, l] = metal(g), c = VIVOS[(g * 2) % VIVOS.length]; return `<path d="M34 4h20l12 40H50zM86 4H66L54 44h16z" fill="${c}"/><path d="M41 4h6l12 40h-6zM79 4h-6L61 44h6z" fill="#fff" opacity=".5"/><circle cx="60" cy="74" r="38" fill="${m}" stroke="${b}" stroke-width="4"/><path d="M30 66a32 32 0 0 1 28-24" fill="none" stroke="${l}" stroke-width="5" stroke-linecap="round"/>${estrella(60, 73, 27, l)}${ponTexto(de, 60, 81, 20, TINTA)}`; },
  escudo: (g, _de, q) => { const [m, b] = metal(g); return `<path d="M60 6q22 12 44 10 4 66-44 98Q12 82 16 16q22 2 44-10z" fill="${m}" stroke="${b}" stroke-width="3"/><path d="M60 16q18 9 35 8 2 54-35 80-37-26-35-80 17 1 35-8z" fill="color-mix(in srgb, ${ELENCO[q].color} 28%, white)"/>${figura(q, 60, 90, 0.5, 'feliz')}${Array.from({ length: g + 1 }, (_, i) => estrella(60 + (i - g / 2) * 17, 100, 7, b)).join('')}`; },
  // Troquelado: el mismo dibujo con borde blanco grueso.
  sticker: (g, _de, q) => `<g class="troquel">${g === 2 ? `<circle cx="60" cy="58" r="42" fill="color-mix(in srgb, ${ELENCO[q].color} 45%, white)"/>${Array.from({ length: 12 }, (_, i) => `<path d="M60 58L${60 + 42 * Math.cos(i * Math.PI / 6)} ${58 + 42 * Math.sin(i * Math.PI / 6)}A42 42 0 0 1 ${60 + 42 * Math.cos((i + 0.5) * Math.PI / 6)} ${58 + 42 * Math.sin((i + 0.5) * Math.PI / 6)}z" fill="#fff" opacity=".45"/>`).join('')}` : ''}${figura(q, 60, 104, 0.72, (['sigue', 'hola', 'feliz'] as const)[g])}
    ${g ? corazon(q === 'legato' ? 24 : 98, 24, 1.1, '#e8315f') : ''}${g === 2 ? `${q === 'legato' ? '' : corazon(20, 28, 0.85, '#e8315f')}${estrella(100, 88, 9, '#ffc533')}${estrella(20, 84, 7, '#ffc533')}` : ''}</g>`,
};

export function dibujoPremio(m: { forma: Forma; grado: number; de: number | string; quien?: Quien }, tiene = true) {
  const e = document.createElement('i');
  e.className = `premio-dibujo ${m.forma}${tiene ? '' : ' falta'}`;
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = `<svg viewBox="0 0 120 120">${HACE[m.forma](m.grado, m.de, m.quien ?? 'chispa')}</svg>`;
  return e;
}

/** La planta que se cuida practicando. `grado`: -2 maceta vacía, -1 semilla recién brotada, y desde 0 como los premios. `sed`: de 0 a 3. */
export function dibujoPlanta(grado: number, sed = 0) {
  const e = document.createElement('i');
  e.className = 'premio-dibujo planta';
  e.setAttribute('aria-hidden', 'true');
  const arbol = grado >= 3, cuanto = [0, 0.3, 0.6, 0.9][sed];
  const mata = grado < -1 ? '' : grado < 0 ? '<path d="M60 74v-8" class="tallo"/><path d="M60 67q-8-1-9-9 9 0 9 9zM60 67q8-1 9-9-9 0-9 9z" fill="#86d873"/>' : PLANTA[Math.min(grado, PLANTA.length - 1)];
  const color = sed ? mata.replace(/fill="(#[0-9a-f]{6})"/g, (_, c: string) => `fill="${secar(c, cuanto)}"`).replaceAll('class="tallo"', `class="tallo sed${sed}"`) : mata;
  // Se dobla sobre la maceta; los árboles solo se vencen un poco.
  const dobla = sed ? `translate(60 76) rotate(${[0, 9, 20, 34][sed] * (arbol ? 0.35 : 1)}) scale(1 ${[1, 0.94, 0.86, 0.76][sed]}) translate(-60 -76)` : '';
  const caidas = grado < 0 ? '' : ([[24, 110, 20], [97, 111, -25], [14, 113, -10], [107, 107, 40]] as const).slice(0, [0, 0, 2, 4][sed])
    .map(([x, y, g]) => `<path transform="translate(${x} ${y}) rotate(${g})" d="M-8 0q8-8 16 0-8 8-16 0z" fill="${secar('#5cbf55', cuanto)}"/>`).join('');
  // Chica se mira más de cerca.
  e.innerHTML = `<svg viewBox="${grado < 1 ? '20 40 80 76' : arbol ? '0 0 120 116' : '10 14 100 100'}"><g${dobla && ` transform="${dobla}"`}>${color}</g>${MACETA}${caidas}</svg>`;
  return e;
}

// ---------- Vestuario ----------

export type Traje = 'birrete' | 'fiesta' | 'lentes' | 'audifonos' | 'corona';
/** Dónde va cada cosa: centro y alto de la cabeza, ojos (centro, separación, alto) y media cabeza. */
const CABEZA: Record<Quien, [x: number, tope: number, ojo: number, sep: number, y: number, medio: number]> = {
  tempo: [60, 12, 60, 14, 90, 31], clavelina: [60, 50, 60, 14, 76, 34], grave: [60, 33, 60, 17, 57, 39], ocho: [60, 17, 60, 16, 64, 43], coral: [60, 27, 60, 15, 58, 35],
  eco: [60, 33, 60, 15, 64, 32], trebol: [60, 10, 60, 13, 60, 34], bemol: [60, 26, 60, 17, 54, 39], pausa: [60, 21, 60, 17, 56, 39], legato: [48, 49, 102, 12, 32, 20],
  presta: [60, 40, 60, 14, 62, 33], sincopa: [60, 9, 60, 24, 43, 42], cola: [60, 10, 60, 18, 76, 47], memo: [60, 27, 60, 15, 54, 34], chispa: [60, 13, 60, 12, 58, 34],
};
function vestir(q: Quien, t: Traje) {
  const [x, tope, ojo, sep, y, medio] = CABEZA[q];
  const en = (s: string, e = 1) => `<g transform="translate(${x} ${tope}) scale(${e})">${s}</g>`;
  switch (t) {
    case 'birrete': return en(`<path d="M-17-3v10q17 8 34 0V-3z" fill="#3a2a56"/><path d="M0-20l32 13L0 6l-32-13z" fill="${TINTA}"/><path d="M0-7l24 3v14" fill="none" stroke="#ffc533" stroke-width="2.500"/><circle cx="24" cy="12" r="4" fill="#ffc533"/>`);
    case 'fiesta': return en('<path d="M-15 5L0-30 15 5q-15 7-30 0z" fill="#f0502f"/><path d="M-10-6L6-15M-14 4L11-4" stroke="#ffc533" stroke-width="5"/><circle cx="0" cy="-31" r="6" fill="#4a9df0"/>');
    case 'lentes': { const r = Math.max(9, sep * 0.82); return `<path d="M${ojo - sep} ${y - 4}h${2 * sep}" stroke="${TINTA}" stroke-width="4"/>${[-1, 1].map(s => `<rect x="${ojo + s * sep - r}" y="${y - r * 0.8}" width="${2 * r}" height="${1.7 * r}" rx="${r * 0.6}" fill="${TINTA}"/><path d="M${ojo + s * sep - r * 0.5} ${y + r * 0.2}l${r * 0.6}-${r * 0.7}" stroke="#8fd3ff" stroke-width="3" stroke-linecap="round"/>`).join('')}`; }
    case 'audifonos': { const cy = q === 'legato' ? 34 : y, alto = q === 'legato' ? 16 : Math.max(22, y - tope + 5), cx = q === 'legato' ? 102 : x; return `<path d="M${cx - medio} ${cy}a${medio} ${alto} 0 0 1 ${2 * medio} 0" fill="none" stroke="${TINTA}" stroke-width="6"/><path d="M${cx - medio * 0.8} ${cy - alto * 0.62}a${medio} ${alto} 0 0 1 ${medio * 0.8}-${alto * 0.37}" fill="none" stroke="#b99cff" stroke-width="2.500"/>${[-1, 1].map(s => `<rect x="${cx + s * medio - 7}" y="${cy - 12}" width="14" height="25" rx="7" fill="#8a4bd6" stroke="${TINTA}" stroke-width="2.500"/>`).join('')}`; }
    case 'corona': return en('<path d="M-22 5l-5-26 15 11L0-29l12 19 15-11-5 26q-22 7-44 0z" fill="#ffc533" stroke="#d99400" stroke-width="2.500" stroke-linejoin="round"/><circle cy="-3" r="4" fill="#e8315f"/><circle cx="-13" cy="-1" r="3" fill="#4a9df0"/><circle cx="13" cy="-1" r="3" fill="#3cc48a"/>');
  }
}
/** Retrato para el círculo del avatar. */
export function dibujoAvatar(a: { quien?: Quien; traje?: Traje; compositor?: string }) {
  const e = document.createElement('span');
  e.className = 'avatar-dibujo';
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = `${a.compositor ? `<svg viewBox="2 0 116 138">${COMPOSITORES[a.compositor].dibujo}` : `<svg viewBox="-12 -24 144 164">${ELENCO[a.quien!].dibujo('feliz')}${a.traje ? vestir(a.quien!, a.traje) : ''}`}</svg>`;
  return e;
}

// ---------- Colecciones por piezas ----------

/** `van`: cuántas piezas hay; las que faltan se ven en gris punteado. */
export function dibujoPiezas(id: string, nombres: string[], van: number) {
  const n = nombres.length, falta = 'fill="#f4f0fa" stroke="#c5b9d8" stroke-width="2" stroke-dasharray="5 4"';
  const tono = (i: number) => `hsl(${Math.round(i * 360 / n)} 70% 41%)`;
  const letra = (t: string, x: number, y: number, si: boolean, color = '#fff', tam = 13) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${tam}" font-weight="800" fill="${si ? color : '#a99bbd'}">${t}</text>`;
  let s = '';
  if (id === 'escala') s = nombres.map((t, i) => `<rect x="${4 + i * 39}" y="6" width="36" height="98" rx="7" ${i < van ? `fill="${tono(i)}"` : falta}/>${letra(t, 22 + i * 39, 92, i < van)}`).join('');
  if (id === 'laminas') s = `<path d="M10 40L306 48M10 78L306 70" stroke="#a9622d" stroke-width="7" stroke-linecap="round"/>${nombres.map((t, i) => `<rect x="${12 + i * 43}" y="${4 + i * 4}" width="35" height="${104 - i * 8}" rx="8" ${i < van ? `fill="${tono(i)}"` : falta}/>${i < van ? `<circle cx="${29.5 + i * 43}" cy="${14 + i * 4}" r="3" fill="#fff"/>` : ''}${letra(t, 29.5 + i * 43, 62, i < van)}`).join('')}`;
  if (id === 'pentagrama') s = `<path d="M4 25h308M4 39h308M4 53h308M4 67h308M4 81h308" stroke="${TINTA}" stroke-width="2"/><text x="6" y="67" font-family="SignosPiano" font-size="56" fill="${TINTA}">\uE050</text>${nombres.map((t, i) => { const x = 66 + i * 28, y = 81 - i * 7; return `<ellipse cx="${x}" cy="${y}" rx="9.500" ry="7" transform="rotate(-18 ${x} ${y})" ${i < van ? `fill="${tono(i)}"` : falta}/>${letra(t, x, 107, i < van, TINTA, 12)}`; }).join('')}`;
  if (id === 'cromatica') {
    const negra = (t: string) => t.includes('♯');
    let b = 0;
    const pos = nombres.map(t => (negra(t) ? 4 + b * 44.5 - 14 : 4 + b++ * 44.5));
    s = nombres.map((t, i) => (negra(t) ? '' : `<rect x="${pos[i]}" y="4" width="42" height="104" rx="7" ${i < van ? `fill="#fff" stroke="${TINTA}" stroke-width="2.500"` : falta}/>${letra(t, pos[i] + 21, 98, i < van, TINTA)}`)).join('')
      + nombres.map((t, i) => (negra(t) ? `<rect x="${pos[i]}" y="4" width="27" height="64" rx="5" ${i < van ? `fill="${TINTA}"` : falta}/>${letra(t, pos[i] + 13.5, 60, i < van, '#fff', 9)}` : '')).join('');
  }
  if (id === 'quintas') s = `<g transform="translate(158 56)">${nombres.map((t, i) => { const p = (k: number, r: number) => { const a = (k - 0.5) * Math.PI / 6 - Math.PI / 2; return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`; }; const a = i * Math.PI / 6 - Math.PI / 2; return `<path d="M${p(i, 24)}L${p(i, 55)}A55 55 0 0 1 ${p(i + 1, 55)}L${p(i + 1, 24)}A24 24 0 0 0 ${p(i, 24)}z" ${i < van ? `fill="${tono(i)}" stroke="#fff" stroke-width="2"` : falta}/>${letra(t, 40 * Math.cos(a), 40 * Math.sin(a) + 4, i < van, '#fff', 10)}`; }).join('')}${corchea(-2, 0, 1.1, van >= n ? '#d99400' : '#c5b9d8')}</g>`;
  const e = document.createElement('div');
  e.className = 'piezas';
  e.innerHTML = `<svg viewBox="0 0 316 112" role="img" aria-label="${van} de ${n} piezas">${s}</svg>`;
  return e;
}

/** Moneda: una tecla blanca o una negra. */
export function tecla(negra = false) {
  const e = document.createElement('i');
  e.className = 'moneda';
  e.setAttribute('aria-hidden', 'true');
  e.innerHTML = `<svg viewBox="0 0 16 24"><rect x="1.500" y="1.500" width="13" height="21" rx="3.500" fill="${negra ? TINTA : '#fff'}" stroke="${TINTA}" stroke-width="2"/>${negra ? '<rect x="4.500" y="4" width="7" height="12" rx="2" fill="#6b5a88"/>' : '<path d="M4 18.500h8" stroke="#d6cbe5" stroke-width="2.500" stroke-linecap="round"/>'}</svg>`;
  return e;
}

export function dibujoGramola() {
  const e = document.createElement('div');
  e.className = 'gramola-dibujo';
  e.setAttribute('aria-hidden', 'true');
  const bolas = [[80, 118, 0], [104, 126, 1], [136, 124, 2], [161, 118, 3], [88, 96, 2], [120, 98, 0], [152, 96, 1], [104, 74, 3], [138, 72, 0]];
  const color = ['#2f9e7c', '#2f7fd6', '#8a4bd6', '#ffb800'];
  e.innerHTML = `<svg viewBox="0 0 240 300"><ellipse cx="120" cy="290" rx="92" ry="8" fill="#2a1a3e33"/><path d="M42 288V92a78 78 0 0 1 156 0v196z" fill="#d8431f"/><path d="M52 288V94a68 68 0 0 1 136 0v194" fill="none" stroke="#ffc533" stroke-width="5"/>
    <path d="M62 142V94a58 58 0 0 1 116 0v48z" fill="#2c2142"/><g class="bolas">${bolas.map(([x, y, c]) => `<g class="bola"><circle cx="${x}" cy="${y}" r="15" fill="#f7f2ff"/><path d="M${x - 15} ${y}a15 15 0 0 0 30 0z" fill="${color[c]}"/></g>`).join('')}</g><path d="M74 120V92a46 46 0 0 1 22-38" fill="none" stroke="#fff" opacity=".35" stroke-width="6" stroke-linecap="round"/>
    <rect x="58" y="150" width="124" height="40" rx="6" fill="#fff"/><path d="M75.700 150v40M93.400 150v40M111 150v40M128.900 150v40M146.600 150v40M164.300 150v40" stroke="#b9adc9" stroke-width="2"/><path d="M75.700 150v24M93.400 150v24M128.900 150v24M146.600 150v24M164.300 150v24" stroke="${TINTA}" stroke-width="10"/>
    <g class="perilla"><circle cx="82" cy="232" r="25" fill="#ffc533" stroke="#a87a00" stroke-width="4"/><rect x="75" y="210" width="14" height="44" rx="7" fill="#a87a00"/></g><path d="M120 278v-38a28 28 0 0 1 56 0v38z" fill="#2c2142" stroke="#ffc533" stroke-width="4"/></svg>`;
  return e;
}

// Qué tecla sonó, sin saber de antemano cuál esperar. El Oído solo confirma las que se le piden.

const LARGO = 4096;
/** Los graves se buscan con una de cada cuatro muestras: en una tablet modesta la cuenta completa toma 100 ms. */
const RALO = 4;
const guardar = (frecuencia: number) => LARGO + Math.ceil(frecuencia / 26) + RALO * 2;

/** Cuánto se parece `x` a sí mismo corrido `k` muestras, de 0 (igual) en adelante (YIN). */
function diferencias(x: Float32Array, n: number, mayor: number) {
  const d = new Float32Array(mayor + 1);
  let suma = 0;
  d[0] = 1;
  for (let k = 1; k <= mayor; k++) {
    let a = 0;
    for (let i = 0; i < n; i++) { const v = x[i] - x[i + k]; a += v * v; }
    suma += a;
    d[k] = suma ? (a * k) / suma : 1;
  }
  return d;
}

/** Tono de una nota suelta (60 es el Do central), o nada si no suena una nota clara. Usa los últimos 130 ms. */
export function tonoDe(audio: Float32Array, frecuencia: number): number | undefined {
  if (audio.length < guardar(frecuencia)) return;
  const x = audio.subarray(audio.length - guardar(frecuencia)), ralo = new Float32Array(Math.floor(x.length / RALO));
  for (let i = 0; i < ralo.length; i++) for (let j = 0; j < RALO; j++) ralo[i] += x[i * RALO + j] / RALO;
  // Agudos con todo el detalle; de ahí hacia abajo, ralo. El período aparece aunque el micrófono no alcance el grave.
  const menor = Math.floor(frecuencia / 4500), cambio = 24 * RALO;
  const fino = diferencias(x, 2048, cambio + 1), grueso = diferencias(ralo, LARGO / RALO, Math.ceil(frecuencia / RALO / 26));
  const puntos: { d: Float32Array; k: number; paso: number }[] = [];
  for (let k = menor; k < cambio; k++) puntos.push({ d: fino, k, paso: 1 });
  for (let k = cambio / RALO; k < grueso.length - 1; k++) puntos.push({ d: grueso, k, paso: RALO });
  let mejor = puntos[0];
  for (const p of puntos) if (p.d[p.k] < mejor.d[mejor.k]) mejor = p;
  if (mejor.d[mejor.k] > 0.35) return;
  // El primer valle casi tan hondo como el mejor: los siguientes son el mismo tono, octavas más abajo.
  mejor = puntos.find(({ d, k }) => d[k] < mejor.d[mejor.k] + 0.08 && d[k] <= d[k - 1] && d[k] <= d[k + 1]) ?? mejor;
  const { d, k, paso } = mejor, [a, b, c] = [d[k - 1], d[k], d[k + 1]], curva = a - 2 * b + c;
  return 69 + 12 * Math.log2(frecuencia / ((k + (curva > 0 ? (a - c) / (2 * curva) : 0)) * paso) / 440);
}

/** Avisa cada nota suelta que oye, una vez por ataque. `alPartir` se guarda desde el golpe: al reconocerla, lo pedido ya pudo cambiar. */
export function buscaTonos<T>(frecuencia: number, oye: (tono: number, partio: T | undefined) => void, alPartir?: () => T) {
  const guarda = new Float32Array(guardar(frecuencia));
  let partio: T | undefined;
  let ruido = 1e-3, antes = 0, faltan = -1, votos: number[] = [];
  return (bloque: Float32Array) => {
    guarda.copyWithin(0, bloque.length);
    guarda.set(bloque, guarda.length - bloque.length);
    const e = Math.sqrt(bloque.reduce((a, v) => a + v * v, 0) / bloque.length), ms = (bloque.length / frecuencia) * 1000;
    if (e < ruido * 2) ruido = Math.max(1e-5, ruido * 0.98 + e * 0.02);
    if (e > Math.max(ruido * 5, 0.0012) && e > antes * 1.5) { faltan = 330; votos = []; partio = alPartir?.(); }
    antes = Math.max(e, antes * 0.95);
    if (faltan < 0) return;
    const previo = faltan;
    faltan -= ms;
    // Tres miradas, ya con el golpe de la tecla afuera; valen si coinciden dos.
    if ([150, 75, 0].some(m => previo > m && faltan <= m)) {
      const t = tonoDe(guarda, frecuencia);
      if (t !== undefined && Math.abs(t - Math.round(t)) < 0.42) votos.push(Math.round(t));
      const van = votos.find((v, i) => votos.indexOf(v) < i);
      if (van !== undefined) { faltan = -1; oye(van, partio); }
    }
  };
}

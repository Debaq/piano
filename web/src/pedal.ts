// Pedal: mira si el pie cambia después de la mano. Orienta; no toca el puntaje.

/** `justo`: soltó con el acorde nuevo. `mezcla`: siguió pisado. `hueco`: soltó antes de llegar. */
export type Cambio = 'justo' | 'mezcla' | 'hueco';
export type Cuenta = Record<Cambio, number>;

/** Segundos después del acorde para soltar, y los que puede adelantarse sin que se oiga un hueco. */
const PLAZO = 0.6, ANTES = 0.12;

export class JuezPedal {
  cuenta: Cuenta = { justo: 0, mezcla: 0, hueco: 0 };
  private bajo = false;
  private piso = -99;
  private solto = -99;
  private acorde = -99;
  /** Acorde nuevo con el pedal todavía pisado: falta ver si lo suelta. */
  private espera = false;

  private anotar(c: Cambio) {
    this.cuenta[c]++;
    return c;
  }
  /** El pie se movió. */
  pisar(bajo: boolean, t: number): Cambio | undefined {
    if (bajo === this.bajo) return;
    this.bajo = bajo;
    if (bajo) { this.piso = t; return; }
    this.solto = t;
    if (!this.espera) return;
    this.espera = false;
    return this.anotar(t - this.acorde <= PLAZO ? 'justo' : 'mezcla');
  }
  /** Primera nota de un compás. `cambia`: trae otra armonía. `ligada`: queda otra tecla apretada, así que no hay hueco. */
  compas(t: number, cambia: boolean, ligada: boolean): Cambio | undefined {
    const previo = this.acorde;
    this.acorde = t;
    this.espera = false;
    if (previo < 0 || !cambia) return;
    // Pisado de nuevo justo antes: no se sabe qué alcanzó a quedar sonando.
    if (this.bajo) { this.espera = t - this.piso > PLAZO; return; }
    if (this.solto - previo <= PLAZO) return; // soltó con el acorde anterior y no volvió a pisar
    if (t - this.solto <= ANTES) return this.anotar('justo');
    if (!ligada) return this.anotar('hueco');
  }
  /** Se llama en cada cuadro: avisa cuando se pasó el plazo. */
  revisar(t: number): Cambio | undefined {
    if (!this.espera || t - this.acorde <= PLAZO) return;
    this.espera = false;
    return this.anotar('mezcla');
  }
}

/** Compases que traen alguna nota que el anterior no tenía. `notas`: [tono, inicio, duración, mano]. */
export function cambiosDeArmonia(notas: Float64Array, compases: Float64Array): boolean[] {
  const de = Array.from(compases, () => new Set<number>());
  for (let i = 0; i < notas.length; i += 4) {
    const k = compases.findLastIndex(c => c <= notas[i + 1] + 0.01);
    if (k >= 0) de[k].add(notas[i] % 12);
  }
  return de.map((x, k) => k > 0 && [...x].some(t => !de[k - 1].has(t)));
}

export const AVISO: Record<Cambio, string> = { justo: '¡Justo!', mezcla: 'Suelta y pisa', hueco: 'Espera a la mano' };

/** Lo que se dice al final. Vacío si no usó el pedal. */
export function resumenPedal(c?: Cuenta): string {
  const total = c ? c.justo + c.mezcla + c.hueco : 0;
  if (!c || !total) return '';
  if (c.justo === total) return ` Pedal: ${total === 1 ? 'el cambio salió a tiempo' : `los ${total} cambios, a tiempo`}.`;
  const consejo = c.hueco > c.mezcla ? 'Suelta recién cuando suene el acorde nuevo.' : 'Apenas suene el acorde nuevo, arriba y abajo.';
  return ` Pedal: ${c.justo ? `${c.justo} de ${total} cambios a tiempo. ` : ''}${consejo}`;
}

// Mantiene la pantalla encendida mientras se toca. El navegador la suelta al salir de la app; al volver se pide de nuevo.
let quiere = false, pidiendo = false;
let luz: WakeLockSentinel | undefined;

async function pedir() {
  if (!quiere || luz || pidiendo || document.hidden) return;
  pidiendo = true;
  const l = await navigator.wakeLock?.request('screen').catch(() => undefined);
  pidiendo = false;
  if (!l) return;
  if (!quiere) return void l.release();
  luz = l;
  l.onrelease = () => { if (luz === l) luz = undefined; };
}
export function despierta(si: boolean) {
  quiere = si;
  if (si) return void pedir();
  void luz?.release();
  luz = undefined;
}
document.addEventListener('visibilitychange', () => void pedir());

/** Segundos sin tocar nada: desde aquí no se cuentan como práctica, y desde aquí se deja apagar la pantalla. */
export const QUIETO = 60, DORMIDO = 180;

// El service worker nuevo toma el control apenas se instala; aquí se busca y se recarga la página cuando no molesta.
const CADA = 30 * 60_000;
let pendiente = false;
let ocupado = () => false;
let donde = () => '';

/** Sección en que estaba si la página acaba de recargarse por una versión nueva. */
export function trasActualizar() {
  const s = sessionStorage.getItem('volver-a');
  sessionStorage.removeItem('volver-a');
  return s;
}

/** Recarga si hay versión nueva y nadie está tocando ni escribiendo. */
function actualizarSiSePuede() {
  if (!pendiente || ocupado() || document.activeElement instanceof HTMLInputElement) return;
  pendiente = false;
  sessionStorage.setItem('volver-a', donde());
  location.reload();
}

export async function vigilarVersion(estaOcupado: () => boolean, seccion: () => string) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  ocupado = estaOcupado;
  donde = seccion;
  // En la primera visita también cambia el control, pero no hay nada que recargar.
  let habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    pendiente = habia;
    habia = true;
    actualizarSiSePuede();
  });
  setInterval(actualizarSiSePuede, 2000); // si estaba tocando, espera a que termine
  const r = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
  const buscar = () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); }; // sin internet, a la próxima
  document.addEventListener('visibilitychange', buscar);
  addEventListener('online', buscar);
  setInterval(buscar, CADA);
}

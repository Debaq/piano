// Recordatorio diario para practicar. Sin servidor: el navegador avisa donde se puede (`public/aviso.js`) y el calendario, en todos.
import { hoy, minutosHoy } from './guardado';

interface Estado { hora: string; practico?: string; avisado?: string }
interface Periodica { register(tag: string, o: { minInterval: number }): Promise<void>; unregister(tag: string): Promise<void> }
const NOMBRE = './recordatorio.json';
const HAY = 'caches' in window && 'serviceWorker' in navigator;

async function leerEstado(): Promise<Estado> {
  const r = HAY ? await (await caches.open('recordatorio')).match(NOMBRE) : undefined;
  return r ? r.json() : { hora: '' };
}
const escribir = async (e: Estado) => (await caches.open('recordatorio')).put(NOMBRE, new Response(JSON.stringify(e)));

export const horaRecordatorio = async () => (await leerEstado()).hora;
/** Si este navegador puede avisar con la app cerrada: hoy, Chrome en Android y computador, con la app instalada. */
export const puedeAvisar = () => HAY && 'Notification' in window && 'PeriodicSyncManager' in window;
const periodica = async () => ((await navigator.serviceWorker.getRegistration()) as unknown as { periodicSync?: Periodica } | undefined)?.periodicSync;

/** Enciende los avisos. Devuelve lo que faltó, si no se pudo. */
export async function encenderAviso(hora: string): Promise<'' | 'permiso' | 'instalar'> {
  if (await Notification.requestPermission() !== 'granted') return 'permiso';
  try {
    const p = await periodica();
    if (!p) return 'instalar';
    await p.register('practica', { minInterval: 6 * 3600_000 });
  } catch { return 'instalar'; }
  await escribir({ ...(await leerEstado()), hora });
  return '';
}
export async function apagarAviso() {
  await (await periodica())?.unregister('practica').catch(() => {});
  await escribir({ ...(await leerEstado()), hora: '' });
}
/** Que no avise a quien ya practicó hoy. */
export async function anotarPractica() {
  if (!HAY || minutosHoy() <= 0) return;
  const e = await leerEstado();
  if (e.hora && e.practico !== hoy()) await escribir({ ...e, practico: hoy() });
}

/** Un evento diario de 15 minutos con alarma, en el formato que abren todos los calendarios. */
export function calendario(hora: string, enlace: string, ahora = new Date()) {
  const dos = (n: number) => String(n).padStart(2, '0');
  const [h, m] = hora.split(':').map(Number);
  const inicio = new Date(ahora);
  inicio.setHours(h, m, 0, 0);
  if (inicio <= ahora) inicio.setDate(inicio.getDate() + 1);
  const local = `${inicio.getFullYear()}${dos(inicio.getMonth() + 1)}${dos(inicio.getDate())}T${dos(h)}${dos(m)}00`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Debaq//Piano//ES', 'BEGIN:VEVENT', 'UID:practica-piano@debaq.github.io',
    `DTSTAMP:${ahora.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${local}`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY',
    'SUMMARY:Un ratito de piano', `URL:${enlace}`, `DESCRIPTION:${enlace}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Un ratito de piano', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

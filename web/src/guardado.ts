// Ajustes y avance de cada persona en localStorage; archivos MIDI del usuario en IndexedDB.
export interface Importada { id: string; nombre: string; bytes: Uint8Array }

export const PIANOS: [number, number, number][] = [
  [25, 48, 72], [32, 53, 84], [37, 48, 84], [49, 36, 84], [61, 36, 96], [76, 28, 103], [88, 21, 108],
];

const leerDe = <T>(clave: string, base: T): T => {
  const v = localStorage.getItem(clave);
  // Casi todo lo que se pregunta al abrir aún no existe: pasar por el error demoraba el arranque hasta 10 s en un teléfono.
  if (v === null) return base;
  try { return JSON.parse(v) as T; } catch { return base; }
};

// ---------- Quién toca ----------

/** El primero guarda sin prefijo; los demás, con el suyo. */
export interface Usuario { id: string; nombre: string; color: string }
const COLORES = ['#d8431f', '#4f49cf', '#0b7f6d', '#b3246b', '#1f63b8', '#7a35a8'];
export const usuarios = leerDe<Usuario[]>('usuarios', [{ id: '', nombre: '', color: COLORES[0] }]);
export const usuario = usuarios.find(u => u.id === leerDe('usuario', '')) ?? usuarios[0];
const guardarUsuarios = () => localStorage.setItem('usuarios', JSON.stringify(usuarios));
const mia = (clave: string, id = usuario.id) => (id ? `${id}|${clave}` : clave);
const deOtros = /^u\w+\|/;
/** Lo que se guarda de cada persona. El sitio comparte almacenamiento con otras páginas: lo demás no se toca. */
export const ES_MIA = /^(ajustes|abiertas|medallas|escenas|laminas|glosario|saltadas|compras|gramola|puesto|metas|dias|diario|repaso|retos|juegos|lectura|nivelacion|medias|marca:dedos:[12]|(leccion|mejor|ruta|manos):.+)$/;
export const clavesDe = (u: Usuario) => Object.keys(localStorage).filter(k => (u.id ? k.startsWith(`${u.id}|`) : true)).map(k => (u.id ? k.slice(u.id.length + 1) : k)).filter(k => ES_MIA.test(k));

export function nombrar(u: Usuario, nombre: string) { u.nombre = nombre; guardarUsuarios(); }
/** Cambia de persona: la app parte de nuevo con su avance. */
export function cambiarA(u: Usuario) {
  localStorage.setItem('usuario', JSON.stringify(u.id));
  sessionStorage.setItem('elegido', '1');
  location.reload();
}
export function agregarUsuario(nombre: string, color?: string): Usuario {
  let n = Date.now();
  while (usuarios.some(u => u.id === `u${n.toString(36)}`)) n++;
  const libre = (c?: string) => c && !usuarios.some(x => x.color === c);
  const u = { id: `u${n.toString(36)}`, nombre, color: libre(color) ? color! : COLORES.find(libre) ?? COLORES[usuarios.length % COLORES.length] };
  usuarios.push(u);
  guardarUsuarios();
  return u;
}
export const crearUsuario = (nombre: string) => cambiarA(agregarUsuario(nombre));
export function borrarUsuario(u: Usuario) {
  if (usuarios.length < 2) return;
  guardarAjustes();
  for (const k of clavesDe(u)) localStorage.removeItem(mia(k, u.id));
  usuarios.splice(usuarios.indexOf(u), 1);
  guardarUsuarios();
  if (u === usuario) cambiarA(usuarios[0]);
}

export const guardar = (clave: string, v: unknown) => localStorage.setItem(mia(clave), JSON.stringify(v));
export const leer = <T>(clave: string, base: T): T => leerDe(mia(clave), base);

/** Lo guardado por otra persona de este aparato. */
export const leerDeUsuario = <T>(u: Usuario, clave: string, base: T): T => leerDe(mia(clave, u.id), base);
export const guardarDeUsuario = (u: Usuario, clave: string, v: unknown) => localStorage.setItem(mia(clave, u.id), JSON.stringify(v));

/** Del piano y del aparato: valen para todos. */
const DE_EQUIPO = ['grave', 'agudo', 'pianoElegido', 'entrada', 'perfil', 'oido', 'volumen', 'eco', 'parejo', 'avisoSilencio', 'pedal'];
export const soloEquipo = (a: object) => Object.fromEntries(Object.entries(a).filter(([k]) => DE_EQUIPO.includes(k)));

export const ajustes = {
  avisoSilencio: true, cifrado: false,
  nivel: '' as '' | 'cero' | 'algo' | 'lee', parejo: true, avisoFuerza: true,
  grave: 36, agudo: 96, pianoElegido: false, pianoCompleto: false,
  eco: false, nombres: true, dedos: true, metronomo: false,
  entrada: ('requestMIDIAccess' in navigator ? 'midi' : 'microfono') as 'midi' | 'microfono', perfil: [] as number[],
  /** Si el piano tiene pedal. Vacío: todavía no se le pregunta. */
  pedal: '' as '' | 'si' | 'no',
  /** Los personajes leen en voz alta lo que dicen. */
  hablan: false,
  oido: 'clasico' as 'clasico' | 'avanzado',
  volumen: 0.8, vista: 'partitura' as 'partitura' | 'cascada', meta: 10,
  ...leer('ajustes', {}), ...soloEquipo(leerDe('equipo', leerDe('ajustes', {}))),
};
export function guardarAjustes() {
  guardar('ajustes', ajustes);
  localStorage.setItem('equipo', JSON.stringify(soloEquipo(ajustes)));
}

/** Mejor puntaje de una canción por mano (1 derecha, 2 izquierda, 3 ambas), o -1. */
export const mejor = (id: string, manos: number) => leer<number>(`mejor:${id}:${manos}`, manos === 3 ? leer(`mejor:${id}`, -1) : -1);
export const mejorLeccion = (id: string) => leer<number>(`leccion:${id}`, -1);
const subir = (clave: string, antes: number, p: number) => { if (p > antes) guardar(clave, p); };
export const anotar = (id: string, manos: number, p: number) => subir(`mejor:${id}:${manos}`, mejor(id, manos), p);
export const anotarLeccion = (id: string, p: number) => subir(`leccion:${id}`, mejorLeccion(id), p);
export const estrellas = (p: number) => (p >= 95 ? 3 : p >= 80 ? 2 : p >= 50 ? 1 : 0);
export const dibujoEstrellas = (p: number) => '★'.repeat(estrellas(p)) + '☆'.repeat(3 - estrellas(p));

/** Puntaje de cada paso de la ruta de una canción. */
export const pasoRuta = (id: string, paso: string) => leer<Record<string, number>>(`ruta:${id}`, {})[paso] ?? -1;
export function anotarPaso(id: string, paso: string, p: number) {
  const r = leer<Record<string, number>>(`ruta:${id}`, {});
  if (p > (r[paso] ?? -1)) guardar(`ruta:${id}`, { ...r, [paso]: p });
}

/** Notas que el alumno pasó a la otra mano, por su posición en el archivo. */
export const manosCorregidas = (id: string) => leer<number[]>(`manos:${id}`, []);
export function corregirMano(id: string, i: number) {
  const m = manosCorregidas(id);
  guardar(`manos:${id}`, m.includes(i) ? m.filter(x => x !== i) : [...m, i]);
}

// ---------- Tiempo de práctica ----------

const dia = (atras = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - atras);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
export const hoy = () => dia();
export const fechaHace = dia;

/** Lo logrado cada día, para el resumen de la semana. */
export interface Apunte { fecha: string; tipo: 'leccion' | 'cancion' | 'repaso' | 'reto'; id: string; nombre: string; antes: number; ahora: number }
/** Una línea por día y cosa. En los repasos se suman los compases; en lo demás vale el mejor resultado. */
export function apuntar(tipo: Apunte['tipo'], id: string, nombre: string, antes: number, ahora: number) {
  const guardan = new Set(Array.from({ length: 35 }, (_, i) => dia(i)));
  const diario = leer<Apunte[]>('diario', []).filter(a => guardan.has(a.fecha));
  const a = diario.find(x => x.fecha === dia() && x.tipo === tipo && x.id === id);
  if (a) a.ahora = tipo === 'repaso' ? a.ahora + ahora : Math.max(a.ahora, ahora);
  else diario.push({ fecha: dia(), tipo, id, nombre, antes, ahora });
  guardar('diario', diario);
}
const dias = leer<Record<string, number>>('dias', {});
export function sumarPractica(segundos: number) {
  dias[dia()] = (dias[dia()] ?? 0) + segundos;
  guardar('dias', dias);
  if (dias[dia()] >= ajustes.meta * 60 && !metas.includes(dia())) guardar('metas', (metas.push(dia()), metas));
}
const metas = leer<string[]>('metas', []);
export const minutosTotales = () => Math.floor(Object.values(dias).reduce((a, s) => a + s, 0) / 60);
/** Días desde la última vez que tocó, sin contar hoy; 0 si nunca lo hizo. */
export function diasSinTocar() {
  if (!diasPracticados()) return 0;
  let n = 0;
  while (n < 400 && (dias[dia(n)] ?? 0) < 60) n++;
  return n;
}
/** Días con al menos un minuto de práctica. */
export const diasPracticados = () => Object.values(dias).filter(s => s >= 60).length;
/** Días en que cumpliste la meta. Cada uno vale una estrella. */
export const metasCumplidas = () => metas.length;
export const minutosHoy = () => Math.floor((dias[dia()] ?? 0) / 60);
export const COMODIN_CADA = 5, COMODINES_MAX = 2;
/**
 * Días seguidos con al menos un minuto; hoy cuenta si ya practicaste.
 * Cada cinco días de práctica se gana un comodín, que cubre solo un día sin tocar.
 * Una ausencia más larga que los comodines corta la racha, pero no los gasta.
 * `sed`: cuánto se marchitó la planta, de 0 a 3. Sube con cada día sin tocar que no cubre un comodín y baja uno con cada día de práctica.
 */
export function rachaDias() {
  const r = { dias: 0, mejor: 0, comodines: 0, faltan: COMODIN_CADA, usados: 0, sed: 0 };
  let hueco = 0;
  const secar = () => { r.dias = 0; r.sed = Math.min(3, r.sed + hueco - r.comodines); };
  const con = Object.keys(dias).filter(k => dias[k] >= 60);
  if (!con.length) return r;
  const primero = Math.min(...con.map(k => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d, 12).getTime(); }));
  for (let n = Math.max(0, Math.round((new Date().setHours(12, 0, 0, 0) - primero) / 864e5)); n >= 0; n--) {
    if ((dias[dia(n)] ?? 0) < 60) { if (n) hueco++; continue; }
    if (hueco > r.comodines) secar();
    else r.comodines -= hueco;
    hueco = 0;
    r.sed = Math.max(0, r.sed - 1);
    r.mejor = Math.max(r.mejor, ++r.dias);
    if (!--r.faltan) { r.faltan = COMODIN_CADA; r.comodines = Math.min(COMODINES_MAX, r.comodines + 1); }
  }
  // Los días sin tocar hasta ayer: si alcanzan los comodines, la racha sigue viva.
  if (hueco > r.comodines) secar();
  else { r.comodines -= hueco; r.usados = hueco; }
  return r;
}

// ---------- Archivos ----------

function pedir<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((bien, mal) => {
    const abrir = indexedDB.open('piano', 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore('midis', { keyPath: 'id' });
    abrir.onerror = () => mal(abrir.error);
    abrir.onsuccess = () => {
      const tx = abrir.result.transaction('midis', modo);
      const r = f(tx.objectStore('midis'));
      tx.oncomplete = () => { abrir.result.close(); bien(r.result); };
      tx.onerror = tx.onabort = () => { abrir.result.close(); mal(tx.error); };
    };
  });
}

export const importadas = () => pedir<Importada[]>('readonly', s => s.getAll());
export const importar = (c: Importada) => pedir('readwrite', s => s.put(c));
export async function quitar(id: string) {
  await pedir('readwrite', s => s.delete(id));
  const sobran = ['ruta', 'manos', 'mejor'].map(x => `${x}:${id}`);
  for (const k of Object.keys(localStorage)) if (sobran.some(x => k.replace(deOtros, '').startsWith(x))) localStorage.removeItem(k);
}

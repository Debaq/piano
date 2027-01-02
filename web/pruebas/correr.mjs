// npm run pruebas [app juegos …]: robots que usan la app. `npm run pruebas cambios`: solo lo que toca lo que cambió. Requiere la app compilada, Chromium y ffmpeg.
// Van de a dos para no llenar la memoria (JUNTAS=1, de a una); el Oído avanzado, solo, porque mide tiempos.
import { execFileSync, spawn } from 'node:child_process';
import { openSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHROMIUM, DEV, SALIDA, SITIO } from './base.mjs';

const web = fileURLToPath(new URL('..', import.meta.url));
/** Archivo, casos y variables. */
const TANDAS = [
  ['lecciones'], ['melodias'],
  ['app', 'micBien,micMal,entrenar'], ['app', 'leccion,ruta,usuarios'], ['app', 'mano,piano,importar'], ['app', 'niveles,premios'], ['app', 'respaldo,semana'], ['app', 'iphone,cifrado,repaso'],
  ['app', 'todas', { K: '0' }], ['app', 'todas', { K: '1' }], ['app', 'todas', { K: '2' }],
  ['actividades', 'tempo,palmas,firmes,reto'], ['actividades', 'voz,vozCerca,vozCuesta'], ['actividades', 'apurado,facil'], ['actividades', 'dictado,dictadoMal,dictadoMic'], ['telefono'], ['pedal'], ['partituras'], ['estilo', 'color,metronomo,titulo'], ['estilo', 'acompana,cel'], ['oir', 'micro,pantalla,capsula'], ['oir', 'oye,regalo,avisos'], ['sonido', 'primero,temprano,trabado,dormido'], ['sonido', 'manos'], ['versiones', 'facil,cuesta'], ['versiones', 'desafio,compra,pobre'], ['camino'], ['tienda'], ['rachas'], ['apariencia', 'practica,sonidos,tienda'],
  ['juegos', 'dedos,tarde,mitad,nada'], ['juegos', 'piano,todas'], ['juegos', 'lector,atrapa,eco'], ['juegos', 'memorice,cuerda,sorpresa'],
  ['lectura', 'sala,distancia,acorde'], ['lectura', 'escribir,signos,respaldo'], ['lectura', 'primera,adelante'], ['lectura', 'sinparar,callado'],
  ['traspaso', 'pasa'], ['traspaso', 'junta,sinCamara'], ['traspaso', 'canciones'], ['traspaso', 'cierra'],
  ['laminas', 'tablet'], ['laminas', 'celular'], ['laminas', 'estrena,ritmo'], ['laminas', 'acostado,crece'], ['laminas', 'parejo,tarde'],
  ['nivel', 'primero,tope'], ['nivel', 'sube'], ['nivel', 'falla'], ['nivel', 'destiempo'], ['nivel', 'medias,canciones,respaldo'],
  ['toma', 'cable,sale'], ['toma', 'microfono'],
  ['bordes', 'isla,muesca,android'], ['bordes', 'islaAcostado,muescaAcostado,androidAcostado'],
  ['evaluacion', 'cerca,cable'], ['evaluacion', 'graba,grabaMic,gira,atasco'], ['evaluacion', 'octava,leccion,lejos'], ['imprevistos', 'fuentes,aviso,reto'], ['imprevistos', 'repaso,cable'], ['imprevistos', 'quieto'], ['imprevistos', 'quietoActividad'], ['imprevistos', 'pegado,enredo,acomoda,vuelve,arranque'],
];
const SOLAS = [['oido-avanzado', 'todo'], ['oido-avanzado', 'corte,malas,danada,cancelar'], ['oido-avanzado', 'lento,perdida,detecta']];
/** Qué archivo de pruebas mira cada parte de la app. */
const MIRA = [
  [/style|index\.html/, 'bordes', 'apariencia'], [/laminas|mejorar/, 'laminas'], [/nivelacion/, 'nivel'], [/juegos/, 'juegos'], [/actividades/, 'actividades', 'juegos'], [/lectura|repaso/, 'lectura'], [/oido|microfono|captura/, 'oido-avanzado', 'evaluacion', 'oir', 'toma'],
  [/evaluacion|grabar|altura|mi-teclado/, 'evaluacion'], [/tienda|apariencia|coleccion/, 'tienda', 'apariencia'], [/traspaso|respaldo|cuadros/, 'traspaso'], [/recordatorio|resumen|guardado|coleccion/, 'rachas'], [/pedal/, 'pedal'], [/versiones|catalogo/, 'versiones', 'lecciones'],
  [/partitura|vista\.ts|canciones\/|motor\//, 'partituras', 'estilo', 'pedal'], [/toma/, 'toma'], [/practica|midi/, 'nivel', 'pedal', 'imprevistos', 'toma'], [/audio|vigilia/, 'sonido', 'imprevistos', 'toma'], [/camino|lecciones\//, 'lecciones', 'melodias'], [/retos|premios/, 'rachas', 'actividades'],
];
/** Siempre: que la app abra, se recorra y quepa en un celular. */
const BASICAS = ['camino', 'telefono', 'oir'];
/** `cambios [desde]`: solo lo que mira los archivos que cambiaron desde esa versión, o desde lo publicado. */
function segunCambios(desde = 'origin/main') {
  const git = (...a) => execFileSync('git', a, { cwd: web, encoding: 'utf8' }).split('\n').filter(Boolean);
  let archivos;
  try { archivos = [...git('diff', '--name-only', desde, '--', ':/'), ...git('ls-files', '--others', '--exclude-standard', ':/')]; } catch { console.log(`No encuentro la versión «${desde}»: van todas`); return []; }
  const toca = new Set(BASICAS);
  for (const a of archivos) {
    const propia = /pruebas\/([a-z-]+)\.mjs$/.exec(a)?.[1];
    // Lo que usan todas las pruebas se comprueba con todas.
    if (['base', 'sin-laminas', 'audios'].includes(propia)) return [];
    if (propia) toca.add(propia); else for (const [r, ...t] of MIRA) if (r.test(a)) t.forEach(x => toca.add(x));
  }
  console.log(`Cambiaron ${archivos.length} archivos: van ${[...toca].join(', ')}`);
  return [...toca];
}
const pide = process.argv[2] === 'cambios' ? segunCambios(process.argv[3]) : process.argv.slice(2), van = t => !pide.length || pide.includes(t[0]);
if (!existsSync(web + 'dist/index.html')) throw new Error('Falta compilar: npm run build');
if (!existsSync(CHROMIUM)) throw new Error(`No está ${CHROMIUM}: indica otro con la variable CHROMIUM`);

const nodo = (args, env = {}, stdio = 'ignore') => spawn(process.execPath, args, { cwd: web, env: { ...process.env, ...env }, stdio });
let fallas = 0;
/** Las que fallan se repiten una vez, a solas: si ahí pasan, dependen de la carga del equipo y no de la app. */
const repetir = [];
const correr = ([archivo, casos, env], otra = false) => new Promise(listo => {
  const inicio = Date.now(), p = nodo(['--no-warnings', '--import', './pruebas/sin-laminas.mjs', `pruebas/${archivo}.mjs`, ...(casos ? [casos] : [])], env, 'pipe');
  let texto = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', d => { texto += d; });
  const tope = setTimeout(() => { texto += '\nFALLA pasó de cuatro minutos\n'; p.kill(); }, 240000);
  p.on('close', codigo => {
    clearTimeout(tope);
    const nombre = [archivo, casos, env?.K].filter(Boolean).join(' '), malas = texto.split('\n').filter(l => l.startsWith('FALLA'));
    const mal = codigo !== 0 || malas.length > 0;
    if (mal) otra ? fallas++ : repetir.push([archivo, casos, env]);
    writeFileSync(`${SALIDA}${nombre.replace(/[ ,]/g, '-')}${otra ? '-2' : ''}.log`, texto);
    console.log(`${mal ? 'FALLA' : otra ? 'inestable' : 'ok   '} ${nombre}${otra ? ', a solas' : ''}: ${(texto.match(/^ok/gm) ?? []).length} bien, ${Math.round((Date.now() - inicio) / 1000)} s`);
    for (const l of malas.length ? malas : mal ? [texto.trim().slice(-600)] : []) console.log(`      ${l.slice(0, 300)}`);
    listo();
  });
});
const registro = openSync(SALIDA + 'servidores.log', 'w');
const servidores = [['preview', '--port', '4179'], ['--port', '4183']].map(a => nodo(['node_modules/vite/bin/vite.js', ...a, '--strictPort'], {}, ['ignore', registro, registro]));
for (const [i, s] of servidores.entries()) s.on('exit', (codigo, senal) => { if (!s.killed) console.log(`FALLA se cayó el servidor de ${[SITIO, DEV][i]} (${senal ?? codigo}); ver pruebas/salida/servidores.log`); });
try {
  for (const [i, u] of [SITIO, DEV].entries()) for (let k = 0; ; k++) {
    if (servidores[i].exitCode !== null || k > 100) throw new Error(`No partió el servidor de ${u}`);
    if (await fetch(u).then(r => r.ok, () => false)) break;
    await new Promise(r => setTimeout(r, 200));
  }
  await new Promise((si, no) => nodo(['pruebas/audios.mjs'], {}, 'inherit').on('close', c => (c ? no(new Error('No se crearon los audios')) : si())));
  const cola = TANDAS.filter(van);
  await Promise.all(Array.from({ length: Number(process.env.JUNTAS ?? 2) }, async () => { while (cola.length) await correr(cola.shift()); }));
  for (const t of SOLAS.filter(van)) await correr(t);
  for (const t of repetir) await correr(t, true);
} finally { servidores.forEach(s => s.kill()); }
console.log(fallas ? `${fallas} con fallas; detalle en pruebas/salida` : repetir.length ? `Bien, pero ${repetir.length} pasaron recién a la segunda` : 'Todo bien');
process.exitCode = fallas ? 1 : 0;

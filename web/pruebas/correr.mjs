// npm run pruebas [app juegos …]: robots que usan la app. Requiere la app compilada, Chromium y ffmpeg.
// Van de a dos para no llenar la memoria; el Oído avanzado, solo, porque mide tiempos.
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CHROMIUM, DEV, SALIDA, SITIO } from './base.mjs';

const web = fileURLToPath(new URL('..', import.meta.url));
/** Archivo, casos y variables. */
const TANDAS = [
  ['lecciones'], ['melodias'],
  ['app', 'micBien,micMal,entrenar'], ['app', 'leccion,ruta,usuarios'], ['app', 'mano,piano,importar'], ['app', 'niveles,premios'], ['app', 'respaldo,semana'], ['app', 'iphone,cifrado,repaso'],
  ['app', 'todas', { K: '0' }], ['app', 'todas', { K: '1' }], ['app', 'todas', { K: '2' }],
  ['actividades', 'tempo,palmas,voz,firmes,reto'], ['actividades', 'dictado,dictadoMal,dictadoMic'], ['telefono'], ['pedal'], ['camino'], ['tienda'], ['rachas'], ['apariencia', 'practica,sonidos,tienda'],
  ['juegos', 'dedos,tarde,mitad,nada'], ['juegos', 'piano,todas'], ['juegos', 'lector,atrapa,eco'], ['juegos', 'memorice,cuerda,sorpresa'],
  ['lectura', 'sala,distancia,acorde'], ['lectura', 'escribir,signos,respaldo'], ['lectura', 'primera,adelante'],
];
const SOLAS = [['oido-avanzado', 'todo'], ['oido-avanzado', 'malas,danada,cancelar'], ['oido-avanzado', 'lento,perdida,detecta']];
const pide = process.argv.slice(2), van = t => !pide.length || pide.includes(t[0]);
if (!existsSync(web + 'dist/index.html')) throw new Error('Falta compilar: npm run build');
if (!existsSync(CHROMIUM)) throw new Error(`No está ${CHROMIUM}: indica otro con la variable CHROMIUM`);

const nodo = (args, env = {}, stdio = 'ignore') => spawn(process.execPath, args, { cwd: web, env: { ...process.env, ...env }, stdio });
let fallas = 0;
const correr = ([archivo, casos, env]) => new Promise(listo => {
  const inicio = Date.now(), p = nodo(['--no-warnings', `pruebas/${archivo}.mjs`, ...(casos ? [casos] : [])], env, 'pipe');
  let texto = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', d => { texto += d; });
  const tope = setTimeout(() => { texto += '\nFALLA pasó de dos minutos\n'; p.kill(); }, 120000);
  p.on('close', codigo => {
    clearTimeout(tope);
    const nombre = [archivo, casos, env?.K].filter(Boolean).join(' '), malas = texto.split('\n').filter(l => l.startsWith('FALLA'));
    const mal = codigo !== 0 || malas.length > 0;
    if (mal) fallas++;
    writeFileSync(`${SALIDA}${nombre.replace(/[ ,]/g, '-')}.log`, texto);
    console.log(`${mal ? 'FALLA' : 'ok   '} ${nombre}: ${(texto.match(/^ok/gm) ?? []).length} bien, ${Math.round((Date.now() - inicio) / 1000)} s`);
    for (const l of malas.length ? malas : mal ? [texto.trim().slice(-600)] : []) console.log(`      ${l.slice(0, 300)}`);
    listo();
  });
});
const servidores = [nodo(['node_modules/vite/bin/vite.js', 'preview', '--port', '4179', '--strictPort']), nodo(['node_modules/vite/bin/vite.js', '--port', '4183', '--strictPort'])];
try {
  for (const [i, u] of [SITIO, DEV].entries()) for (let k = 0; ; k++) {
    if (servidores[i].exitCode !== null || k > 100) throw new Error(`No partió el servidor de ${u}`);
    if (await fetch(u).then(r => r.ok, () => false)) break;
    await new Promise(r => setTimeout(r, 200));
  }
  await new Promise((si, no) => nodo(['pruebas/audios.mjs'], {}, 'inherit').on('close', c => (c ? no(new Error('No se crearon los audios')) : si())));
  const cola = TANDAS.filter(van);
  await Promise.all([0, 1].map(async () => { while (cola.length) await correr(cola.shift()); }));
  for (const t of SOLAS.filter(van)) await correr(t);
} finally { servidores.forEach(s => s.kill()); }
console.log(fallas ? `${fallas} con fallas; detalle en pruebas/salida` : 'Todo bien');
process.exitCode = fallas ? 1 : 0;

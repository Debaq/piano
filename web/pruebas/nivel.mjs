// Primer día, evaluación de nivel, lecciones a medias y pasos de las canciones.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { CHROMIUM, DEV, SALIDA, SITIO, SRC, camino, enPantalla } from './base.mjs';
const { LECCIONES, UNIDADES } = await camino();
const TODAS = [...readFileSync(SRC + 'catalogo.ts', 'utf8').matchAll(/^  p\('([\w-]+)'/gm)].map(m => m[1]);
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const ana = (nivel, mas = {}) => ({ usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ajustes: { nivel, pianoElegido: true, avisoFuerza: false, avisoSilencio: false }, novedades: '', ...mas });
async function abrir(n, previo = {}, w = 1180, alto = 820, sitio = SITIO) {
  const ctx = await nav.newContext({ viewport: { width: w, height: alto }, hasTouch: true }), p = await ctx.newPage();
  await enPantalla(p); p.setDefaultTimeout(9000);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  await p.addInitScript(v => {
    const i = { name: 'Piano USB', state: 'connected', onmidimessage: null };
    navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', i]]), onstatechange: null });
    window.midi = (...b) => i.onmidimessage({ data: new Uint8Array(b) });
    if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]);
  }, previo);
  await p.goto(sitio); await conecta(p);
  return p;
}
async function conecta(p) {
  await p.waitForSelector('.unidad');
  if (!(await p.textContent('#estado-midi')).includes('Piano USB')) await p.click('#estado-midi');
  await p.waitForFunction(() => document.querySelector('#estado-midi').textContent.includes('Piano USB'));
}
const foto = (p, n) => p.screenshot({ path: `${SALIDA}nivel-${n}.png` });
const lee = (p, k) => p.evaluate(k => JSON.parse(localStorage[k] ?? 'null'), k);
/** Toca lo que pide la partitura. Las notas se sacan con el mismo motor de la app. */
const motor = await import(SRC + 'wasm/motor.js');
await motor.default({ module_or_path: readFileSync(SRC + 'wasm/motor_bg.wasm') });
function grupos(id, hasta, desde = 0) {
  let m;
  for (const d of ['lecciones', 'canciones']) { try { m ??= motor.Motor.desde_texto(readFileSync(`${SRC}${d}/${id}.txt`, 'utf8')); } catch { /* es MIDI */ } }
  m ??= motor.Motor.desde_midi(readFileSync(`${SRC}canciones/${id}.mid`), 0);
  const n = m.notas(), c = m.compases(), r = new Map();
  for (let i = 0; i < n.length; i += 4) if (n[i + 1] >= c[desde] - 0.01 && n[i + 1] < c[hasta ?? c.length - 1] - 0.01) { const k = Math.round(n[i + 1] * 100); r.set(k, [...(r.get(k) ?? []), n[i]]); }
  return [...r].sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
function tiempos(id, hasta) {
  let m;
  for (const d of ['lecciones', 'canciones']) { try { m ??= motor.Motor.desde_texto(readFileSync(`${SRC}${d}/${id}.txt`, 'utf8')); } catch { /* es MIDI */ } }
  m ??= motor.Motor.desde_midi(readFileSync(`${SRC}canciones/${id}.mid`), 0);
  const n = m.notas(), c = m.compases(), notas = [];
  for (let i = 0; i < n.length; i += 4) if (n[i + 1] < c[hasta] - 0.01) notas.push([n[i + 1], n[i]]);
  return { notas, inicio: notas[0][0] };
}
const bien = async p => Number((await p.textContent('#cuenta')).split(' ')[0]) || 0;
async function toca(p, lista, { mal = false, lento = 0 } = {}) {
  await p.waitForSelector('#practica:not([hidden])'); await pausa(1300);
  for (const g of lista) {
    if (await p.isVisible('.final[open]')) break;
    const a = await bien(p);
    for (let k = 0; k < 60 && await bien(p) < a + g.length && !(await p.isVisible('.final[open]')); k++) { if (mal) await p.evaluate(t => { midi(0x90, t, 90); midi(0x80, t, 0); }, 61); await p.evaluate(g => g.forEach(t => { midi(0x90, t, 90); setTimeout(() => midi(0x80, t, 0), 40); }), g); await pausa(70); }
    if (lento) await pausa(lento);
  }
}
/** Toca con el ritmo escrito, un poco más lento que la prueba. `corre`: a destiempo. */
async function conPulso(p, id, hasta, { corre = false } = {}) {
  await p.waitForSelector('#practica:not([hidden])'); await pausa(2300);
  const { notas, inicio } = tiempos(id, hasta);
  await p.evaluate(v => { const t0 = performance.now(); return Promise.all(v.map(([t, tono]) => new Promise(r => setTimeout(() => { midi(0x90, tono, 90); setTimeout(() => midi(0x80, tono, 0), 60); r(); }, t * 1000 - (performance.now() - t0))))); },
    notas.map(([t, x], i) => [corre ? notas.slice(0, i + 1).filter((n, k) => k && n[0] > notas[k - 1][0] + 0.03).reduce((a, n, k) => a + [0.35, 1.1, 0.6, 1.5][k % 4], 0) : (t - inicio) / 0.72, x]));
}
const fin = p => p.waitForSelector('.final[open]', { timeout: 15000 });
const evaluar = async p => { await p.click('dialog button:has-text("Empezar")'); };

const casos = {
  async primero() {
    const p = await abrir('primero');
    await p.fill('.nombre', 'Ana'); await p.click('#pregunta button:has-text("Listo")'); await foto(p, 'pregunta');
    ok(await p.isVisible('#pregunta button:has-text("Evaluar mi nivel")'), 'al empezar se puede evaluar el nivel');
    await p.click('#pregunta button:has-text("Desde cero")'); await p.waitForSelector('dialog[open]'); await foto(p, 'directo');
    ok(/Teclas blancas/.test(await p.textContent('dialog h2')), 'nombre, nivel y a la primera lección, con su dibujo'); await p.click('dialog button:has-text("Saltar")'); await p.waitForSelector('dialog .con-mano');
    await p.click('dialog .principal'); await toca(p, grupos('do-central')); await fin(p); ok(true, 'toca la primera lección');
    await p.click('.final .acciones button >> nth=0'); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); await pausa(300);
    ok(/Muéstrame tu piano/.test(await p.textContent('#pregunta')), 'lo demás se pregunta después');
    ok(!(await p.locator('.reto, .lectura, .juegos').count()), 'el primer día no hay reto, lectura ni juegos');
    await p.evaluate(ids => ids.forEach(i => { localStorage['leccion:' + i] = 60; }), LECCIONES.slice(0, 3).map(l => l.id)); await p.reload(); await conecta(p);
    ok(await p.locator('.reto, .lectura, .juegos').count() === 3, 'llegan con tres lecciones');
  },
  async sube() {
    const p = await abrir('sube', { usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ajustes: { pianoElegido: true, avisoFuerza: false } });
    await p.click('#pregunta button:has-text("Evaluar mi nivel")'); await foto(p, 'evaluar'); await evaluar(p);
    await conPulso(p, 'claro-de-la-luna', 8); await fin(p); await foto(p, 'superada');
    ok(/Etapa 1 superada/.test(await p.textContent('.final')), 'pasa la etapa 1');
    await p.click('.final .principal'); await conPulso(p, 'mananitas', 8); await fin(p);
    ok(/Etapa 2 superada/.test(await p.textContent('.final')), 'pasa la etapa 2'); await p.click('.final button:has-text("Hasta aquí")'); await pausa(900); await foto(p, 'resultado');
    const dice = await p.textContent('.final'), n = await lee(p, 'nivelacion');
    ok(/Pasas a la etapa 3/.test(dice) && n.etapa === 2 && n.blancas === 140 && n.negras === 5, 'avanza y paga: ' + JSON.stringify(n));
    ok(/140/.test(await p.textContent('.gana-teclas')), 'muestra el paquete: ' + await p.textContent('.gana-teclas'));
    ok((await lee(p, 'ajustes')).nivel === 'lee', 'queda en leer partitura');
    await p.click('.final button:has-text("Ver el camino")'); await pausa(400); await foto(p, 'camino');
    const primera = UNIDADES.find(u => u.etapa === 3).lecciones[0].nombre;
    ok((await p.textContent('.continuar h2')) === primera, 'sigue en la etapa 3: ' + await p.textContent('.continuar h2'));
    const hechas = UNIDADES.filter(u => u.etapa === 1).flatMap(u => u.lecciones).length; ok((await p.textContent('.etapa .cuantas')) === `${hechas} de ${hechas}`, 'la etapa 1 queda completa');
    ok((await p.textContent('.oro')).replace(/\D/g, '') === '0', 'las estrellas siguen por ganar');
    await p.reload(); await conecta(p); ok((await p.textContent('.continuar h2')) === primera, 'se guarda');
    await p.click('#evaluar-nivel'); await evaluar(p); await pausa(600); ok(/etapa 3/.test(await p.textContent('#titulo')), 'otra evaluación parte donde va');
    await p.click('#volver'); await pausa(300); ok(!(await p.isVisible('dialog[open]')) && (await lee(p, 'nivelacion')).negras === 5, 'salir no cambia nada');
  },
  async falla() {
    const p = await abrir('falla', ana('algo'));
    await p.click('#menu [data-s=ajustes]'); await p.click('button:has-text("Evaluar mi nivel")'); await evaluar(p);
    await toca(p, grupos('mananitas', 8), { mal: true }); await fin(p); await foto(p, 'casi');
    ok(/Casi/.test(await p.textContent('.final')), 'con errores no pasa'); await p.click('.final .principal');
    await toca(p, grupos('mananitas', 8), { lento: 1700 }); await fin(p);
    ok(/Ya sé por dónde seguir/.test(await p.textContent('.final')) && !(await lee(p, 'nivelacion')), 'de a una tecla tampoco, y a la segunda termina'); ok((await lee(p, 'ajustes')).nivel === 'algo', 'el nivel elegido no baja');
  },
  async destiempo() {
    const p = await abrir('destiempo', ana('algo', { nivelacion: { etapa: 0, blancas: 0, negras: 0 } }));
    await p.click('#evaluar-nivel'); await evaluar(p); await pausa(300); const e = await p.textContent('#titulo');
    await conPulso(p, 'mananitas', 8, { corre: true }); await fin(p); await foto(p, 'destiempo');
    ok(/etapa 2/.test(e) && /Falta el ritmo/.test(await p.textContent('.final')) && (await lee(p, 'nivelacion')).etapa === 0, 'notas bien sin ritmo no convalida, y dice por qué');
  },
  async tope() {
    const p = await abrir('tope', ana('lee', { nivelacion: { etapa: 4, blancas: 360, negras: 14 } }));
    await p.click('#evaluar-nivel'); await evaluar(p); await conPulso(p, 'arabesca', 10); await fin(p); await pausa(600);
    ok(/Pasas a la etapa 6/.test(await p.textContent('.final')) && (await lee(p, 'nivelacion')).blancas === 500, 'la última evaluación deja en la etapa 6'); await p.click('.final button:has-text("Ver el camino")'); await pausa(300);
    ok(!(await p.locator('#evaluar-nivel').count()), 'ya no queda qué evaluar');
  },
  async medias() {
    const p = await abrir('medias', ana('cero', Object.fromEntries(LECCIONES.slice(0, 6).map(l => [`leccion:${l.id}`, 60]))));
    await p.click('.continuar .principal'); await p.click('dialog:not(.escena) .principal');
    await toca(p, grupos('corderito', 3)); await pausa(1800); await p.click('#volver'); await pausa(300); await foto(p, 'recado');
    ok(/Te guardé el lugar/.test(await p.textContent('.recado')) && (await lee(p, 'medias')).corderito === 3, 'al salir guarda el lugar: ' + await p.textContent('.recado'));
    await p.reload(); await conecta(p); await p.click('.continuar .principal'); await pausa(400); await foto(p, 'seguir');
    ok(await p.isVisible('dialog button:has-text("Desde el principio")'), 'se puede partir de nuevo'); await p.click('dialog button:has-text("Seguir en el compás 4")');
    await pausa(300); ok(/compases 4 a 8/.test(await p.textContent('#subtitulo')), 'sigue ahí: ' + await p.textContent('#subtitulo'));
    await toca(p, grupos('corderito', undefined, 3)); await fin(p); ok(!(await lee(p, 'medias')).corderito && (await lee(p, 'leccion:corderito')) === 50, 'al terminarla gana su estrella y olvida el lugar');
  },
  async canciones() {
    const p = await abrir('canciones', ana('cero', { abiertas: TODAS, 'ruta:martinillo': { 'todo:espera': 90 } })), pasos = async n => { await p.waitForSelector('.fila-cancion'); await p.fill('.buscar', n); await p.waitForFunction(n => document.querySelector('.fila-cancion')?.textContent.toLowerCase().includes(n), n); await p.locator('.fila-cancion .abrir').first().click(); await p.waitForSelector('dialog .trozo'); await pausa(200); const r = await p.$$eval('dialog .lista-ruta button', x => x.map(b => b.getAttribute('aria-label'))); const s = await p.textContent('dialog .principal:not([hidden])'); await foto(p, 'ruta-' + n.slice(0, 4)); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); return [r, s]; };
    // Se entra una sola vez: volver a tocar la sección la redibuja y borra lo que se está buscando.
    await p.click('#menu [data-s=canciones]');
    const [f, s] = await pasos('pollitos'); ok(/mano derecha/.test(f[0]) && !f.some(x => /izquierda/.test(x)), `fácil: ${f.length} pasos, parte por la melodía`); ok(/mano derecha/.test(s), s);
    const [d] = await pasos('para elisa'); ok(/derecha/.test(d[0]) && /izquierda/.test(d[1]) && /dos manos/.test(d[2]), 'difícil: derecha, izquierda y las dos');
    const [, m] = await pasos('martinillo'); ok(/70%/.test(m), 'quien ya la toca completa no vuelve a los trozos: ' + m);
  },
  async respaldo() {
    const p = await abrir('respaldo', ana('lee', { nivelacion: { etapa: 2, blancas: 140, negras: 5 }, medias: { corderito: 3 } }), 1180, 820, DEV);
    const r = await p.evaluate(async () => {
      const R = await import('/src/respaldo.ts'), copia = await R.leerRespaldo(await R.crearRespaldo());
      localStorage.nivelacion = JSON.stringify({ etapa: 1, blancas: 60, negras: 2 }); delete localStorage.medias;
      copia.personas[0].datos.nivelacion.negras = 999;
      await R.restaurar(copia); return [localStorage.nivelacion, localStorage.medias].map(x => JSON.parse(x));
    });
    ok(r[0].etapa === 2 && r[0].blancas === 140 && r[0].negras === 20 && r[1].corderito === 3, 'el respaldo lleva la evaluación y el lugar: ' + JSON.stringify(r));
  },
};
const pide = process.argv[2]?.split(',') ?? Object.keys(casos);
for (const n of pide) await casos[n]().catch(e => ok(false, `${n}: ${String(e).split('\n').slice(0, 4).join(' ')}`));
await nav.close();

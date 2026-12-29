// Bienvenida, práctica, piano, micrófono, personas y respaldo.
import { CHROMIUM, SALIDA, SITIO, SRC, camino, enPantalla, trasLaPrimera } from './base.mjs';
import { chromium } from 'playwright-core';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
const TOTAL = (await camino()).LECCIONES.length;
const TODAS = [...readFileSync(SRC + 'catalogo.ts', 'utf8').matchAll(/^  p\('([\w-]+)'/gm)].map(m => m[1]);
const nav = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
const fake = () => {
  const inp = { name: 'Piano USB', state: 'connected', onmidimessage: null };
  navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', inp]]), onstatechange: null });
  window.midi = (...b) => inp.onmidimessage({ data: new Uint8Array(b) });
};
async function pagina(n, w = 1280, h = 800, previo = { abiertas: TODAS }) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); await enPantalla(p);
  p.on('pageerror', e => ok(false, `${n}: ${e}`));
  p.on('console', m => m.type() === 'error' && ok(false, `${n}: ${m.text()}`));
  await p.addInitScript(() => new MutationObserver(() => { const d = document.querySelector('dialog.escena[open]'); if (d) [...d.querySelectorAll('.acciones button')].at(d.textContent.includes('Saltar') ? 0 : -1).click(); }).observe(document, { subtree: true, childList: true, attributes: true }));
  await p.addInitScript(fake); await p.addInitScript(v => { if (!localStorage.length) for (const k in v) localStorage[k] = JSON.stringify(v[k]); }, previo); await p.goto(SITIO); await p.waitForSelector('.unidad');
  return [p, ctx];
}
const foto = (p, n) => p.screenshot({ path: `${SALIDA}v2-${n}.png` });
const conectar = async p => { if (!(await p.textContent('#estado-midi')).includes('Piano USB')) await p.click('#estado-midi'); await p.waitForFunction(() => document.querySelector('#estado-midi').textContent.includes('Piano USB')); };
const nota = (p, t) => p.evaluate(t => { midi(0x90, t, 90); setTimeout(() => midi(0x80, t, 0), 60); }, t);
const bien = async p => Number((await p.textContent('#cuenta')).split(' ')[0]) || 0;
async function secuencia(p, seq) { for (const t of seq) { const a = await bien(p); for (let k = 0; k < 40 && await bien(p) === a && !(await p.isVisible('#hoja')); k++) { await nota(p, t); await pausa(90); } } }

const abrirUnidades = async p => { while (await p.locator('.etapa:not(.abierta)').count()) await p.locator('.etapa:not(.abierta) .etapa-cabeza').first().click(); while (await p.locator('.fila-unidad').count()) await p.locator('.fila-unidad').first().click(); };

const casos = {
  async leccion() {
    const [p] = await pagina('leccion'); await conectar(p);
    await foto(p, 'n0'); await p.fill('.nombre', 'Ana'); await p.click('#pregunta button:has-text("Listo")'); await p.waitForSelector('#pregunta .tarjetas'); await foto(p, 'n1'); await p.click('#pregunta button:has-text("Desde cero")'); await trasLaPrimera(p); await p.click('#pregunta button:has-text("Elegir por dibujo")'); await p.click('.pianos button:has-text("36 blancas")');
    await p.waitForSelector('#pregunta :text("Touch")'); await foto(p, 'n2'); await p.click('#pregunta button:has-text("Entendido")'); await p.waitForSelector('#pregunta', { state: 'detached' }); ok(true, 'preguntas iniciales'); await conectar(p);
    await pausa(300); await foto(p, 'aprender');
    await p.click('.continuar .principal'); await p.waitForSelector('dialog[open]'); await pausa(300); await foto(p, 'leccion');
    await p.click('dialog:not(.escena) .principal'); await p.click('#rapido'); await p.click('#rapido'); await p.click('#rapido'); await p.click('#rapido'); await p.click('#rapido');
    await pausa(1700); await foto(p, 'partitura');
    await secuencia(p, Array(17).fill(60)); await p.waitForSelector('.final[open]', { timeout: 15000 }); await pausa(1200);
    ok((await p.textContent('.puntaje')) === '100%', 'lección paso a paso: ' + await p.textContent('.puntaje')); await foto(p, 'final');
    await p.click('dialog:not(.escena) .principal'); ok((await p.textContent('#subtitulo')).startsWith('A tiempo'), 'pasa a tiempo');
    ok((await p.textContent('#velocidad')) === '80%', 'a tiempo al 80%'); await p.click('#volver'); await p.waitForSelector('.unidad');
  },
  async mano() {
    const [p] = await pagina('mano', 1024, 640); await conectar(p);
    await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await pausa(500); await foto(p, 'canciones'); ok(!(await p.isVisible('#corregir')), 'corregir solo en tu música'); { await p.setViewportSize({ width: 1024, height: 2700 }); await pausa(200); await foto(p, 'catalogo'); await p.setViewportSize({ width: 1024, height: 640 }); }
    { const de = await p.$$eval('.niveles small', x => x.reduce((n, e) => n + Number(e.textContent.split(' de ')[1]), 0)); ok(de === TODAS.length, `${de} canciones`); await p.fill('.buscar', 'alegria'); ok(await p.locator('.fila-cancion').count() === 1, 'el buscador no pide tildes'); await p.fill('.buscar', ''); }
    await p.click('.abrir:has-text("versión fácil")'); await p.waitForSelector('dialog[open]'); await pausa(300); await foto(p, 'cancion');
    await foto(p, 'ruta'); await p.click('dialog button:has-text("Libre")'); await p.click('dialog .der'); await p.click('dialog .principal:visible');
    ok((await p.textContent('#subtitulo')).includes('tú la derecha, la app la izquierda'), await p.textContent('#subtitulo'));
    await pausa(2300); await secuencia(p, [76, 74, 72]); await foto(p, 'mano'); ok(await bien(p) === 3, 'una mano: ' + await p.textContent('#cuenta'));
    await p.click('#volver'); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape');
    await p.fill('.buscar', 'canon en re'); await p.click('.abrir:has-text("Canon en Re")'); await p.click('dialog button:has-text("Libre")'); await p.click('dialog button:has-text("Escuchar")'); await p.selectOption('dialog select >> nth=0', '9'); await p.click('dialog .principal:visible');
    await pausa(4500); await foto(p, 'canon'); await p.click('text=Cascada'); await pausa(300); await foto(p, 'cascada');
  },
  async piano() {
    const [p, ctx] = await pagina('piano'); await conectar(p); await p.click('#menu [data-s=ajustes]');
    await p.click('text=Mostrar mi piano'); await pausa(900); await nota(p, 48); await pausa(900); await nota(p, 84); await p.waitForSelector('dialog:has-text("¿Así es tu piano?")'); await foto(p, 'asi-es'); await p.click('dialog button:has-text("Sí, es ese")'); await pausa(300);
    ok((await p.textContent('#rango')).startsWith('37 teclas'), 'detecta: ' + await p.textContent('#rango')); await foto(p, 'piano');
    await p.click('#menu [data-s=canciones]'); await p.fill('.buscar', 'Elisa'); await p.click('.abrir:has-text("Para Elisa")'); await p.waitForSelector('dialog[open]');
    ok(/no caben en tu piano/.test(await p.textContent('dialog')), 'avisa notas fuera'); await p.click('dialog button:has-text("Cancelar"):visible');
    const pista = Buffer.from([0,0x90,60,80,0x83,0x60,0x80,60,0,0,0x90,40,80,0x83,0x60,0x80,40,0,0,0xFF,0x2F,0]); const len = Buffer.alloc(4); len.writeUInt32BE(pista.length);
    const mid = Buffer.concat([Buffer.from('MThd\0\0\0\x06\0\0\0\x01\x01\xE0MTrk', 'latin1'), len, pista]);
    writeFileSync(SALIDA + 'uno.mid', mid); writeFileSync(SALIDA + 'dos.mid', mid); writeFileSync(SALIDA + 'malo.mid', 'basura');
    await p.setInputFiles('#archivo', ['uno', 'dos', 'malo'].map(x => SALIDA + x + '.mid')); await p.waitForSelector('.error');
    ok(await p.locator('.quitar').count() === 2, 'agrega dos archivos y avisa: ' + await p.textContent('.error'));
    await p.evaluate(() => navigator.serviceWorker.ready); await pausa(1500); await ctx.setOffline(true); await p.reload(); await p.waitForSelector('.unidad');
    await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.quitar'); ok(await p.locator('.quitar').count() === 2, 'sin internet abre con tus archivos');
  },
  async todas() {
    // cuatro páginas a la vez, cada una abre una de cada cuatro
    const K = Number(process.env.K ?? 0), r = await Promise.all([0, 1, 2, 3, 4].map(x => abrirTodas(K * 5 + x, 15)));
    ok(r[0][0] === TOTAL && r.reduce((a, x) => a + x[1], 0) === [0, 1, 2, 3, 4].reduce((a, x) => a + Math.ceil((TOTAL - K * 5 - x) / 15), 0), `tanda ${K}: abren ${r.reduce((a, x) => a + x[1], 0)} de ${r[0][0]}, ${r.reduce((a, x) => a + x[2], 0)} actividades`);
  },
};
async function abrirTodas(parte, de) {
    const [p] = await pagina('todas' + parte, 1280, 800, { abiertas: TODAS, equipo: { pedal: 'si' } }); await foto(p, 'inicio'); await abrirUnidades(p); const n = await p.locator('.paso').count();
    const [act, vistas] = await p.evaluate(async ([parte, de, n]) => {
      const q = x => document.querySelector(x), hasta = async f => { for (let k = 0; k < 400; k++) { if (f()) return; await new Promise(r => setTimeout(r, 15)); } throw new Error('no llega: ' + f); };
      let [act, vistas] = [0, 0];
      for (let i = parte; i < n; i += de) {
        document.querySelectorAll('.paso')[i].click(); await hasta(() => q('dialog[open]:not(.escena):not(.laminas) .principal')); q('dialog:not(.escena):not(.laminas) .principal').click();
        await hasta(() => !q('#practica').hidden || !q('#actividad').hidden); await new Promise(r => setTimeout(r, 60)); vistas++;
        if (!q('#actividad').hidden) { act++; q('#act-volver').click(); } else q('#volver').click();
        await hasta(() => q('#practica').hidden && q('#actividad').hidden && document.querySelectorAll('.paso').length === n);
      }
      return [act, vistas];
    }, [parte, de, n]);
    return [n, vistas, act];
}
casos.importar = async () => {
  const propia = SALIDA + 'Cancion propia.mid'; copyFileSync(SRC + 'canciones/elisa.mid', propia);
  const [p] = await pagina('importar'); await conectar(p); await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion');
  await p.setInputFiles('#archivo', propia); await p.waitForSelector('.quitar'); await pausa(300); await foto(p, 'importar');
  console.log('     ', await p.textContent('.cancion:has(.quitar)'));
  await p.click('.abrir:has-text("Cancion propia")'); await p.waitForSelector('dialog[open]'); await pausa(300); await foto(p, 'importar-ruta');
  await p.click('dialog .principal:visible'); await pausa(2600); await foto(p, 'importar-toca');
  ok(/trozo 1, mano derecha/.test(await p.textContent('#titulo')), await p.textContent('#titulo'));
  await p.click('#corregir'); await pausa(300); await foto(p, 'corregir');
  const c = await p.locator('#lienzo').boundingBox();
  // primera nota: está en la línea del ahora; busca la cabeza bajando por esa columna
  let hecho = false;
  for (let y = 60; y < 500 && !hecho; y += 14) { await p.mouse.click(c.x + c.width * 0.22, c.y + y); hecho = await p.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('manos:') && localStorage[k] !== '[]')); }
  ok(hecho, 'corrige una nota: ' + await p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => k.startsWith('manos:')).map(x => x[1]))));
  await p.mouse.move(c.x + 900, c.y + 200); await p.mouse.down(); await p.mouse.move(c.x + 300, c.y + 200, { steps: 6 }); await p.mouse.up(); await pausa(200); await foto(p, 'corregido');
  await p.click('#volver'); await p.waitForSelector('dialog[open]'); await p.click('dialog .principal:visible'); await pausa(400);
  ok(await p.isVisible('#corregir') && await p.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('manos:'))), 'la corrección queda guardada');
};
casos.ruta = async () => {
  const [p] = await pagina('ruta'); await conectar(p); await p.click('#menu [data-s=canciones]'); await p.click('.abrir:has-text("Martinillo")'); await p.waitForSelector('dialog[open]');
  await p.click('dialog .principal:visible'); await pausa(2200); await secuencia(p, [60, 62, 64, 60, 60, 62, 64, 60, 64, 65, 67, 64, 65, 67]); await p.waitForSelector('.final[open]', { timeout: 15000 });
  ok(/Sigue: trozo 1, las dos manos/.test(await p.textContent('#final-detalle')), 'ruta avanza: ' + await p.textContent('#final-detalle'));
  await p.click('dialog .principal:visible'); await pausa(300); ok(/las dos manos/.test(await p.textContent('#titulo')), await p.textContent('#titulo'));
  await p.click('#volver'); await p.waitForSelector('dialog[open]'); ok(await p.locator('.trozo .hecho').count() === 1, 'paso marcado como hecho');
};
async function conMicro(wav, f) {
  const n = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${SALIDA}${wav}.wav`] });
  try {
    const ctx = await n.newContext({ viewport: { width: 1280, height: 800 } }); await ctx.grantPermissions(['microphone'], { origin: new URL(SITIO).origin });
    const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, `mic ${wav}: ${e}`));
    await p.addInitScript(() => new MutationObserver(() => { const d = document.querySelector('dialog.escena[open]'); if (d) [...d.querySelectorAll('.acciones button')].at(d.textContent.includes('Saltar') ? 0 : -1).click(); }).observe(document, { subtree: true, childList: true, attributes: true })); await p.goto(SITIO); await p.waitForSelector('.unidad'); await p.click('#menu [data-s=ajustes]'); await p.click('button:has-text("Micrófono")'); await p.waitForSelector('text=Entrenar con mi piano');
    await f(p);
  } finally { await n.close(); }
}
casos.entrenar = () => conMicro('entrena', async p => {
  await p.click('text=Entrenar con mi piano'); await pausa(1500); await foto(p, 'entrenar');
  await p.waitForSelector('text=ya conozco tu piano', { timeout: 45000 }); ok(true, 'entrenamiento completo: ' + await p.textContent('dialog .texto'));
  const perfil = await p.evaluate(() => JSON.parse(localStorage.ajustes).perfil); ok(perfil.length === 20, `perfil de ${(perfil.length - 2) / 2} teclas, afinación ${perfil[0].toFixed(1)}`);
});
const lecMic = (wav, revisa) => () => conMicro(wav, async p => {
  await p.click('#menu [data-s=aprender]'); await p.click('.continuar .principal'); await p.click('dialog:not(.escena) .principal'); for (let i = 0; i < 5; i++) await p.click('#rapido');
  await pausa(13000); revisa(await p.textContent('#cuenta'));
});
casos.micBien = lecMic('do', c => ok(Number(c.split(' ')[0]) >= 7 && / 0 mal/.test(c), 'micrófono, nota correcta: ' + c));
casos.micMal = lecMic('mal', c => ok(/^0 bien/.test(c) && !/ 0 mal/.test(c), 'micrófono, nota equivocada: ' + c));
casos.niveles = async () => {
  const [p] = await pagina('niveles');
  const IZQ = 15; const vistaDe = async i => { await p.locator('.paso:not(:has(span svg))').nth(i).click(); await p.click('dialog:not(.escena) .principal'); await p.waitForSelector('#practica:not([hidden])'); await pausa(1900); const v = await p.textContent('#vista [aria-pressed=true]'); await foto(p, 'paso' + i); await p.click('#volver'); await p.waitForSelector('.paso'); return v; };
  await p.fill('.nombre', 'Ana'); await p.click('#pregunta button:has-text("Listo")'); await p.click('#pregunta button:has-text("Desde cero")'); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); await pausa(200); await abrirUnidades(p);
  ok(await vistaDe(0) === 'Cascada' && await vistaDe(4) === 'Cascada', 'desde cero: unidad 1 en cascada');
  ok(await vistaDe(5) === 'Partitura' && await vistaDe(8) === 'Partitura', 'unidad 2: partitura'); ok(await vistaDe(IZQ) === 'Cascada', 'la izquierda empieza en cascada');
  await p.click('#menu [data-s=ajustes]'); await p.click('button:has-text("Leo partitura")'); await pausa(200); await p.click('#menu [data-s=aprender]'); await p.waitForSelector('.paso');
  ok(await vistaDe(0) === 'Partitura', 'quien lee parte con partitura'); await p.click('.paso >> nth=0'); await p.click('dialog:not(.escena) .principal'); await pausa(1500); await foto(p, 'lee');
};
casos.premios = async () => {
  const [p] = await pagina('premios', 1180, 800, { 'leccion:do-central': 100 }); await conectar(p); await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await pausa(400); await foto(p, 'cerradas');
  const cerradas = () => p.$$eval('.niveles small', x => x.reduce((n, e) => { const [a, b] = e.textContent.split(' de ').map(Number); return n + b - a; }, 0)); const n = await cerradas(); ok(TODAS.length - n > 3 && TODAS.length - n < 11, `parte con ${TODAS.length - n} abiertas`);
  await p.fill('.buscar', 'Elisa'); await p.click('.abrir:has-text("Para Elisa")'); await pausa(300); ok(/Te faltan/.test(await p.textContent('dialog')), 'cerrada: ' + await p.textContent('dialog .texto')); await foto(p, 'cerrada');
  await p.click('dialog button:has-text("Escucharla")'); await p.waitForSelector('#practica:not([hidden])'); await pausa(500); await p.click('#volver'); await p.waitForSelector('dialog[open]');
  ok(/Te faltan/.test(await p.textContent('dialog')), 'al volver de escuchar sigue cerrada'); await p.keyboard.press('Escape');
  await p.click('.abrir:has-text("El puente de Londres")'); await p.click('dialog button:has-text("Libre")'); await p.click('dialog .tarjetas button:has-text("Las dos")'); await p.click('dialog .principal:visible'); for (let i = 0; i < 10; i++) await p.click('#rapido');
  const D1 = [67, 69, 67, 65, 64, 65, 67], G = 55;
  await secuencia(p, [48,67,69,67,65, 48,64,65,67, G,62,64,65, 48,64,65,67, 48,67,69,67,65, 48,64,65,67, G,62,67, 48,64,60]);
  await p.waitForSelector('.final[open]', { timeout: 9000 }); await pausa(1450); await foto(p, 'ganado0'); await pausa(1600); await foto(p, 'ganado');
  ok(/\+1 ★/.test(await p.textContent('dialog')) && /Canción nueva/.test(await p.textContent('dialog')) && /Primera canción/.test(await p.textContent('dialog')), (await p.textContent('.premio')) + ' gana estrella, medalla y canción: ' + await p.textContent('.ganado'));
  await p.click('dialog button:has-text("Otras canciones")'); for (let i = 0; i < 40 && await cerradas() !== n - 1; i++) await pausa(100); ok(await cerradas() === n - 1, 'se abrió una más');
  await p.click('#menu [data-s=premios]'); await p.waitForSelector('.medallas'); await pausa(200); await foto(p, 'premios'); ok(await p.locator('.medallas .ganada').count() === 3, 'medallas ganadas: ' + await p.locator('.medallas .ganada').count());
  await p.reload(); await p.waitForSelector('.unidad'); await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); ok(await cerradas() === n - 1, 'se conserva al recargar');
  await p.click('#menu [data-s=ajustes]'); ok(!(await p.isVisible('text=Abrir todas')), 'sin atajo para abrir todas');
};
casos.usuarios = async () => {
  const [p] = await pagina('usuarios', 1180, 800, { 'leccion:do-central': 100, ajustes: { nivel: 'cero', pianoElegido: true, grave: 48, agudo: 84, avisoFuerza: false } });
  const estrellas = async () => (await p.textContent('.dato.oro')).trim(); const hola = () => p.textContent('h1');
  await p.fill('.nombre', 'Ana'); await p.click('#pregunta button'); await p.waitForSelector('#pregunta', { state: 'detached' });
  ok(await hola() === 'Hola, Ana' && await estrellas() === '★3', 'el avance que había queda en Ana: ' + await estrellas());
  await p.click('#quien'); await p.click('.persona:has-text("Agregar")'); await p.fill('dialog .nombre', 'Beto <b>'); await p.keyboard.press('Enter'); await p.waitForFunction(() => /Beto/.test(document.querySelector('h1')?.textContent));
  ok(await hola() === 'Hola, Beto <b>' && await estrellas() === '★0', 'la segunda parte en ' + await estrellas());
  await p.click('#pregunta button:has-text("Leo partitura")'); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); await pausa(200); ok(!(await p.isVisible('#pregunta')), 'comparte el piano ya elegido');
  await p.click('#menu [data-s=ajustes]'); ok(/^37 teclas/.test(await p.textContent('#rango')), await p.textContent('#rango'));
  await p.click('#quien'); await pausa(300); await foto(p, 'quien'); await p.click('.persona:has-text("Ana")'); await p.waitForFunction(() => document.querySelector('h1')?.textContent === 'Hola, Ana');
  ok(await estrellas() === '★3' && await p.evaluate(() => JSON.parse(localStorage.ajustes).nivel) === 'cero', 'Ana conserva lo suyo');
  await p.evaluate(() => sessionStorage.clear()); await p.reload(); await p.waitForSelector('.persona'); ok(true, 'al abrir pregunta quién toca'); await p.click('.persona:has-text("Ana")');
  await p.click('#quien'); await p.click('.editar >> nth=0'); await p.click('text=Borrar persona'); await p.click('dialog button:has-text("Sí, borrar")'); await p.waitForFunction(() => /Beto/.test(document.querySelector('h1')?.textContent));
  const k = await p.evaluate(() => Object.keys(localStorage).sort().join(' ')); ok(!/(^| )(leccion|ajustes|abiertas)/.test(k), 'borrar a Ana deja solo lo de Beto: ' + k);
  await p.click('#menu [data-s=ajustes]'); ok(/^37 teclas/.test(await p.textContent('#rango')), 'el piano sigue configurado');
};
casos.iphone = async () => {
  const ctx = await nav.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1' });
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, 'iphone: ' + e));
  await p.addInitScript(() => { navigator.audioSession = { type: 'auto' }; }); await p.goto(SITIO); await p.fill('.nombre', 'Ana'); await p.click('#pregunta button'); await p.click('#pregunta button:has-text("Algo sé")'); await trasLaPrimera(p); await p.click('#pregunta button:has-text("Elegir por dibujo")'); await p.click('.pianos button:has-text("36 blancas")');
  await p.waitForSelector('text=¿Escuchas el piano?'); await p.click('text=Probar sonido'); await pausa(1100); await foto(p, 'silencio'); ok(await p.evaluate(() => navigator.audioSession.type) === 'playback', 'iPhone: aviso de silencio y sesión que suena igual');
  await p.click('text=Sí, se oye'); await p.waitForSelector('#pregunta', { state: 'detached' }); await p.reload(); await p.waitForSelector('.unidad'); ok(!(await p.isVisible('#pregunta')), 'iPhone: no vuelve a preguntar');
  await p.click('#menu [data-s=ajustes]'); ok(await p.isVisible('text=interruptor del costado'), 'iPhone: queda en Mi piano');
};
casos.cifrado = async () => {
  const ctx = await nav.newContext({ viewport: { width: 1180, height: 820 } }); const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => ok(false, 'cifrado: ' + e));
  await p.goto(SITIO); await p.waitForSelector('#menu'); await p.click('#menu [data-s=ajustes]');
  await p.click('text=C D E'); await pausa(500); ok(/^61 teclas: 36 blancas y 25 negras$/.test(await p.textContent('#rango')), 'el teclado se dice contando, sin nombres'); await foto(p, 'cifrado-ajustes');
  await p.click('#menu [data-s=aprender]'); await pausa(700); const t = await p.textContent('body'); ok(t.includes('C, D, E') || t.includes('El C central'), 'cifrado: lecciones en letras'); ok(!t.includes('El Do central'), 'cifrado: sin nombres latinos');
  await foto(p, 'cifrado-aprender'); await p.reload(); await pausa(900); ok((await p.textContent('body')).includes('El C central'), 'cifrado: se recuerda');
};
casos.repaso = async () => {
  const [p] = await pagina('repaso', 1180, 820, { abiertas: TODAS, usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ajustes: { nivel: 'algo', pianoElegido: true, avisoFuerza: false } }); await conectar(p);
  ok(await p.locator('.reto-pasos button').count() === 3, 'repaso: sin errores, reto de tres');
  await abrirUnidades(p); await p.locator('.paso:has-text("Corderito")').first().click(); await p.click('dialog:not(.escena) .principal'); await p.click('#rapido'); await p.click('#rapido'); await p.click('#rapido'); await pausa(500);
  await secuencia(p, [64, 62, 60, 62]); await secuencia(p, [64]); await pausa(900); for (let i = 0; i < 3; i++) { await nota(p, 71); await pausa(80); } await secuencia(p, [64, 64, 62, 62]); await pausa(500); await p.click('#volver'); await p.waitForSelector('.reto');
  const g = await p.evaluate(() => localStorage.repaso); ok(/"1":\[3,3\]/.test(g ?? ''), 'repaso: anota el compás 2 al salir a medias ' + g);
  ok(await p.locator('.reto-pasos button').count() === 4, 'repaso: aparece el cuarto paso'); await foto(p, 'repaso-tarjeta');
  await p.click('.reto-pasos button:has-text("Repaso")'); await pausa(1200); ok((await p.textContent('#subtitulo')).includes('compases 1 a 2'), 'repaso: ' + await p.textContent('#titulo') + ' · ' + await p.textContent('#subtitulo'));
  await secuencia(p, [64, 62, 60, 62, 64, 64, 64]); await p.waitForSelector('.final[open]', { timeout: 9000 }); await pausa(1000); await foto(p, 'repaso-final');
  const r = await p.evaluate(() => [localStorage.repaso, JSON.parse(localStorage.retos).hechos[3]]); ok(r[1] === true && /"1":\[1,3\]/.test(r[0]), 'repaso: hecho, y pesa menos ' + r[0]);
  await p.click('dialog:not(.escena) .principal'); await p.waitForSelector('#actividad:not([hidden])'); ok(true, 'repaso: sigue con otro reto'); await p.click('#act-volver'); await p.waitForSelector('.reto .hecho');
};
casos.papel = async () => { // silencios y dedos sugeridos a la vista
  const [p] = await pagina('papel', 1180, 820, { abiertas: TODAS, usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ajustes: { nivel: 'algo', pianoElegido: true, avisoFuerza: false } }); await conectar(p);
  for (const [i, n] of ['Minueto en Sol', 'Para Elisa', 'Claro de luna', 'Por turnos'].entries()) {
    if (i === 3) { await p.click('#menu [data-s=aprender]'); await abrirUnidades(p); await p.click(`.paso:has-text("${n}")`); await p.click('dialog button:has-text("Escuchar")'); }
    else { await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await p.fill('.buscar', n); await p.locator('.fila-cancion .abrir').filter({ hasText: n }).first().click(); await p.click('dialog button:has-text("Libre")'); await p.click('dialog .tarjetas button:has-text("Escuchar")'); await p.click('dialog .principal:visible'); }
    await pausa(4200); await foto(p, 'papel' + i); await p.click('#volver'); await pausa(300); if (await p.isVisible('#hoja')) await p.keyboard.press('Escape'); await pausa(200);
  }
  ok(true, 'papel');
};
casos.semana = async () => {
  const f = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const dias = { [f(0)]: 200, [f(1)]: 700, [f(2)]: 1500, [f(4)]: 610, [f(6)]: 30, [f(8)]: 900, [f(9)]: 600, [f(20)]: 9000 };
  const ap = (n, tipo, id, nombre, antes, ahora) => ({ fecha: f(n), tipo, id, nombre, antes, ahora });
  const [p] = await pagina('semana', 1180, 820, { abiertas: TODAS, usuario: '', usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }, { id: 'u9', nombre: 'Leo', color: '#4f49cf' }], ajustes: { nivel: 'algo', pianoElegido: true, avisoFuerza: false },
    dias, metas: [f(1), f(2), f(4)], 'leccion:do-central': 97,
    diario: [ap(2, 'leccion', 'do-central', 'El Do central', -1, 60), ap(1, 'leccion', 'do-central', 'El Do central', 60, 97), ap(1, 'leccion', 'cinco-dedos', 'x', 55, 85), ap(1, 'cancion', 'elisa', 'Para Elisa', 0, 1), ap(0, 'cancion', 'elisa', 'Para Elisa', 1, 2), ap(0, 'cancion', 'puente', 'El puente de Londres', 1, 1), ap(1, 'repaso', 'elisa', 'Para Elisa', 0, 2), ap(8, 'leccion', 'corderito', 'Corderito', -1, 90)],
    repaso: { elisa: { nombre: 'Para Elisa', compases: { 4: [6, 3], 2: [2, 3], 8: [1, 3] } } }, 'u9|dias': { [f(1)]: 180 } });
  await p.evaluate(() => { sessionStorage.elegido = '1'; navigator.share = async x => { window.mandado = x.text; }; }); if (await p.isVisible('#hoja')) await p.locator('.persona[aria-current]').click(); await p.click('#menu [data-s=premios]'); await p.waitForSelector('.barras'); await pausa(500);
  const t = await p.textContent('.semana'); const tiene = (x, m = x) => ok(t.includes(x), 'semana: ' + m);
  tiene('51 minutos en 4 días'); tiene('26 minutos más que'); tiene('1 lección nueva: El Do central'); tiene('Más estrellas en Cinco dedos'); tiene('Para Elisa: 2 ★'); tiene('Practicó El puente de Londres'); tiene('2 compases difíciles superados'); tiene('Para Elisa: compases 3 y 5'); ok(!t.includes('Corderito'), 'semana: lo de hace ocho días no entra');
  ok(await p.locator('.barras .meta').count() === 3, 'semana: tres metas'); await foto(p, 'semana'); await p.click('text=Compartir resumen'); console.log('     ' + (await p.evaluate(() => mandado)).replaceAll('\n', '\n     '));
  await p.click('.semana .segmentos button:has-text("Leo")'); ok((await p.textContent('.titular')) === '3 minutos en 1 día', 'semana: la de Leo'); await p.setViewportSize({ width: 390, height: 760 }); await p.click('.semana .segmentos button:has-text("Ana")'); await p.locator('.semana').scrollIntoViewIfNeeded(); await pausa(300); await foto(p, 'semana-tel');
  // de verdad: jugar un trozo deja su apunte
  await p.setViewportSize({ width: 1180, height: 820 }); await p.click('#menu [data-s=aprender]'); await conectar(p); await abrirUnidades(p); await p.click('.paso:has-text("El Do central")'); await p.click('dialog:not(.escena) .principal'); for (let i = 0; i < 5; i++) await p.click('#rapido'); await secuencia(p, Array(17).fill(60)); await p.waitForSelector('.final[open]', { timeout: 15000 }); await p.click('dialog:not(.escena) .principal');
  await p.waitForFunction(() => document.querySelector('#hoja').open, null, { timeout: 40000 }); const d = await p.evaluate(x => JSON.parse(localStorage.diario).find(a => a.fecha === x && a.id === 'do-central'), f(0)); ok(d?.antes === 97 && d.ahora >= 0, 'semana: terminar una lección queda en el diario ' + JSON.stringify(d));
};
casos.respaldo = async () => {
  const { writeFileSync, readFileSync } = await import('node:fs'); const base = { nivel: 'algo', pianoElegido: true, avisoFuerza: false, avisoSilencio: false };
  const ls = p => p.evaluate(() => Object.fromEntries(Object.entries(localStorage))); const j = (o, k) => o[k] === undefined ? undefined : JSON.parse(o[k]);
  const midis = p => p.evaluate(() => new Promise(b => { const a = indexedDB.open('piano', 1); a.onsuccess = () => { const r = a.result.transaction('midis').objectStore('midis').getAll(); r.onsuccess = () => { a.result.close(); b(r.result.map(c => [c.id, c.nombre, c.bytes.length])); }; }; }));
  const MIDI = process.cwd() + '/src/canciones/elisa.mid'; const subirMidi = async p => { await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await p.setInputFiles('#archivo', MIDI); await p.waitForSelector('text=Tu música'); };
  const [a] = await pagina('respaldo-a', 1180, 820, { usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }, { id: 'u9', nombre: 'Leo', color: '#4f49cf' }], usuario: '', ajustes: { ...base, meta: 20 }, equipo: { grave: 36, agudo: 84, pianoElegido: true },
    'leccion:do-central': 97, 'leccion:cinco-dedos': 60, dias: { '2026-12-20': 700, '2026-12-21': 100 }, metas: ['2026-12-20'], retos: { fecha: '2026-12-20', hechos: [true, true, true], completos: 4 }, repaso: { elisa: { nombre: 'Para Elisa', compases: { 4: [6, 3] } } }, 'u9|leccion:do-central': 82, 'u9|ajustes': { ...base, meta: 15 }, 'otra-pagina': 'secreto' });
  if (await a.isVisible('#hoja')) await a.locator('.persona[aria-current]').click(); await subirMidi(a); const [ida] = (await midis(a))[0]; await a.evaluate(i => { localStorage['ruta:' + i] = '{"todo:espera":88}'; }, ida);
  await a.click('#menu [data-s=ajustes]'); const [d] = await Promise.all([a.waitForEvent('download'), a.click('text=Guardar copia')]); const f = SALIDA + 'copia.txt'; await d.saveAs(f); const txt = readFileSync(f, 'utf8');
  ok(/^respaldo-piano-[\d-]+\.txt$/.test(d.suggestedFilename()), 'respaldo: ' + d.suggestedFilename() + ' ' + txt.length + ' bytes'); ok(!txt.includes('secreto'), 'respaldo: no lleva datos de otras páginas');
  await a.locator('.panel', { hasText: 'Copia de respaldo' }).scrollIntoViewIfNeeded(); await pausa(200); await foto(a, 'respaldo');
  const poner = async (p, x = f) => { await p.locator('input.respaldo').first().setInputFiles(x); await p.waitForSelector('#hoja[open]'); await pausa(200); };
  const dar = async p => { await Promise.all([p.waitForEvent('load'), p.click('#hoja button:has-text("Restaurar")')]); await p.waitForSelector('.unidad'); await pausa(300); };
  // aparato nuevo, desde la bienvenida
  const [b] = await pagina('respaldo-b', 390, 760, {}); await poner(b); await foto(b, 'respaldo-hoja'); await dar(b); let l = await ls(b);
  ok(j(l, 'usuarios').map(u => u.nombre).join() === 'Ana,Leo', 'respaldo nuevo: Ana y Leo'); const leo = j(l, 'usuarios')[1].id;
  ok(j(l, 'leccion:do-central') === 97 && j(l, leo + '|leccion:do-central') === 82 && j(l, 'ajustes').meta === 20 && j(l, leo + '|ajustes').meta === 15 && j(l, 'equipo').agudo === 84, 'respaldo nuevo: avance, metas y piano');
  const mb = await midis(b); ok(mb.length === 1 && mb[0][0] === ida && j(l, 'ruta:' + ida)['todo:espera'] === 88, 'respaldo nuevo: canción propia con su avance'); ok(await b.isVisible('#hoja .personas'), 'respaldo nuevo: pregunta quién toca');
  // dos veces no cambia nada
  await b.locator('.persona').first().click(); await pausa(300); await b.click('#menu [data-s=ajustes]'); const x1 = JSON.stringify(Object.entries(await ls(b)).sort()); await poner(b); await dar(b); ok(JSON.stringify(Object.entries(await ls(b)).sort()) === x1 && (await midis(b)).length === 1, 'respaldo: dos veces da lo mismo');
  // aparato con avance propio: se junta
  const [c] = await pagina('respaldo-c', 1180, 820, { usuarios: [{ id: '', nombre: 'ana', color: '#0b7f6d' }], ajustes: { ...base, meta: 5 }, equipo: { grave: 21, agudo: 108, pianoElegido: true }, 'leccion:do-central': 70, 'leccion:cinco-dedos': 90, dias: { '2026-12-21': 400, '2026-12-22': 650 }, metas: ['2026-12-22'], retos: { fecha: '2026-12-22', hechos: [true], completos: 2 }, 'otra-pagina': 'x' });
  await subirMidi(c); const [idc] = (await midis(c))[0]; await c.click('#menu [data-s=ajustes]'); await poner(c); ok(/ana.*se junta/i.test(await c.textContent('#hoja .trae')), 'respaldo juntar: avisa'); await dar(c); l = await ls(c);
  ok(j(l, 'leccion:do-central') === 97 && j(l, 'leccion:cinco-dedos') === 90, 'respaldo juntar: el mejor puntaje de cada lado'); const ds = j(l, 'dias'); ok(ds['2026-12-20'] === 700 && ds['2026-12-21'] === 400 && ds['2026-12-22'] === 650 && j(l, 'metas').length === 2, 'respaldo juntar: días y metas');
  ok(j(l, 'retos').completos === 4, 'respaldo juntar: retos ' + l.retos); ok(j(l, 'ajustes').meta === 5 && j(l, 'equipo').agudo === 108, 'respaldo juntar: manda lo elegido aquí'); ok(l['otra-pagina'] === '"x"', 'respaldo juntar: no toca otras páginas'); ok((await midis(c)).length === 1 && j(l, 'ruta:' + idc)?.['todo:espera'] === 88, 'respaldo juntar: la misma canción no se repite');
  // archivos malos
  if (await c.isVisible('#hoja')) await c.locator('.persona').first().click(); await pausa(200); await c.click('#menu [data-s=ajustes]'); const antes = JSON.stringify(Object.entries(await ls(c)).sort());
  for (const [n, s] of [['otro archivo', 'hola'], ['cortado', txt.slice(0, txt.length / 2)], ['vacío', '{"app":"piano-debaq","version":1}'], ['más nuevo', '{"app":"piano-debaq","version":9}']]) { writeFileSync(SALIDA + 'mala.txt', s); await poner(c, SALIDA + 'mala.txt'); ok(/No se pudo restaurar/.test(await c.textContent('#hoja')), `respaldo ${n}: ${await c.textContent('#hoja .texto')}`); await c.click('#hoja button'); await pausa(100); }
  { const x = JSON.parse(txt); ok(x.hecha > 1e9, 'respaldo: lleva la versión que lo creó'); for (const [n, hecha, avisa] of [['app más nueva', x.hecha + 60, true], ['app más antigua', x.hecha - 60, false], ['sin versión', undefined, false]]) { writeFileSync(SALIDA + 'mala.txt', JSON.stringify({ ...x, hecha })); await poner(c, SALIDA + 'mala.txt'); const t = await c.textContent('#hoja'); ok(/versión anterior/.test(t) === avisa && /Guardar igual/.test(t) === avisa, `respaldo de ${n}: ${avisa ? 'avisa' : 'no avisa'}`); if (avisa) await foto(c, 'respaldo-antigua'); await c.click('#hoja button:has-text("Cancelar")'); await pausa(100); } }
  ok(JSON.stringify(Object.entries(await ls(c)).sort()) === antes, 'respaldo: los malos no cambian nada');
  const sucio = JSON.parse(txt); Object.assign(sucio.personas[0].datos, { dias: 'x', diario: [null, 3, {}], repaso: { q: 1 }, retos: [], abiertas: {}, medallas: 5, 'leccion:corderito': 'mil', 'otra-pagina': 'pisado' }); sucio.personas[0].color = 'red;x'; sucio.canciones.push({ id: 'dañada-1'.replace('ñ', 'n'), nombre: 'Rota', midi: '!!' }); writeFileSync(SALIDA + 'mala.txt', JSON.stringify(sucio));
  await poner(c, SALIDA + 'mala.txt'); await c.click('#hoja button:has-text("Restaurar")'); await c.waitForSelector('#hoja :text("Rota")'); await Promise.all([c.waitForEvent('load'), c.click('#hoja button:has-text("Seguir")')]); await c.waitForSelector('.unidad'); await pausa(300); l = await ls(c); ok(l['otra-pagina'] === '"x"' && j(l, 'dias')['2026-12-20'] === 700 && j(l, 'leccion:corderito') === -1, 'respaldo: datos raros no rompen ni pisan');
  if (await c.isVisible('#hoja')) await c.locator('.persona').first().click(); await c.click('#menu [data-s=premios]'); await c.waitForSelector('.barras'); await c.click('#menu [data-s=aprender]'); await c.waitForSelector('.reto'); ok(true, 'respaldo: la app sigue andando');
  // borrar a la primera persona no toca otras páginas
  await c.click('#quien'); await c.locator('.editar').first().click(); await c.click('text=Borrar persona'); await Promise.all([c.waitForEvent('load'), c.click('text=Sí, borrar')]); await c.waitForSelector('.unidad'); l = await ls(c); ok(l['otra-pagina'] === '"x"' && l['leccion:do-central'] === undefined, 'borrar persona: solo lo suyo');
};
casos.nuevas = async () => { // foto del comienzo de cada una, en cuatro páginas a la vez
  const T = ['Minueto en La menor', 'Coral en Mi menor', 'Minueto en Si bemol', 'Polonesa', 'Impertinencia', 'Minueto en Do menor', 'Tambourin', 'Rondó', 'Las tiernas', 'Preludio n.º 6', 'Gavota', 'Consolación', 'Sonatina en Si', 'La muerte', 'Marcha turca', 'Sonata n.º 20', 'Sonatina op', 'Invención n.º 13', 'Invención n.º 8', 'Balada', 'Patética', 'Momento', 'Vals en Si', 'Ensueño', 'Vieja canción', 'Preludio n.º 7', 'Barcarola', 'Maple'];
  await Promise.all([0, 1, 2, 3].map(async q => { const [p] = await pagina('nuevas' + q, 1180, 700, { abiertas: TODAS, usuarios: [{ id: '', nombre: 'Ana', color: '#d8431f' }], ajustes: { nivel: 'algo', pianoElegido: true, avisoFuerza: false } });
    for (let i = q; i < T.length; i += 4) { await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await p.fill('.buscar', T[i]); await p.locator('.fila-cancion .abrir').filter({ hasText: T[i] }).first().click(); await p.click('dialog button:has-text("Libre")'); await p.click('dialog .tarjetas button:has-text("Escuchar")'); await p.click('dialog .principal:visible'); await pausa(2300); await p.screenshot({ path: `${SALIDA}n-${String(i).padStart(2, '0')}.png`, clip: { x: 0, y: 0, width: 1180, height: 480 } }); await p.click('#volver'); for (let v = 0; v < 6; v++) { await pausa(120); await p.evaluate(() => document.querySelector('#hoja').close()); } } }));
  ok(true, 'nuevas: ' + T.length + ' abren y suenan');
};
const pide = process.argv[2]?.split(','); if (pide) for (const k in casos) if (!pide.includes(k)) delete casos[k];
const r = await Promise.allSettled(Object.values(casos).map(f => f()));
r.forEach((x, i) => x.status === 'rejected' && ok(false, Object.keys(casos)[i] + ': ' + x.reason));
await nav.close();

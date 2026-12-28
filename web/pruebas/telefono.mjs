// Celular horizontal y vertical.
import { CHROMIUM, SALIDA, SITIO, trasLaPrimera } from './base.mjs';
import { chromium } from 'playwright-core';
const n = await chromium.launch({ executablePath: CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { console.log(c ? 'ok   ' : 'FALLA', m); if (!c) process.exitCode = 1; };
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function tel(nombre, w, h) {
  const ctx = await n.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => ok(false, nombre + e));
  await p.goto(SITIO); await p.waitForSelector('.unidad'); await pausa(200);
  const f = x => p.screenshot({ path: `${SALIDA}t-${nombre}-${x}.png` });
  await p.fill('.nombre', 'Ana'); await p.click('#pregunta button'); await p.click('#pregunta button:has-text("Desde cero")'); await trasLaPrimera(p); await p.click('#pregunta button:has-text("Elegir por dibujo")'); await f('0pianos'); await p.click('.pianos button:has-text("36 blancas")'); await p.click('#pregunta button:has-text("Entendido")'); await pausa(600); await f('1aprender'); await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await pausa(300); await f('0canciones'); await p.click('#menu [data-s=premios]'); await pausa(200); await f('0premios'); await p.click('#menu [data-s=canciones]'); await p.waitForSelector('.cancion'); await p.click('.abrir:has-text("El puente")'); await p.waitForSelector('dialog[open]'); await pausa(300); await f('2ruta');
  await p.click('dialog button:has-text("Libre")'); await p.click('dialog button:has-text("Escuchar")'); await p.click('dialog .principal:visible'); await pausa(3200); await f('3toca');
  ok(!(await p.isVisible('#practica header')), `${nombre}: barra oculta al tocar`);
  await p.click('#pausa-flotante'); await pausa(200); await f('4pausa'); ok(await p.isVisible('#tocar'), `${nombre}: barra vuelve en pausa`);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${nombre}: nada se sale de la pantalla`);
}
await Promise.all([tel('iph', 844, 390), tel('saf', 750, 331), tel('ver', 390, 760)]);
await n.close();

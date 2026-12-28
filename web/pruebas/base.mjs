// Rutas y direcciones que comparten las pruebas.
import { mkdirSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

export const SRC = fileURLToPath(new URL('../src/', import.meta.url));
/** Capturas, audios y registros. No va al repositorio. */
export const SALIDA = fileURLToPath(new URL('./salida/', import.meta.url));
mkdirSync(SALIDA, { recursive: true });
export const CHROMIUM = process.env.CHROMIUM ?? '/usr/bin/chromium';
/** Lo compilado en `dist`. */
export const SITIO = 'http://localhost:4179/';
/** Servidor de desarrollo, para las pruebas que importan módulos de la app. */
export const DEV = 'http://localhost:4183/';

/** El camino, leído del código. */
export const camino = () => import('data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(readFileSync(SRC + 'camino.ts', 'utf8').replace(/export enum Ayuda \{[^}]*\}/, 'const Ayuda={Cascada:0,ConNombres:1,SoloTeclas:2,Ninguna:3};'))));

/** Tras elegir el nivel se abre la primera lección, y lo demás se pregunta después de tocarla: la da por tocada. */
export async function trasLaPrimera(p) {
  await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape');
  await p.evaluate(() => { localStorage['leccion:dedos-derecha'] = '60'; }); await p.reload(); await p.waitForSelector('#pregunta');
}

/** Para las pruebas que tocan sin piano: elige la pantalla cuando la app pregunta cómo escuchar. */
export const enPantalla = p => p.addInitScript(() => addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
  [...document.querySelectorAll('dialog[open] .como-oigo button')].find(b => b.textContent.includes('Toco en la pantalla'))?.click();
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] })));

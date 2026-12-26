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

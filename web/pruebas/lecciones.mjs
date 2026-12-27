// Toca nota por nota cada lección en el motor real, con pianos de 88 y 61 teclas.
import { SRC, camino } from './base.mjs';
import { readFileSync, existsSync } from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'; const S=SRC;
const m=await import(S+'wasm/motor.js'); m.initSync({module:readFileSync(S+'wasm/motor_bg.wasm')});
const cam=await camino();
const an=Object.fromEntries([...readFileSync(S+'catalogo.ts','utf8').match(/ANACRUSA[^{]*\{([^}]*)\}/)[1].matchAll(/'?([\w-]+)'?:\s*([\d.]+)/g)].map(x=>[x[1],+x[2]]));
let mal=0,n=0; const seg=[]; for(const l of cam.LECCIONES){ if(l.actividad) continue; const id=l.archivo??l.id; const t=[`lecciones/${id}.txt`,`canciones/${id}.txt`].find(f=>existsSync(S+f));
 for(const [g,a] of [[21,108],[36,96]]){ const x=t?m.Motor.desde_texto(readFileSync(S+t,'utf8')):m.Motor.desde_midi(new Uint8Array(readFileSync(S+`canciones/${id}.mid`)),an[id]??0); const c=x.compases(); x.ajustar_piano(g,a); x.configurar(0,l.manos??3); if(l.tramo){ if(l.tramo[1]>c.length-1){console.log('tramo largo',l.id,c.length-1);mal++;} x.tramo(...l.tramo);} else x.reiniciar();
  let k=0,toc=0; while(!x.terminado()&&k++<60000){ x.avanzar(.05); const e=x.esperadas(); if(x.esperando()) for(const q of e){x.tocar(q);toc++;} }
  if(!x.terminado()||x.puntaje()<99||!toc){ console.log('FALLA',l.id,g===21?'88':'61','fin',x.terminado(),'puntaje',x.puntaje(),'tocadas',toc,'mal',x.errores(),x.perdidas()); mal++; } n++; if(g===21&&l.tramo) seg.push([l.id,Math.round(c[l.tramo[1]]-c[l.tramo[0]])]); x.free(); } }
console.log(n,'pasadas,',mal,'problemas; trozos de',Math.min(...seg.map(s=>s[1])),'a',Math.max(...seg.map(s=>s[1])),'s');

// Las canciones del catálogo: que se puedan tocar enteras y que sigan de fácil a difícil, porque así se abren.
let antes=0,canciones=0; for(const [,id] of readFileSync(S+'catalogo.ts','utf8').matchAll(/^  p\('([\w-]+)'/gm)){ const t=[`lecciones/${id}.txt`,`canciones/${id}.txt`].find(f=>existsSync(S+f));
 const x=t?m.Motor.desde_texto(readFileSync(S+t,'utf8')):m.Motor.desde_midi(new Uint8Array(readFileSync(S+`canciones/${id}.mid`)),an[id]??0); const d=x.dificultad(3); if(d<antes-1e-9){ console.log('FALLA orden',id,d.toFixed(2),'va después de',antes.toFixed(2)); mal++; } antes=d;
 x.ajustar_piano(21,108); x.configurar(0,3); x.reiniciar(); let k=0; while(!x.terminado()&&k++<60000){ x.avanzar(.05); if(x.esperando()) for(const q of x.esperadas()) x.tocar(q); } if(!x.terminado()||x.puntaje()<99){ console.log('FALLA',id,'fin',x.terminado(),'puntaje',x.puntaje()); mal++; } canciones++; x.free(); }
console.log(canciones,'canciones,',mal,'problemas');

if (mal) process.exitCode = 1;

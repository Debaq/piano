// Melodías inventadas: que cuadren y se puedan tocar.
import { SRC } from './base.mjs';
import { readFileSync } from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'; const S=SRC;
const m=await import(S+'wasm/motor.js'); m.initSync({module:readFileSync(S+'wasm/motor_bg.wasm')});
const s=readFileSync(S+'lectura-datos.ts','utf8'); const I=await import('data:text/javascript,'+encodeURIComponent(stripTypeScriptTypes(s.slice(s.indexOf('const LETRAS =')))));
let mal=0; for(let n=1;n<=8;n++){ let lo=127,hi=0,notas=0,manos=new Set(),negras=0,rep=0,distintas=new Set(),salto=0; for(let i=0;i<400;i++){ const t=I.inventarMelodia(n); distintas.add(t); if(i===0&&process.argv[2]) console.log(t); let x; try{ x=m.Motor.desde_texto(t);}catch(e){console.log('FALLA',n,e,t);mal++;continue;}
 const d=x.notas(); let a; for(let k=0;k<d.length;k+=4){ lo=Math.min(lo,d[k]);hi=Math.max(hi,d[k]);manos.add(d[k+3]);notas++; if([1,3,6,8,10].includes(d[k]%12))negras++; }
 if(i<40){ x.ajustar_piano(36,96); x.configurar(0,3); x.poner_velocidad(1); x.reiniciar(); let k=0; while(!x.terminado()&&k++<20000){ x.avanzar(.05); if(x.esperando()) for(const q of x.esperadas()) x.tocar(q); } if(!x.terminado()||x.puntaje()<99){mal++;console.log('FALLA toca',n,x.puntaje());} } x.free(); }
 console.log('nivel',n,'distintas',distintas.size,'rango',lo,hi,'manos',[...manos].sort().join(''),'notas',Math.round(notas/400),'alteradas',Math.round(100*negras/notas)+'%'); } console.log('problemas',mal);

if (mal) process.exitCode = 1;

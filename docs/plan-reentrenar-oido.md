# Plan: reentrenar el Oído avanzado

Estado: pendiente. Se decide después de probar el Oído avanzado con pianos y aparatos reales.

## Cuándo vale la pena

Si en la sala real falla en alguno de estos puntos: acordes a volumen bajo, gente hablando o riendo, o demasiado peso para el teléfono.

## Etapas

Precios de Modal del 26-12-2026: A10 con 8 núcleos y 32 GB, US$1,62 por hora. El plan Starter incluye US$30 de cómputo al mes.

| Etapa | Horas | US$ |
|---|---|---|
| 0. Grabar 30–60 s en la sala con el mismo aparato y medir qué falla | – | 0 |
| 1. Comparar con el modelo de [huispaty/rtt](https://github.com/huispaty/rtt) (2025, Apache 2.0) | – | 0 |
| 2. Preparar MAESTRO: bajar 101 GB, dejar 21 GB a 16 kHz mono | ~3 sin GPU | ~1,5 |
| 3. Prueba corta para medir la velocidad por paso | 0,25 | ~0,5 |
| 4A. Ajustar un modelo existente (30 mil pasos) | 1–3 | 2–5 |
| 4B. Red nueva y más liviana desde cero (180 mil pasos y 3 ensayos) | 11–30 | 18–49 |

La velocidad por paso (0,15 a 0,4 s) es una estimación; la etapa 3 la confirma antes de seguir.
Tope de gasto en la cuenta: US$30. La 4B solo si la 4A no alcanza.

## Qué se le enseña

Mezclar MAESTRO con eco de salas, respuesta de parlantes y micrófonos de teléfono, volumen bajo, voces, risas y pianos digitales.

## Con qué se compara

| | Clásico | Avanzado actual |
|---|---|---|
| Notas sueltas esperadas | 67–97 % | 97–100 % |
| Acordes esperados | 87–98 % | 91–98 % |
| Retraso | 90 ms | 180 ms |

Notas de piano grabadas, con eco, volumen bajo, parlante, voces, risas y ventilador simulados.

MAESTRO es CC BY-NC-SA 4.0: vale mientras la app sea gratuita.

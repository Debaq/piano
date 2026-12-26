//! Análisis de una canción: separar manos, medir dificultad y dividir en trozos.

use crate::cancion::{Cancion, Nota, DERECHA, IZQUIERDA};

/// Asigna manos cuando el archivo trae todo junto. Recorre la canción probando
/// dónde cortar cada acorde y se queda con el recorrido más cómodo para ambas manos.
pub fn separar_manos(notas: &mut [Nota]) {
    separar_con(notas, [0.2, 0.3]);
}

/// Pesos: movimiento de la mano y distancia a su zona habitual.
pub(crate) fn separar_con(notas: &mut [Nota], [peso_mueve, peso_casa]: [f64; 2]) {
    if notas.is_empty() {
        return;
    }
    notas.sort_by(|a, b| a.inicio.total_cmp(&b.inicio).then(a.tono.cmp(&b.tono)));
    let mut tonos: Vec<f64> = notas.iter().map(|n| n.tono as f64).collect();
    tonos.sort_by(f64::total_cmp);
    let percentil = |p: f64| tonos[((tonos.len() - 1) as f64 * p) as usize];
    // Zona habitual de cada mano en esta canción.
    let casa = [percentil(0.15).min(57.0), percentil(0.8).max(62.0)];

    #[derive(Clone)]
    struct Camino {
        costo: f64,
        centro: [f64; 2],
        cuando: [f64; 2],
        cortes: Vec<usize>,
    }
    let mut grupos: Vec<(usize, usize)> = Vec::new();
    for i in 0..notas.len() {
        match grupos.last_mut() {
            Some(g) if notas[i].inicio - notas[g.0].inicio < 0.03 => g.1 = i + 1,
            _ => grupos.push((i, i + 1)),
        }
    }
    let mut caminos = vec![Camino { costo: 0.0, centro: casa, cuando: [-9.0; 2], cortes: vec![] }];
    for &(a, b) in &grupos {
        let t = notas[a].inicio;
        let mut acorde: Vec<f64> = notas[a..b].iter().map(|n| n.tono as f64).collect();
        acorde.sort_by(f64::total_cmp);
        let mut nuevos: Vec<Camino> = Vec::new();
        for corte in 0..=acorde.len() {
            let mejor = caminos
                .iter()
                .map(|c| {
                    let mut n = c.clone();
                    for (m, parte) in [&acorde[..corte], &acorde[corte..]].into_iter().enumerate() {
                        let (Some(lo), Some(hi)) = (parte.first(), parte.last()) else { continue };
                        let centro = (lo + hi) / 2.0;
                        let espera = (t - c.cuando[m]).max(0.05);
                        n.costo += (hi - lo - 12.0).max(0.0) * 5.0 + (parte.len() as f64 - 5.0).max(0.0) * 15.0;
                        n.costo += (centro - c.centro[m]).abs() * peso_mueve / (espera + 0.4).min(2.0);
                        n.costo += (centro - casa[m]).abs() * peso_casa;
                        n.centro[m] = centro;
                        n.cuando[m] = t;
                    }
                    if n.centro[0] > n.centro[1] {
                        n.costo += 6.0;
                    }
                    n
                })
                .min_by(|x, y| x.costo.total_cmp(&y.costo))
                .unwrap();
            nuevos.push(mejor);
        }
        for (corte, c) in nuevos.iter_mut().enumerate() {
            c.cortes.push(corte);
        }
        caminos = nuevos;
    }
    let mejor = caminos.into_iter().min_by(|x, y| x.costo.total_cmp(&y.costo)).unwrap();
    for (&(a, b), corte) in grupos.iter().zip(mejor.cortes) {
        let mut orden: Vec<usize> = (a..b).collect();
        orden.sort_by_key(|i| notas[*i].tono);
        for (k, i) in orden.into_iter().enumerate() {
            notas[i].mano = if k < corte { IZQUIERDA } else { DERECHA };
        }
    }
}

/// Parte de la canción (0 a 1) que dos manos pueden tocar: acordes de hasta cinco notas
/// por mano y una octava y media de ancho como mucho.
pub fn tocable(c: &Cancion) -> f64 {
    let (mut bien, mut total) = (0.0, 0.0);
    let mut i = 0;
    while i < c.notas.len() {
        let mut j = i;
        while j < c.notas.len() && c.notas[j].inicio - c.notas[i].inicio < 0.03 {
            j += 1;
        }
        let posible = [DERECHA, IZQUIERDA].iter().all(|m| {
            let t: Vec<u8> = c.notas[i..j].iter().filter(|n| n.mano == *m).map(|n| n.tono).collect();
            t.len() <= 5 && t.iter().max().unwrap_or(&0) - t.iter().min().unwrap_or(&0) <= 16
        });
        bien += posible as u8 as f64;
        total += 1.0;
        i = j;
    }
    // Más de 14 golpes por segundo no los toca nadie.
    let largo = (c.notas.last().unwrap().inicio - c.notas[0].inicio).max(1.0);
    bien / total * (14.0 / (total / largo)).min(1.0)
}

/// Dificultad de 1 a 10 tocando con `manos` (1 derecha, 2 izquierda, 3 ambas).
pub fn dificultad(c: &Cancion, manos: u8) -> f64 {
    let notas: Vec<&Nota> = c.notas.iter().filter(|n| n.mano & manos != 0).collect();
    if notas.is_empty() {
        return 0.0;
    }
    // Pulsaciones por segundo en el tramo más exigente (percentil 85 de ventanas de 2 s).
    let fin = notas.last().unwrap().inicio;
    let mut ritmo: Vec<f64> = Vec::new();
    let mut t = notas[0].inicio;
    while t <= fin {
        let dentro = notas.iter().filter(|n| n.inicio >= t && n.inicio < t + 2.0);
        let mut golpes = 0.0;
        let mut previo = -1.0;
        for n in dentro {
            golpes += if n.inicio - previo > 0.03 { 1.0 } else { 0.35 };
            previo = n.inicio;
        }
        ritmo.push(golpes / 2.0);
        t += 1.0;
    }
    ritmo.sort_by(f64::total_cmp);
    let rapidez = ritmo[((ritmo.len() - 1) as f64 * 0.85) as usize];

    let (mut saltos, mut anchos, mut movimientos) = (0.0, 0.0, 0.0f64);
    for mano in [DERECHA, IZQUIERDA] {
        let mut previo: Option<(f64, f64, f64)> = None;
        let mut i = 0;
        let mias: Vec<&&Nota> = notas.iter().filter(|n| n.mano == mano).collect();
        while i < mias.len() {
            let mut j = i;
            let (mut lo, mut hi) = (127.0f64, 0.0f64);
            while j < mias.len() && mias[j].inicio - mias[i].inicio < 0.03 {
                lo = lo.min(mias[j].tono as f64);
                hi = hi.max(mias[j].tono as f64);
                j += 1;
            }
            if let Some((plo, phi, pt)) = previo {
                // Distancia fuera de la posición de cinco dedos, más costosa cuanto menos tiempo hay.
                let lejos = ((hi - plo).abs().max((phi - lo).abs()) - 7.0).max(0.0);
                saltos += lejos / (mias[i].inicio - pt).clamp(0.15, 2.0).sqrt();
            }
            anchos += ((j - i) as f64 - 1.0) + (hi - lo - 7.0).max(0.0) * 0.3;
            movimientos += 1.0;
            previo = Some((lo, hi, mias[i].inicio));
            i = j;
        }
    }
    let negras = notas.iter().filter(|n| [1, 3, 6, 8, 10].contains(&(n.tono % 12))).count() as f64 / notas.len() as f64;
    let teclas = notas.iter().map(|n| n.tono).collect::<std::collections::HashSet<_>>().len() as f64;
    let ambas = manos == 3 && notas.iter().any(|n| n.mano == 1) && notas.iter().any(|n| n.mano == 2);
    let x = 0.62 * rapidez
        + 0.28 * saltos / movimientos
        + 0.7 * anchos / movimientos
        + 2.0 * negras
        + 0.045 * teclas
        + if ambas { 0.35 } else { 0.0 };
    // Escala suave: los valores altos se comprimen hacia 10.
    (1.0 + 9.0 * (1.0 - (-(x - 0.7).max(0.0) / 5.2).exp())).min(10.0)
}

/// Compases donde empieza cada trozo, más el final. Busca frases de unos 8 a 14 segundos
/// que corten donde menos notas quedan sonando.
pub fn trozos(c: &Cancion) -> Vec<u32> {
    let n = c.compases.len() - 1;
    let medio = c.compases[n] / n as f64;
    let ideal = [2, 4, 8, 16].into_iter().min_by(|a, b| {
        let d = |k: &usize| (*k as f64 * medio / 10.0).ln().abs();
        d(a).total_cmp(&d(b))
    }).unwrap();
    let mut cortes = vec![0u32];
    let mut a = 0;
    while n - a > ideal + ideal / 2 {
        let b = (a + ideal - ideal / 4..=a + ideal + ideal / 4)
            .min_by(|x, y| {
                let costo = |b: usize| {
                    let t = c.compases[b];
                    let cruzan = c.notas.iter().filter(|n| n.inicio < t - 0.05 && n.inicio + n.duracion > t + 0.05).count();
                    cruzan as f64 + (b as f64 - (a + ideal) as f64).abs() * 1.5
                };
                costo(*x).total_cmp(&costo(*y))
            })
            .unwrap();
        cortes.push(b as u32);
        a = b;
    }
    cortes.push(n as u32);
    cortes
}

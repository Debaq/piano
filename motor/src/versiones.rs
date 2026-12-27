//! Versiones de una canción: una más fácil y otra con más cuerpo, sacadas de la original.

use crate::analisis::dificultad;
use crate::cancion::{Cancion, Nota, DERECHA, IZQUIERDA};

/// Dos golpes de la melodía más juntos que esto, en segundos, son adorno.
const APRETADO: f64 = 0.2;
/// En el Desafío, una octava necesita al menos este tiempo para llegar.
const HOLGADO: f64 = 0.24;

/// Los golpes de una mano: índices de las notas que parten juntas, de grave a agudo.
fn golpes(notas: &[Nota], mano: u8) -> Vec<Vec<usize>> {
    let mut g: Vec<Vec<usize>> = Vec::new();
    for (i, n) in notas.iter().enumerate().filter(|(_, n)| n.mano == mano) {
        match g.last_mut() {
            Some(u) if n.inicio - notas[u[0]].inicio < 0.03 => u.push(i),
            _ => g.push(vec![i]),
        }
    }
    for u in &mut g {
        u.sort_by_key(|i| notas[*i].tono);
    }
    g
}

fn cae(donde: &[f64], t: f64) -> bool {
    donde.iter().any(|p| (p - t).abs() < 0.03)
}

/// Alarga cada nota hasta la siguiente, o hasta el fin de su compás, y le pone la figura que le toca.
fn alargar(c: &Cancion, notas: &mut [Nota]) {
    for i in 0..notas.len() {
        let n = &notas[i];
        let k = c.compases.partition_point(|x| *x <= n.inicio + 1e-6).clamp(1, c.compases.len() - 1);
        let (a, b) = (c.compases[k - 1], c.compases[k]);
        let hasta = notas.get(i + 1).map_or(b, |s| s.inicio.min(b));
        let por_negra = (b - a) / c.negras_compas.get(k - 1).copied().unwrap_or(4.0).max(0.25);
        let negras = ((hasta - n.inicio) / por_negra * 4.0).round() / 4.0;
        if hasta - n.inicio > n.duracion + 0.03 && negras > 0.0 {
            notas[i].duracion = hasta - notas[i].inicio;
            notas[i].negras = negras;
        }
    }
}

/// La melodía sola, sin adornos rápidos, y un bajo o dos por compás.
pub fn facil(c: &Cancion) -> Cancion {
    let mut melodia: Vec<Nota> = Vec::new();
    for g in golpes(&c.notas, DERECHA) {
        let n = c.notas[*g.last().unwrap()].clone();
        match melodia.last_mut() {
            Some(u) if n.inicio - u.inicio < APRETADO => {
                if cae(&c.pulsos, n.inicio) && !cae(&c.pulsos, u.inicio) {
                    *u = n;
                }
            }
            _ => melodia.push(n),
        }
    }
    let mut bajo: Vec<Nota> = Vec::new();
    let izquierda = golpes(&c.notas, IZQUIERDA);
    for v in c.compases.windows(2) {
        // En compases largos cabe otro a la mitad.
        let partes = if v[1] - v[0] > 1.7 && c.pulsos.iter().filter(|p| **p > v[0] - 0.01 && **p < v[1] - 0.01).count() % 2 == 0 { 2 } else { 1 };
        let largo = (v[1] - v[0]) / partes as f64;
        for k in 0..partes {
            let (a, b) = (v[0] + k as f64 * largo - 0.01, v[0] + (k + 1) as f64 * largo - 0.01);
            if let Some(g) = izquierda.iter().find(|g| (a..b).contains(&c.notas[g[0]].inicio)) {
                bajo.push(Nota { dedo: 0, ..c.notas[g[0]].clone() });
            }
        }
    }
    // Sin una de las manos no hay qué simplificar: queda la que esté.
    alargar(c, &mut melodia);
    alargar(c, &mut bajo);
    con_notas(c, melodia.into_iter().chain(bajo).collect())
}

/// La melodía y el bajo en octavas, en los pulsos en que la mano alcanza a llegar.
pub fn desafio(c: &Cancion) -> Cancion {
    let entera = con_octavas(c, &c.pulsos);
    // En una canción muy fácil sería un salto enorme: ahí van solo al comienzo del compás.
    if dificultad(&entera, 3) > dificultad(c, 3) + 2.2 { con_octavas(c, &c.compases) } else { entera }
}

fn con_octavas(c: &Cancion, donde: &[f64]) -> Cancion {
    let mut notas = c.notas.clone();
    for (mano, sentido) in [(DERECHA, -12i32), (IZQUIERDA, -12)] {
        let g = golpes(&c.notas, mano);
        for (i, u) in g.iter().enumerate() {
            let n = &c.notas[u[0]];
            let libre = |j: Option<&Vec<usize>>| j.is_none_or(|j| (c.notas[j[0]].inicio - n.inicio).abs() >= HOLGADO);
            let otra = n.tono as i32 + sentido;
            // La derecha no baja hasta donde está tocando la izquierda.
            let choca = c.notas.iter().any(|x| x.mano != mano && x.inicio < n.inicio + n.duracion && x.inicio + x.duracion > n.inicio + 0.01
                && if mano == DERECHA { x.tono as i32 >= otra } else { x.tono as i32 == otra });
            if u.len() == 1 && cae(donde, n.inicio) && otra >= 24 && !choca && libre(g.get(i + 1)) && (i == 0 || libre(g.get(i - 1))) {
                notas.push(Nota { tono: otra as u8, dedo: 0, ..n.clone() });
            }
        }
    }
    // La digitación escrita era para notas sueltas.
    notas.iter_mut().for_each(|n| n.dedo = 0);
    con_notas(c, notas)
}

fn con_notas(c: &Cancion, mut notas: Vec<Nota>) -> Cancion {
    notas.sort_by(|a, b| a.inicio.total_cmp(&b.inicio).then(a.tono.cmp(&b.tono)));
    Cancion { notas, signos: vec![], ..c.clone() }
}

#[cfg(test)]
mod tests {
    use super::*;

    const VALS: &str = "bpm=100\npulsos=3\nD: E5+G5:1 F5:.25 E5:.25 D5:.5 C5:1 | G4:3 |\nI: C3:1 E3+G3:1 E3+G3:1 | C3:1 E3+G3:1 E3+G3:1 |";

    #[test]
    fn facil_deja_melodia_y_bajo() {
        let c = Cancion::desde_texto(VALS).unwrap();
        let f = facil(&c);
        let tonos = |m: u8| f.notas.iter().filter(|n| n.mano == m).map(|n| (n.tono, n.negras)).collect::<Vec<_>>();
        // Se van las semicorcheas de paso y el Fa que queda dura hasta el Re.
        assert_eq!(tonos(DERECHA), vec![(79, 1.0), (77, 0.5), (74, 0.5), (72, 1.0), (67, 3.0)]);
        assert_eq!(tonos(IZQUIERDA), vec![(48, 3.0), (48, 3.0)]);
        assert!(dificultad(&f, 3) < dificultad(&c, 3) - 0.4);
    }

    #[test]
    fn desafio_suma_octavas_sin_tocar_lo_demas() {
        let c = Cancion::desde_texto(VALS).unwrap();
        let d = desafio(&c);
        assert!(c.notas.iter().all(|n| d.notas.iter().any(|x| x.tono == n.tono && x.inicio == n.inicio)));
        assert!(d.notas.iter().any(|n| n.tono == 36));
        assert!(dificultad(&d, 3) > dificultad(&c, 3));
    }
}

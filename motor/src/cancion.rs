//! Canciones: desde notación de texto propia o desde archivos MIDI.

use crate::signos::{self, Lector, Signo, ACENTO, STACCATO};
use midly::{MetaMessage, MidiMessage, Smf, Timing, TrackEventKind};
use std::collections::HashMap;

pub const DERECHA: u8 = 1;
pub const IZQUIERDA: u8 = 2;

#[derive(Clone, Debug, PartialEq)]
pub struct Nota {
    pub tono: u8,
    /// Segundos a velocidad original.
    pub inicio: f64,
    pub duracion: f64,
    pub mano: u8,
    /// 1 a 5, o 0 si no hay digitación.
    pub dedo: u8,
    /// Duración en negras, para dibujar la figura.
    pub negras: f64,
}

#[derive(Clone, Debug)]
pub struct Cancion {
    pub notas: Vec<Nota>,
    /// Inicio de cada compás, más el final del último.
    pub compases: Vec<f64>,
    /// Cuánto dura cada compás, en negras.
    pub negras_compas: Vec<f64>,
    pub pulsos: Vec<f64>,
    /// Las teclas negras se escriben con bemoles en vez de sostenidos.
    pub bemoles: bool,
    /// Matices, ligaduras, staccato y pedal. Los traen la notación propia y los MIDI de la app.
    pub signos: Vec<Signo>,
}

impl Cancion {
    fn nueva(mut notas: Vec<Nota>, compases: Vec<f64>, negras_compas: Vec<f64>, pulsos: Vec<f64>, bemoles: bool) -> Result<Self, String> {
        if notas.is_empty() {
            return Err("La canción no tiene notas".into());
        }
        notas.sort_by(|a, b| a.inicio.total_cmp(&b.inicio).then(a.tono.cmp(&b.tono)));
        // Dos voces en la misma tecla a la vez: es una sola pulsación.
        let mut unicas: Vec<Nota> = Vec::with_capacity(notas.len());
        for n in notas {
            match unicas.iter_mut().rev().take_while(|u| n.inicio - u.inicio < 0.01).find(|u| u.tono == n.tono) {
                Some(u) => {
                    u.duracion = u.duracion.max(n.duracion);
                    u.negras = u.negras.max(n.negras);
                }
                None => unicas.push(n),
            }
        }
        Ok(Cancion { notas: unicas, compases, negras_compas, pulsos, bemoles, signos: vec![] })
    }

    /// Formato: `bpm=90`, `pulsos=4`, y líneas `D:` / `I:` con notas.
    /// `C4` dura un pulso, `C4:2` dos, `C4+E4` es acorde, `-` silencio, `|` cierra compás.
    /// `C4'` es staccato y `C4^` acento, después de la duración: `C4:.5'`.
    /// Sueltos: `( )` ligadura, `pp p mf f ff` matices, `<` y `>` reguladores hasta `!` o el próximo matiz, `Ped *` pedal.
    /// Digitación: `C4@1`, o `posD=C4` / `posI=C3` para una posición de cinco dedos desde esa tecla.
    pub fn desde_texto(texto: &str) -> Result<Self, String> {
        let (mut bpm, mut pulsos) = (90.0, 4.0);
        let mut avance = [0.0f64; 3];
        let mut posicion: [Option<u8>; 3] = [None; 3];
        let mut notas = Vec::new();
        let mut lectores: [Lector; 3] = Default::default();
        for linea in texto.lines().map(str::trim).filter(|l| !l.is_empty()) {
            if let Some((clave, valor)) = linea.split_once('=') {
                if let Some(mano) = ["posD", "posI"].iter().position(|c| *c == clave.trim()) {
                    posicion[mano + 1] = Some(tono(valor.trim())?);
                    continue;
                }
                let valor: f64 = valor.trim().parse().map_err(|_| format!("Valor inválido: {linea}"))?;
                if valor <= 0.0 {
                    return Err(format!("Valor inválido: {linea}"));
                }
                match clave.trim() {
                    "bpm" => bpm = valor,
                    "pulsos" => pulsos = valor,
                    _ => return Err(format!("Clave desconocida: {clave}")),
                }
                continue;
            }
            let (mano, resto) = match linea.split_at_checked(2) {
                Some(("D:", r)) => (DERECHA, r),
                Some(("I:", r)) => (IZQUIERDA, r),
                _ => return Err(format!("Línea desconocida: {linea}")),
            };
            let pos = &mut avance[mano as usize];
            let lector = &mut lectores[mano as usize];
            for ficha in resto.split_whitespace() {
                if ficha == "|" {
                    let c = *pos / pulsos;
                    if (c - c.round()).abs() > 1e-6 {
                        return Err(format!("Compás descuadrado en el pulso {pos}: {linea}"));
                    }
                    continue;
                }
                if lector.ficha(ficha, *pos)? {
                    continue;
                }
                let (ficha, toque) = match ficha.char_indices().last() {
                    Some((i, '\'')) => (&ficha[..i], Some(STACCATO)),
                    Some((i, '^')) => (&ficha[..i], Some(ACENTO)),
                    _ => (ficha, None),
                };
                let (tonos, dur) = match ficha.split_once(':') {
                    Some((t, d)) => (t, d.parse::<f64>().map_err(|_| format!("Duración inválida: {ficha}"))?),
                    None => (ficha, 1.0),
                };
                if tonos != "-" {
                    lector.nota(*pos);
                    lector.signos.extend(toque.map(|t| (t, *pos, *pos)));
                    for t in tonos.split('+') {
                        let (nombre, dedo) = match t.split_once('@') {
                            Some((n, d)) => {
                                (n, d.parse().ok().filter(|d| (1..=5).contains(d)).ok_or(format!("Dedo inválido: {t}"))?)
                            }
                            None => (t, 0),
                        };
                        let tono = tono(nombre)?;
                        let dedo = if dedo > 0 { dedo } else { dedo_en(posicion[mano as usize], tono, mano) };
                        notas.push(Nota {
                            tono,
                            dedo,
                            negras: dur,
                            inicio: *pos * 60.0 / bpm,
                            duracion: dur * 60.0 / bpm,
                            mano,
                        });
                    }
                }
                *pos += dur;
            }
        }
        let total = (avance[1].max(avance[2]) / pulsos).ceil() as usize;
        let compases = (0..=total).map(|c| c as f64 * pulsos * 60.0 / bpm).collect();
        let pulsaciones = (0..=(total as f64 * pulsos) as usize).map(|p| p as f64 * 60.0 / bpm).collect();
        let bemoles = texto.split_whitespace().any(|f| f.as_bytes().get(1) == Some(&b'b') && f.as_bytes()[0].is_ascii_uppercase());
        let mut c = Cancion::nueva(notas, compases, vec![pulsos; total], pulsaciones, bemoles)?;
        for (mano, l) in lectores.iter().enumerate() {
            l.terminar()?;
            let seg = 60.0 / bpm;
            c.signos.extend(l.signos.iter().map(|&(clase, a, b)| Signo { clase, inicio: a * seg, fin: b * seg, mano: mano as u8 }));
        }
        c.signos.sort_by(|a, b| a.inicio.total_cmp(&b.inicio));
        Ok(c)
    }

    /// `anacrusa`: negras antes del primer compás completo.
    pub fn desde_midi(bytes: &[u8], anacrusa: f64) -> Result<Self, String> {
        let smf = Smf::parse(bytes).map_err(|e| format!("MIDI inválido: {e}"))?;
        let mut tempos: Vec<(u64, f64)> = vec![(0, 500_000.0)];
        let mut cifras: Vec<(u64, f64, f64)> = vec![(0, 4.0, 1.0)]; // negras por compás y por pulso
        let mut bemoles = false;
        let mut pistas: Vec<Vec<(u8, u64, u64)>> = Vec::new();
        let mut pianos: Vec<bool> = Vec::new();
        let mut fin = 0u64;
        let mut signos: Vec<(u64, (u8, u8, u64))> = Vec::new();

        for pista in &smf.tracks {
            let mut t = 0u64;
            let mut abiertas: HashMap<(u8, u8), Vec<u64>> = HashMap::new();
            let mut notas = Vec::new();
            let mut programa = 0u8;
            for ev in pista {
                t += ev.delta.as_int() as u64;
                match ev.kind {
                    TrackEventKind::Meta(MetaMessage::Tempo(us)) => tempos.push((t, us.as_int() as f64)),
                    TrackEventKind::Meta(MetaMessage::TimeSignature(n, d, _, _)) if n > 0 => {
                        let figura = 4.0 / 2f64.powi(d as i32);
                        let pulso = if n > 3 && n % 3 == 0 && d >= 3 { figura * 3.0 } else { figura };
                        cifras.push((t, n as f64 * figura, pulso))
                    }
                    TrackEventKind::Meta(MetaMessage::KeySignature(k, _)) => bemoles |= k < 0,
                    TrackEventKind::Meta(MetaMessage::Text(x)) => signos.extend(signos::de_midi(x).map(|s| (t, s))),
                    TrackEventKind::Midi { channel, message } if channel.as_int() != 9 => {
                        let (tecla, enciende) = match message {
                            MidiMessage::NoteOn { key, vel } => (key.as_int(), vel.as_int() > 0),
                            MidiMessage::NoteOff { key, .. } => (key.as_int(), false),
                            MidiMessage::ProgramChange { program } => {
                                programa = program.as_int();
                                continue;
                            }
                            _ => continue,
                        };
                        let pila = abiertas.entry((channel.as_int(), tecla)).or_default();
                        if enciende {
                            pila.push(t);
                        } else if !pila.is_empty() {
                            notas.push((tecla, pila.remove(0), t));
                        }
                    }
                    _ => {}
                }
            }
            for ((_, tecla), pila) in abiertas {
                notas.extend(pila.into_iter().map(|ini| (tecla, ini, t)));
            }
            fin = fin.max(notas.iter().map(|n| n.2).max().unwrap_or(0));
            if !notas.is_empty() {
                pistas.push(notas);
                pianos.push(programa < 8);
            }
        }
        // Con varios instrumentos, solo interesa el piano (si lo hay).
        if pianos.iter().any(|p| *p) {
            let mut es = pianos.iter();
            pistas.retain(|_| *es.next().unwrap());
        }

        tempos.sort_by_key(|x| x.0);
        cifras.sort_by_key(|x| x.0);
        let (tpq, fijo) = match smf.header.timing {
            Timing::Metrical(n) => (n.as_int().max(1) as f64, None),
            Timing::Timecode(fps, sub) => {
                let por_seg = fps.as_f32() as f64 * sub.max(1) as f64;
                (por_seg / 2.0, Some(por_seg)) // compases a 120 bpm nominales
            }
        };
        let segundos = |tick: f64| -> f64 {
            if let Some(por_seg) = fijo {
                return tick / por_seg;
            }
            let mut s = 0.0;
            for (i, &(ini, us)) in tempos.iter().enumerate() {
                if ini as f64 >= tick {
                    break;
                }
                let hasta = tempos.get(i + 1).map_or(tick, |x| (x.0 as f64).min(tick));
                s += (hasta - ini as f64) * us / 1e6 / tpq;
            }
            s
        };

        // Dos pistas bien separadas son las dos manos. Si no, se deducen.
        let media = |p: &Vec<(u8, u64, u64)>| p.iter().map(|n| n.0 as f64).sum::<f64>() / p.len() as f64;
        let separadas = pistas.len() == 2 && (media(&pistas[0]) - media(&pistas[1])).abs() > 5.0;
        let aguda = (0..pistas.len()).max_by(|&a, &b| media(&pistas[a]).total_cmp(&media(&pistas[b])));
        let mut notas = Vec::new();
        for (i, p) in pistas.iter().enumerate() {
            for &(tono, ini, f) in p {
                let derecha = Some(i) == aguda;
                let inicio = segundos(ini as f64);
                notas.push(Nota {
                    tono,
                    inicio,
                    duracion: (segundos(f as f64) - inicio).max(0.05),
                    mano: if derecha { DERECHA } else { IZQUIERDA },
                    dedo: 0,
                    negras: (f - ini) as f64 / tpq,
                });
            }
        }

        if !separadas {
            crate::analisis::separar_manos(&mut notas);
        }

        let mut compases = vec![0.0];
        let mut negras_compas = Vec::new();
        let mut pulsos = Vec::new();
        let mut tick = anacrusa * tpq;
        if tick > 0.0 {
            compases.push(segundos(tick));
            negras_compas.push(anacrusa);
        }
        // Al menos un compás, aunque todas las notas estén en el comienzo y sin duración.
        while compases.len() < 2 || tick < fin as f64 {
            let (negras, pulso) = cifras.iter().rev().find(|c| c.0 as f64 <= tick + 0.5).map_or((4.0, 1.0), |c| (c.1, c.2));
            for p in 0..(negras / pulso).round() as usize {
                pulsos.push(segundos(tick + p as f64 * pulso * tpq));
            }
            tick += (negras * tpq).max(1.0);
            negras_compas.push(negras);
            compases.push(segundos(tick));
        }
        pulsos.push(segundos(tick));
        let mut c = Cancion::nueva(notas, compases, negras_compas, pulsos, bemoles)?;
        c.signos = signos.into_iter().map(|(t, (clase, mano, largo))| Signo { clase, mano, inicio: segundos(t as f64), fin: segundos((t + largo) as f64) }).collect();
        c.signos.sort_by(|a, b| a.inicio.total_cmp(&b.inicio));
        Ok(c)
    }
}

/// Dedo en una posición de cinco teclas blancas: el pulgar empieza en la derecha, el meñique en la izquierda.
fn dedo_en(base: Option<u8>, tono: u8, mano: u8) -> u8 {
    const GRADO: [Option<i32>; 12] =
        [Some(0), None, Some(1), None, Some(2), Some(3), None, Some(4), None, Some(5), None, Some(6)];
    let grado = |t: u8| GRADO[t as usize % 12].map(|g| t as i32 / 12 * 7 + g);
    match (base.and_then(grado), grado(tono)) {
        (Some(b), Some(t)) if (0..5).contains(&(t - b)) => {
            (if mano == DERECHA { t - b + 1 } else { 5 - (t - b) }) as u8
        }
        _ => 0,
    }
}

fn tono(s: &str) -> Result<u8, String> {
    let malo = || format!("Nota inválida: {s}");
    let mut letras = s.chars();
    let base = match letras.next().ok_or_else(malo)? {
        'C' => 0,
        'D' => 2,
        'E' => 4,
        'F' => 5,
        'G' => 7,
        'A' => 9,
        'B' => 11,
        _ => return Err(malo()),
    };
    let resto = letras.as_str();
    let (alt, octava) = match resto.chars().next() {
        Some('#') => (1, &resto[1..]),
        Some('b') => (-1, &resto[1..]),
        _ => (0, resto),
    };
    let octava: i32 = octava.parse().map_err(|_| malo())?;
    u8::try_from((octava + 1) * 12 + base + alt).ok().filter(|t| *t < 128).ok_or_else(malo)
}

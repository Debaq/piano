//! Signos de expresión de la notación propia: qué dibuja la partitura y cómo suenan cuando toca la app.

use crate::cancion::Nota;

pub const LIGADURA: u8 = 0;
pub const CRESCENDO: u8 = 1;
pub const DIMINUENDO: u8 = 2;
pub const PEDAL: u8 = 3;
pub const STACCATO: u8 = 5;
pub const ACENTO: u8 = 6;
/// De aquí en adelante, el matiz: pp, p, mf, f, ff, mp.
pub const MATIZ: u8 = 10;
const MATICES: [&str; 6] = ["pp", "p", "mf", "f", "ff", "mp"];
/// Volumen de cada matiz. Sin matiz escrito se toca como mf.
const FUERZA: [f64; 6] = [0.45, 0.65, 1.0, 1.25, 1.42, 0.82];

#[derive(Clone, Debug, PartialEq)]
pub struct Signo {
    pub clase: u8,
    /// Segundos a velocidad original. En los que no se extienden, `fin` es igual a `inicio`.
    pub inicio: f64,
    pub fin: f64,
    pub mano: u8,
}

/// Los MIDI de la app traen sus signos como textos `s:clase:mano:largo`, con el largo en ticks. Devuelve [clase, mano, largo].
pub fn de_midi(texto: &[u8]) -> Option<(u8, u8, u64)> {
    let mut partes = std::str::from_utf8(texto).ok()?.strip_prefix("s:")?.split(':');
    let (clase, mano, largo) = (partes.next()?.parse().ok()?, partes.next()?.parse().ok()?, partes.next()?.parse().ok()?);
    let vale = clase < MATIZ + MATICES.len() as u8 && (1..=2).contains(&mano);
    vale.then_some((clase, mano, largo))
}

/// Va juntando los signos de una mano mientras se lee su línea. Todo en pulsos.
#[derive(Default)]
pub struct Lector {
    ligadura: Option<Option<f64>>,
    ultima: f64,
    regulador: Option<(u8, f64)>,
    pedal: Option<f64>,
    pub signos: Vec<(u8, f64, f64)>,
}

impl Lector {
    /// Una ficha suelta: `(` `)` ligadura, `<` `>` regulador hasta `!` o el próximo matiz, `Ped` `*` pedal, o un matiz.
    /// Devuelve si era un signo.
    pub fn ficha(&mut self, f: &str, pos: f64) -> Result<bool, String> {
        match f {
            "(" if self.ligadura.is_none() => self.ligadura = Some(None),
            ")" => match self.ligadura.take() {
                Some(Some(ini)) if self.ultima > ini => self.signos.push((LIGADURA, ini, self.ultima)),
                _ => return Err(format!("Ligadura sin notas que unir en el pulso {pos}")),
            },
            "<" | ">" => {
                self.cerrar_regulador(pos)?;
                self.regulador = Some((if f == "<" { CRESCENDO } else { DIMINUENDO }, pos));
            }
            "!" if self.regulador.is_some() => self.cerrar_regulador(pos)?,
            "Ped" if self.pedal.is_none() => self.pedal = Some(pos),
            "*" => match self.pedal.take() {
                Some(ini) if pos > ini => self.signos.push((PEDAL, ini, pos)),
                _ => return Err(format!("Pedal sin pisar en el pulso {pos}")),
            },
            "(" | "!" | "Ped" => return Err(format!("Signo fuera de lugar en el pulso {pos}: {f}")),
            _ => {
                let Some(k) = MATICES.iter().position(|m| *m == f) else { return Ok(false) };
                self.cerrar_regulador(pos)?;
                self.signos.push((MATIZ + k as u8, pos, pos));
            }
        }
        Ok(true)
    }

    fn cerrar_regulador(&mut self, pos: f64) -> Result<(), String> {
        if let Some((clase, ini)) = self.regulador.take() {
            if pos <= ini {
                return Err(format!("Regulador vacío en el pulso {pos}"));
            }
            self.signos.push((clase, ini, pos));
        }
        Ok(())
    }

    /// Suena una nota o acorde en `pos`.
    pub fn nota(&mut self, pos: f64) {
        self.ultima = pos;
        if let Some(ini @ None) = &mut self.ligadura {
            *ini = Some(pos);
        }
    }

    pub fn terminar(&self) -> Result<(), String> {
        if self.ligadura.is_some() || self.regulador.is_some() || self.pedal.is_some() {
            return Err("Quedó un signo sin cerrar".into());
        }
        Ok(())
    }
}

/// Cómo suena una nota: [duración en segundos, volumen respecto de lo normal].
/// El pedal alarga solo si `con_pedal`: con el micrófono abierto, la resonancia se confundiría con el piano.
pub fn sonido(signos: &[Signo], n: &Nota, con_pedal: bool) -> (f64, f64) {
    let aqui = |s: &&Signo| s.mano == n.mano && (s.inicio - n.inicio).abs() < 0.01;
    let mut dura = n.duracion;
    if signos.iter().filter(aqui).any(|s| s.clase == STACCATO) {
        dura *= 0.45;
    }
    if con_pedal {
        if let Some(p) = signos.iter().find(|s| s.clase == PEDAL && n.inicio >= s.inicio - 0.01 && n.inicio < s.fin - 0.01) {
            dura = dura.max(p.fin - n.inicio);
        }
    }
    let mut fuerza = fuerza_en(signos, n.inicio);
    if signos.iter().filter(aqui).any(|s| s.clase == ACENTO) {
        fuerza *= 1.3;
    }
    (dura, fuerza.min(1.42))
}

fn matiz_en(signos: &[Signo], t: f64) -> f64 {
    signos.iter().filter(|s| s.clase >= MATIZ && s.inicio <= t + 0.01)
        .max_by(|a, b| a.inicio.total_cmp(&b.inicio))
        .map_or(1.0, |s| FUERZA[(s.clase - MATIZ) as usize])
}

fn fuerza_en(signos: &[Signo], t: f64) -> f64 {
    let base = matiz_en(signos, t);
    // El último regulador empezado manda hasta el próximo matiz; sin uno, sube o baja un grado y ahí se queda.
    let Some(r) = signos.iter().filter(|s| (s.clase == CRESCENDO || s.clase == DIMINUENDO) && s.inicio <= t + 0.01)
        .max_by(|a, b| a.inicio.total_cmp(&b.inicio)) else { return base };
    if signos.iter().any(|s| s.clase >= MATIZ && s.inicio > r.inicio + 0.01 && s.inicio <= t + 0.01) {
        return base;
    }
    let llega = signos.iter().find(|s| s.clase >= MATIZ && (s.inicio - r.fin).abs() < 0.01).map_or(
        base * if r.clase == CRESCENDO { 1.3 } else { 0.7 },
        |s| FUERZA[(s.clase - MATIZ) as usize],
    );
    base + (llega - base) * ((t - r.inicio) / (r.fin - r.inicio)).clamp(0.0, 1.0)
}

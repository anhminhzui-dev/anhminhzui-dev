//! HCC_014 — browser build of the frozen Rust alignment test.
//! score, probe, the shift and alarm come from gate.rs. Only empty XY margins are omitted.
//! Rebuild alongside ai.runs and ref.runs with the command in README.txt.
use std::cell::RefCell;
const W: usize = 352;
const H: usize = 240;
const P: usize = W * H;
const N: usize = P * 63;
fn score(r: &[u8], a: &[u8], plane: usize, shift: i32, den: usize) -> f64 {
    let d = plane * shift.unsigned_abs() as usize;
    let (r, a) = if shift >= 0 {
        (&r[d..], a)
    } else {
        (r, &a[d..])
    };
    let both = r.iter().zip(a).filter(|&(&x, &y)| x == 1 && y == 1).count();
    2. * both as f64 / den as f64
}
fn probe(r: &[u8], a: &[u8], plane: usize) -> (f64, i32, f64) {
    let n = r.iter().chain(a.iter()).map(|&x| x as usize).sum();
    let raw = score(r, a, plane, 0, n);
    let (mut best, mut delta) = (raw, 0);
    for z in -5..=5 {
        let v = score(r, a, plane, z, n);
        if v > best {
            best = v;
            delta = z;
        }
    }
    (raw, delta, best - raw)
}

fn unpack(data: &[u8], count: usize) -> Vec<u8> {
    assert_eq!(data.len() % 6, 0);
    let mut mask = vec![0; N];
    let mut end = 0;
    for run in data.chunks_exact(6) {
        let i = u32::from_le_bytes(run[0..4].try_into().unwrap()) as usize;
        let len = u16::from_le_bytes(run[4..6].try_into().unwrap()) as usize;
        assert!(i >= end && len > 0 && i % W + len <= W);
        end = i + len;
        mask[i..end].fill(1);
    }
    assert_eq!(mask.iter().filter(|&&x| x == 1).count(), count);
    mask
}
struct Case {
    reference: Vec<u8>,
    original: Vec<u8>,
    current: Vec<u8>,
    section: Vec<u8>,
}
impl Case {
    fn new() -> Self {
        let original = unpack(include_bytes!("ai.runs"), 780313);
        Self {
            reference: unpack(include_bytes!("ref.runs"), 744787),
            current: original.clone(),
            original,
            section: vec![0; W * 63],
        }
    }
    fn inject(&mut self) {
        let plane = P;
        let a = &self.original;
        let shifted = &mut self.current;
        shifted.fill(0);
        shifted[5 * plane..].copy_from_slice(&a[..a.len() - 5 * plane]);
    }
    fn check(&self) -> (f64, i32, bool) {
        let (dice, offset, gain) = probe(&self.reference, &self.current, P);
        let alarm = |z: i32, improve: f64| z.abs() >= 2 && improve > 0.02;
        (dice, offset, alarm(offset, gain))
    }
}
thread_local! {static DATA:RefCell<Case>=RefCell::new(Case::new());}
#[no_mangle]
pub extern "C" fn inject() {
    DATA.with(|c| c.borrow_mut().inject());
}
#[no_mangle]
pub extern "C" fn restore() {
    DATA.with(|c| {
        let mut d = c.borrow_mut();
        let x = &mut *d;
        // A shift clips one occupied plane. Undo from the saved original.
        x.current.copy_from_slice(&x.original);
        assert_eq!(x.current, x.original);
    })
}
#[no_mangle]
pub extern "C" fn dice() -> f64 {
    DATA.with(|c| {
        let d = c.borrow();
        let n = d
            .reference
            .iter()
            .chain(&d.current)
            .map(|&v| v as usize)
            .sum();
        score(&d.reference, &d.current, P, 0, n)
    })
}
#[no_mangle]
pub extern "C" fn detect() -> i32 {
    DATA.with(|c| {
        let (_, offset, alarm) = c.borrow().check();
        if alarm {
            offset
        } else {
            0
        }
    })
}
// Slice through the current volumes. Bit 0 = reference, bit 1 = AI.
#[no_mangle]
pub extern "C" fn section(sagittal: bool) -> *const u8 {
    DATA.with(|c| {
        let mut d = c.borrow_mut();
        let width = if sagittal { H } else { W };
        for z in 0..63 {
            for col in 0..width {
                let i = z * P + if sagittal { col * W + 73 } else { 60 * W + col };
                d.section[(62 - z) * width + col] = d.reference[i] + 2 * d.current[i];
            }
        }
        d.section.as_ptr()
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn direction_and_alarm_threshold() {
        let mut c = Case::new();
        for shift in [-4i32, -2, -1, 0, 1, 2, 3, 5] {
            c.current.fill(0);
            let amount = shift.unsigned_abs() as usize * P;
            let (a, b) = if shift > 0 { (amount, 0) } else { (0, amount) };
            c.current[a..a + N - amount].copy_from_slice(&c.original[b..b + N - amount]);
            let (_, offset, flag) = c.check();
            assert_eq!(offset, -shift);
            assert_eq!(flag, shift.abs() >= 2);
        }
    }
    #[test]
    fn matches_frozen_receipt() {
        let mut c = Case::new();
        let base = c.check();
        assert_eq!(base, (0.9263143400432758, 0, false));
        assert_eq!(probe(&c.reference, &c.reference, P), (1., 0, 0.));
        c.inject();
        assert_eq!(c.check(), (0.7417829778326918, -5, true));
        assert_ne!(c.current, c.original);
        assert!(c.current.iter().map(|&v| v as usize).sum::<usize>() < 780313);
        inject();
        inject();
        assert_eq!(detect(), -5);
        restore();
        assert_eq!(detect(), 0);
        assert_eq!(dice(), base.0);
    }
}

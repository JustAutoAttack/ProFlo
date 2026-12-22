use super::*;

/// Share of the longer side added around a new space's contents.
pub(crate) const FRAME_PAD: f64 = 0.04;

/// A new space's frame is never more than this many times longer than it is tall, or the reverse.
pub(crate) const FRAME_MAX_ASPECT: f64 = 3.0;

/// The frame for a new space around contents spanning x0..x1 and y0..y1: padded, and widened or
/// heightened (about its center) until it is not a sliver. It always contains the contents.
pub(crate) fn padded_frame(x0: f64, y0: f64, x1: f64, y1: f64) -> Rect {
    let pad = (x1 - x0).max(y1 - y0) * FRAME_PAD;
    let mut x = x0 - pad;
    let mut y = y0 - pad;
    let mut width = x1 - x0 + 2.0 * pad;
    let mut height = y1 - y0 + 2.0 * pad;
    if width > height * FRAME_MAX_ASPECT {
        let taller = width / FRAME_MAX_ASPECT;
        y -= (taller - height) / 2.0;
        height = taller;
    } else if height > width * FRAME_MAX_ASPECT {
        let wider = height / FRAME_MAX_ASPECT;
        x -= (wider - width) / 2.0;
        width = wider;
    }
    Rect {
        x,
        y,
        width,
        height,
    }
}

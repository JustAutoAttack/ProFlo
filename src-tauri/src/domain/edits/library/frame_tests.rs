use super::*;

#[test]
fn a_thin_line_of_contents_gets_a_frame_that_is_not_a_sliver() {
    let frame = padded_frame(0.0, 0.0, 100.0, 4.0);
    assert!(frame.width / frame.height <= FRAME_MAX_ASPECT + 1e-9);
    assert!(frame.x <= 0.0 && frame.x + frame.width >= 100.0);
    assert!(frame.y <= 0.0 && frame.y + frame.height >= 4.0);
    assert!(frame.is_valid());
}

#[test]
fn a_tall_line_is_widened_the_same_way() {
    let frame = padded_frame(0.0, 0.0, 4.0, 100.0);
    assert!(frame.height / frame.width <= FRAME_MAX_ASPECT + 1e-9);
    assert!(frame.x <= 0.0 && frame.x + frame.width >= 4.0);
}

#[test]
fn an_ordinary_selection_is_only_padded() {
    let frame = padded_frame(0.0, 0.0, 100.0, 80.0);
    assert!((frame.x + 4.0).abs() < 1e-9);
    assert!((frame.width - 108.0).abs() < 1e-9);
    assert!((frame.height - 88.0).abs() < 1e-9);
}

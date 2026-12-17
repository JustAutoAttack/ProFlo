use crate::model::Asset;
use image::metadata::Orientation;
use image::codecs::jpeg::JpegEncoder;
use image::{DynamicImage, ImageDecoder, ImageFormat, ImageReader};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::{Cursor, ErrorKind};
use std::path::{Path, PathBuf};

/// Checks an image, copies it into `dir` and describes it. The same contents are stored once.
pub fn import(source: &Path, dir: &Path) -> Result<Asset, String> {
    let name = source
        .file_stem()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned();
    let fail = |why: String| format!("{name}: {why}");
    let bytes = fs::read(source).map_err(|e| {
        fail(match e.kind() {
            ErrorKind::NotFound => "the file was moved or deleted".into(),
            ErrorKind::PermissionDenied => "ProFlo is not allowed to read it".into(),
            _ => e.to_string(),
        })
    })?;
    let reader = ImageReader::new(Cursor::new(&bytes))
        .with_guessed_format()
        .map_err(|e| fail(e.to_string()))?;
    let extension = match reader.format() {
        Some(ImageFormat::Png) => "png",
        Some(ImageFormat::Jpeg) => "jpg",
        Some(ImageFormat::WebP) => "webp",
        Some(ImageFormat::Gif) => "gif",
        _ => return Err(fail("it is not a PNG, JPEG, WebP or GIF. Convert it and try again".into())),
    };
    let mut decoder = reader
        .into_decoder()
        .map_err(|e| fail(format!("the file looks damaged ({e})")))?;
    let (mut width, mut height) = decoder.dimensions();
    // The webview rotates by EXIF, so the stored size must match what it shows
    if matches!(
        decoder.orientation().unwrap_or(Orientation::NoTransforms),
        Orientation::Rotate90
            | Orientation::Rotate270
            | Orientation::Rotate90FlipH
            | Orientation::Rotate270FlipH
    ) {
        std::mem::swap(&mut width, &mut height);
    }

    let id = format!("{:x}", Sha256::digest(&bytes));
    let file = format!("{id}.{extension}");
    let target = dir.join(&file);
    if !target.exists() {
        // Write aside first, so a forced quit never leaves half a file under the real name
        let partial = dir.join(format!("{file}.{:?}.part", std::thread::current().id()));
        fs::create_dir_all(dir)
            .and_then(|_| fs::write(&partial, &bytes))
            .and_then(|_| fs::rename(&partial, &target))
            .map_err(|e| fail(e.to_string()))?;
    }
    Ok(Asset {
        id,
        name,
        file,
        width,
        height,
        source_path: source.to_string_lossy().into_owned(),
    })
}

/// A copy of an image `width` pixels wide, made once and kept in `<dir>/thumbs`. The copy is
/// a JPEG, or a PNG if the original may have transparency. Returns where it is.
/// The original is decoded once, and every standard size is made from that one decode.
pub fn variant(asset: &Asset, dir: &Path, width: u32) -> Result<PathBuf, String> {
    const SIZES: [u32; 2] = [1024, 256];
    let fail = |why: String| format!("{}: {why}", asset.name);
    let has_alpha = !asset.file.ends_with(".jpg");
    let extension = if has_alpha { "png" } else { "jpg" };
    let folder = dir.join("thumbs");
    let path_for = |w: u32| folder.join(format!("{}_{w}.{extension}", asset.id));
    let requested = width.max(1);
    let target = path_for(requested);
    if target.exists() {
        return Ok(target);
    }

    let mut decoder = ImageReader::open(dir.join(&asset.file))
        .and_then(|reader| reader.with_guessed_format())
        .map_err(|e| fail(e.to_string()))?
        .into_decoder()
        .map_err(|e| fail(e.to_string()))?;
    let orientation = decoder.orientation().unwrap_or(Orientation::NoTransforms);
    let mut picture = DynamicImage::from_decoder(decoder).map_err(|e| fail(e.to_string()))?;
    picture.apply_orientation(orientation);

    let mut widths: Vec<u32> = SIZES.into_iter().filter(|w| *w < picture.width()).collect();
    widths.push(requested);
    widths.sort_unstable_by(|a, b| b.cmp(a));
    widths.dedup();

    fs::create_dir_all(&folder).map_err(|e| fail(e.to_string()))?;
    let full_width = f64::from(picture.width());
    let full_height = f64::from(picture.height());
    let mut source = picture;
    // Largest first, so each smaller copy is made from the one before it
    for w in widths {
        let actual = w.min(full_width as u32);
        let height = ((full_height * f64::from(actual) / full_width).round() as u32).max(1);
        source = source.thumbnail_exact(actual, height);
        let path = path_for(w);
        if path.exists() {
            continue;
        }
        let mut bytes = Vec::new();
        if has_alpha {
            source
                .write_to(&mut Cursor::new(&mut bytes), ImageFormat::Png)
                .map_err(|e| fail(e.to_string()))?;
        } else {
            JpegEncoder::new_with_quality(&mut bytes, 85)
                .encode_image(&source.to_rgb8())
                .map_err(|e| fail(e.to_string()))?;
        }
        // Write aside first, so a forced quit never leaves half a file under the real name
        let partial = folder.join(format!(
            "{}_{w}.{:?}.part",
            asset.id,
            std::thread::current().id()
        ));
        fs::write(&partial, &bytes)
            .and_then(|_| fs::rename(&partial, &path))
            .map_err(|e| fail(e.to_string()))?;
    }
    Ok(target)
}

/// Deletes an image's file and its smaller copies.
pub fn remove(asset: &Asset, dir: &Path) {
    let _ = fs::remove_file(dir.join(&asset.file));
    let prefix = format!("{}_", asset.id);
    let Ok(entries) = fs::read_dir(dir.join("thumbs")) else {
        return;
    };
    for entry in entries.flatten() {
        if entry.file_name().to_string_lossy().starts_with(&prefix) {
            let _ = fs::remove_file(entry.path());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_smaller_copy_is_made_once_and_reused() {
        let dir = tempfile::tempdir().unwrap();
        let source = dir.path().join("pic.png");
        image::RgbaImage::new(40, 20).save(&source).unwrap();
        let library = dir.path().join("assets");
        let asset = import(&source, &library).unwrap();
        let copy = variant(&asset, &library, 10).unwrap();
        assert_eq!(image::image_dimensions(&copy).unwrap(), (10, 5));
        assert_eq!(variant(&asset, &library, 10).unwrap(), copy);
    }

    #[test]
    fn a_missing_file_says_what_happened() {
        let dir = tempfile::tempdir().unwrap();
        let error = import(&dir.path().join("gone.png"), dir.path()).unwrap_err();
        assert!(error.contains("moved or deleted"), "{error}");
    }
}

use crate::domain::model::Asset;
use image::metadata::Orientation;
use image::codecs::jpeg::JpegEncoder;
use image::{DynamicImage, ImageDecoder, ImageFormat, ImageReader};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::{Cursor, ErrorKind};
use std::path::{Path, PathBuf};

/// Text files the library holds as documents.
pub const TEXT_EXTENSIONS: [&str; 6] = ["txt", "md", "markdown", "csv", "log", "json"];
pub const MAX_TEXT_BYTES: u64 = 200_000;
/// The page a document is drawn on.
const PAGE: (u32, u32) = (850, 1100);

fn text_extension(path: &Path) -> Option<&'static str> {
    let extension = path.extension()?.to_str()?.to_ascii_lowercase();
    TEXT_EXTENSIONS.into_iter().find(|known| *known == extension)
}

/// Refuses a text file that is too large or is not UTF-8.
fn describe_text(path: &Path, extension: &'static str) -> Result<Described, String> {
    let meta = fs::metadata(path).map_err(|e| read_problem(&e))?;
    if meta.len() > MAX_TEXT_BYTES {
        return Err("it is larger than 200 KB".into());
    }
    let bytes = fs::read(path).map_err(|e| read_problem(&e))?;
    std::str::from_utf8(&bytes).map_err(|_| "it is not UTF-8 text".to_string())?;
    Ok(Described {
        extension,
        width: PAGE.0,
        height: PAGE.1,
    })
}

/// What the header of an image file says about it.
struct Described {
    extension: &'static str,
    width: u32,
    height: u32,
}

fn describe<R: std::io::BufRead + std::io::Seek>(
    reader: ImageReader<R>,
) -> Result<Described, String> {
    let reader = reader.with_guessed_format().map_err(|e| e.to_string())?;
    let extension = match reader.format() {
        Some(ImageFormat::Png) => "png",
        Some(ImageFormat::Jpeg) => "jpg",
        Some(ImageFormat::WebP) => "webp",
        Some(ImageFormat::Gif) => "gif",
        _ => return Err("it is not a PNG, JPEG, WebP or GIF. Convert it and try again".into()),
    };
    let mut decoder = reader
        .into_decoder()
        .map_err(|e| format!("the file looks damaged ({e})"))?;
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
    Ok(Described {
        extension,
        width,
        height,
    })
}

fn title_of(source: &Path) -> String {
    source
        .file_stem()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned()
}

fn read_problem(error: &std::io::Error) -> String {
    match error.kind() {
        ErrorKind::NotFound => "the file was moved or deleted".into(),
        ErrorKind::PermissionDenied => "ProFlo is not allowed to read it".into(),
        _ => error.to_string(),
    }
}

/// Checks an image and describes it as live content. Nothing is copied. The id comes from the
/// path, so importing the same file again is the same content.
pub fn link(source: &Path) -> Result<Asset, String> {
    let name = title_of(source);
    let fail = |why: String| format!("{name}: {why}");
    let found = match text_extension(source) {
        Some(extension) => describe_text(source, extension).map_err(fail)?,
        None => {
            let reader = ImageReader::open(source).map_err(|e| fail(read_problem(&e)))?;
            describe(reader).map_err(fail)?
        }
    };
    let path = source.to_string_lossy().into_owned();
    let id = format!("{:x}", Sha256::digest(format!("live\0{path}").as_bytes()));
    Ok(Asset {
        file: format!("{id}.{}", found.extension),
        id,
        name,
        width: found.width,
        height: found.height,
        source_path: path,
        live: true,
    })
}

/// The size of a live file as it is now, or None while it cannot be read.
pub fn dimensions(path: &Path) -> Option<(u32, u32)> {
    // A document's page never changes size
    if text_extension(path).is_some() {
        return path.is_file().then_some(PAGE);
    }
    let found = describe(ImageReader::open(path).ok()?).ok()?;
    Some((found.width, found.height))
}

/// Changes whenever the file does. None if it is not there.
pub fn stamp(path: &Path) -> Option<String> {
    let meta = fs::metadata(path).ok().filter(|meta| meta.is_file())?;
    let modified = meta
        .modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map_or(0, |since| since.as_millis());
    Some(format!("{modified}-{}", meta.len()))
}

/// Checks an image, copies it into `dir` and describes it. The same contents are stored once.
pub fn import(source: &Path, dir: &Path) -> Result<Asset, String> {
    let name = title_of(source);
    let fail = |why: String| format!("{name}: {why}");
    let bytes = fs::read(source).map_err(|e| fail(read_problem(&e)))?;
    let Described {
        extension,
        width,
        height,
    } = match text_extension(source) {
        Some(extension) => describe_text(source, extension),
        None => describe(ImageReader::new(Cursor::new(&bytes))),
    }
    .map_err(fail)?;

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
        live: false,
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
    let requested = width.max(1);
    let original = asset.location(dir);
    // A live file's copies carry its stamp, so an edited file gets new ones
    let key = if asset.live {
        match stamp(&original) {
            Some(stamp) => format!("{}_{stamp}", asset.id),
            // Gone: the last preview made is all there is
            None => {
                return last_copy(&folder, &asset.id, &format!("_{requested}.{extension}"))
                    .ok_or_else(|| fail("the file was moved or deleted".into()));
            }
        }
    } else {
        asset.id.clone()
    };
    let path_for = |w: u32| folder.join(format!("{key}_{w}.{extension}"));
    let target = path_for(requested);
    if target.exists() {
        return Ok(target);
    }

    let mut decoder = ImageReader::open(&original)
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
            "{key}_{w}.{:?}.part",
            std::thread::current().id()
        ));
        fs::write(&partial, &bytes)
            .and_then(|_| fs::rename(&partial, &path))
            .map_err(|e| fail(e.to_string()))?;
    }
    if asset.live {
        drop_old_copies(&folder, &asset.id, &key);
    }
    Ok(target)
}

/// The files in `folder` made for the image with this id.
fn copies_of(folder: &Path, id: &str) -> Vec<(String, PathBuf)> {
    let prefix = format!("{id}_");
    let Ok(entries) = fs::read_dir(folder) else {
        return Vec::new();
    };
    entries
        .flatten()
        .map(|entry| {
            (
                entry.file_name().to_string_lossy().into_owned(),
                entry.path(),
            )
        })
        .filter(|(name, _)| name.starts_with(&prefix))
        .collect()
}

fn last_copy(folder: &Path, id: &str, suffix: &str) -> Option<PathBuf> {
    copies_of(folder, id)
        .into_iter()
        .filter(|(name, _)| name.ends_with(suffix))
        .max_by_key(|(_, path)| fs::metadata(path).and_then(|meta| meta.modified()).ok())
        .map(|(_, path)| path)
}

/// Removes the previews of earlier versions of a live file.
fn drop_old_copies(folder: &Path, id: &str, key: &str) {
    let current = format!("{key}_");
    for (name, path) in copies_of(folder, id) {
        if !name.starts_with(&current) {
            let _ = fs::remove_file(path);
        }
    }
}

/// Deletes ProFlo's own files for an image: its copy, if it has one, and its previews.
/// A live file belongs to the person and is never touched.
pub fn remove(asset: &Asset, dir: &Path) {
    if !asset.live {
        let _ = fs::remove_file(dir.join(&asset.file));
    }
    for (_, path) in copies_of(&dir.join("thumbs"), &asset.id) {
        let _ = fs::remove_file(path);
    }
}

#[cfg(test)]
mod tests;

use super::*;

fn parse_id(column: usize, text: &str) -> rusqlite::Result<Id> {
    Id::parse_str(text).map_err(|error| {
        rusqlite::Error::FromSqlConversionFailure(column, Type::Text, Box::new(error))
    })
}

pub(crate) fn id_at(row: &Row<'_>, column: usize) -> rusqlite::Result<Id> {
    parse_id(column, &row.get::<_, String>(column)?)
}

fn optional_id_at(row: &Row<'_>, column: usize) -> rusqlite::Result<Option<Id>> {
    row.get::<_, Option<String>>(column)?
        .map(|text| parse_id(column, &text))
        .transpose()
}

pub(crate) fn insert_object(conn: &Connection, object: &Object) -> StorageResult<()> {
    let (kind, asset_id) = match &object.kind {
        ObjectKind::Space => ("space", None),
        ObjectKind::Text => ("text", None),
        ObjectKind::Drawing => ("drawing", None),
        ObjectKind::Shape => ("shape", None),
        ObjectKind::Comment => ("comment", None),
        ObjectKind::Image { asset_id } => ("image", Some(asset_id.as_str())),
        ObjectKind::Document { asset_id } => ("document", Some(asset_id.as_str())),
    };
    conn.prepare_cached(
        "INSERT INTO objects (id, kind, title, asset_id, background, border, cover, trash, data, project, hide_in_tree, thumb_mode, thumb_items, grid)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
         ON CONFLICT(id) DO UPDATE SET
             kind = excluded.kind, title = excluded.title, asset_id = excluded.asset_id,
             background = excluded.background, border = excluded.border, cover = excluded.cover,
             trash = excluded.trash, data = excluded.data, project = excluded.project,
             hide_in_tree = excluded.hide_in_tree,
             thumb_mode = excluded.thumb_mode, thumb_items = excluded.thumb_items, grid = excluded.grid",
    )?
    .execute(params![
        object.id.to_string(),
        kind,
        object.title,
        asset_id,
        object.background,
        object.border,
        object.cover,
        object.trash as i64,
        object.data,
        object.project as i64,
        object.hide_in_tree as i64,
        object.thumb_mode,
        thumb_items_json(&object.thumb_items),
        object.grid,
    ])?;
    Ok(())
}

/// The chosen thumbnail images as stored: a JSON list, or NULL when there are none.
pub(crate) fn thumb_items_json(items: &[String]) -> Option<String> {
    if items.is_empty() {
        None
    } else {
        serde_json::to_string(items).ok()
    }
}

pub(crate) fn insert_placement(conn: &Connection, placement: &Placement) -> StorageResult<()> {
    conn.prepare_cached(
        "INSERT INTO placements (id, space_id, object_id, x, y, width, height, group_id, z,
             rotation, crop_x, crop_y, crop_w, crop_h, link_mode,
             pile_dx, pile_dy, pile_group)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18)
         ON CONFLICT(id) DO UPDATE SET
             space_id = excluded.space_id, object_id = excluded.object_id,
             x = excluded.x, y = excluded.y,
             width = excluded.width, height = excluded.height,
             group_id = excluded.group_id, z = excluded.z,
             rotation = excluded.rotation, crop_x = excluded.crop_x, crop_y = excluded.crop_y,
             crop_w = excluded.crop_w, crop_h = excluded.crop_h,
             link_mode = excluded.link_mode, pile_dx = excluded.pile_dx,
             pile_dy = excluded.pile_dy, pile_group = excluded.pile_group",
    )?
    .execute(params![
        placement.id.to_string(),
        placement.space.to_string(),
        placement.object.to_string(),
        placement.rect.x,
        placement.rect.y,
        placement.rect.width,
        placement.rect.height,
        placement.group.map(|group| group.to_string()),
        placement.order,
        placement.rotation,
        placement.crop.map(|crop| crop.x),
        placement.crop.map(|crop| crop.y),
        placement.crop.map(|crop| crop.width),
        placement.crop.map(|crop| crop.height),
        placement.link_mode,
        placement.pile.map(|pile| pile.dx),
        placement.pile.map(|pile| pile.dy),
        placement
            .pile
            .and_then(|pile| pile.group)
            .map(|group| group.to_string()),
    ])?;
    Ok(())
}

pub(crate) fn object_from_row(row: &Row<'_>) -> rusqlite::Result<Object> {
    let id = id_at(row, 0)?;
    let kind: String = row.get(1)?;
    let title: String = row.get(2)?;
    let asset_id: Option<String> = row.get(3)?;
    let background: Option<String> = row.get(4)?;
    let border: Option<String> = row.get(5)?;
    let cover: Option<String> = row.get(6)?;
    let trash: i64 = row.get(7)?;
    let data: Option<String> = row.get(8)?;
    let project: i64 = row.get(9)?;
    let hide_in_tree: i64 = row.get(10)?;
    let thumb_mode: String = row.get(11)?;
    let thumb_items: Option<String> = row.get(12)?;
    let grid: Option<String> = row.get(13)?;
    let kind = match (kind.as_str(), asset_id) {
        ("space", _) => ObjectKind::Space,
        ("text", _) => ObjectKind::Text,
        ("drawing", _) => ObjectKind::Drawing,
        ("shape", _) => ObjectKind::Shape,
        ("comment", _) => ObjectKind::Comment,
        ("image", Some(asset_id)) => ObjectKind::Image { asset_id },
        ("document", Some(asset_id)) => ObjectKind::Document { asset_id },
        (other, _) => {
            return Err(rusqlite::Error::FromSqlConversionFailure(
                1,
                Type::Text,
                format!("unknown object kind {other:?}").into(),
            ));
        }
    };
    Ok(Object {
        id,
        kind,
        title,
        background,
        border,
        grid,
        cover,
        trash: trash != 0,
        project: project != 0,
        hide_in_tree: hide_in_tree != 0,
        thumb_mode,
        thumb_items: thumb_items
            .and_then(|text| serde_json::from_str(&text).ok())
            .unwrap_or_default(),
        data,
    })
}

pub(crate) fn placement_from_row(row: &Row<'_>) -> rusqlite::Result<Placement> {
    Ok(Placement {
        id: id_at(row, 0)?,
        space: id_at(row, 1)?,
        object: id_at(row, 2)?,
        rect: Rect {
            x: row.get(3)?,
            y: row.get(4)?,
            width: row.get(5)?,
            height: row.get(6)?,
        },
        group: optional_id_at(row, 7)?,
        order: row.get(8)?,
        rotation: row.get(9)?,
        crop: match (
            row.get::<_, Option<f64>>(10)?,
            row.get::<_, Option<f64>>(11)?,
            row.get::<_, Option<f64>>(12)?,
            row.get::<_, Option<f64>>(13)?,
        ) {
            (Some(x), Some(y), Some(width), Some(height)) => Some(Crop {
                x,
                y,
                width,
                height,
            }),
            _ => None,
        },
        link_mode: row.get::<_, Option<String>>(14)?,
        pile: match (
            row.get::<_, Option<f64>>(15)?,
            row.get::<_, Option<f64>>(16)?,
        ) {
            (Some(dx), Some(dy)) => Some(Pile {
                dx,
                dy,
                group: optional_id_at(row, 17)?,
            }),
            _ => None,
        },
    })
}

pub(crate) fn tag_from_row(row: &Row<'_>) -> rusqlite::Result<Tag> {
    Ok(Tag {
        id: id_at(row, 0)?,
        name: row.get(1)?,
        parent: optional_id_at(row, 2)?,
        project: optional_id_at(row, 3)?,
    })
}

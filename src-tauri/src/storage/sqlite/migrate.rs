use super::*;

/// Before a migration touches an existing library, keeps a consistent copy of it as it was.
/// Does nothing for a new database or one that is already up to date.
pub(crate) fn backup_before_migrating(
    conn: &Connection,
    path: &Path,
    latest: usize,
) -> StorageResult<()> {
    let current: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if current <= 0 || current >= latest as i64 {
        return Ok(());
    }
    let copy = path.with_extension(format!("db.v{current}.bak"));
    if copy.exists() {
        fs::remove_file(&copy).map_err(|error| {
            StorageError(format!("could not replace {}: {error}", copy.display()))
        })?;
    }
    conn.execute(
        "VACUUM INTO ?1",
        params![copy.to_string_lossy().into_owned()],
    )?;
    Ok(())
}

/// Applies the migrations the database has not seen yet, each in its own transaction.
pub(crate) fn migrate(conn: &mut Connection, migrations: &[&str]) -> StorageResult<()> {
    let current: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    let latest = migrations.len() as i64;
    if current < 0 || current > latest {
        return Err(StorageError(format!(
            "this library was made by a newer version of ProFlo (schema {current}, \
             this version understands up to {latest})"
        )));
    }
    // Rebuilding a table needs foreign keys off, and that cannot change inside a transaction
    conn.execute_batch("PRAGMA foreign_keys = OFF")?;
    let applied = (|| -> StorageResult<()> {
        for (index, sql) in migrations.iter().enumerate().skip(current as usize) {
            let tx = conn.transaction()?;
            tx.execute_batch(sql)?;
            tx.execute_batch(&format!("PRAGMA user_version = {}", index + 1))?;
            tx.commit()?;
        }
        Ok(())
    })();
    conn.execute_batch("PRAGMA foreign_keys = ON")?;
    applied
}

//! Donut Kita local backup: a small, safe copy of profile metadata and
//! settings JSON files. Browser profile folders themselves are never copied
//! here (they can be large and a running browser owns them), so this can run
//! any time without corrupting a live profile. Keeps the newest 14 backups.

use std::path::{Path, PathBuf};

fn copy_json_tree(from: &Path, to: &Path, copied: &mut u64) -> std::io::Result<()> {
  if !from.exists() {
    return Ok(());
  }
  std::fs::create_dir_all(to)?;
  for entry in std::fs::read_dir(from)? {
    let entry = entry?;
    let path = entry.path();
    let name = entry.file_name();
    if path.is_dir() {
      // Only one level of profile folders, and only their metadata.json.
      let meta = path.join("metadata.json");
      if meta.exists() {
        let dest_dir = to.join(&name);
        std::fs::create_dir_all(&dest_dir)?;
        std::fs::copy(&meta, dest_dir.join("metadata.json"))?;
        *copied += 1;
      }
    } else if path.extension().is_some_and(|ext| ext == "json") {
      std::fs::copy(&path, to.join(&name))?;
      *copied += 1;
    }
  }
  Ok(())
}

fn prune_old(backups: &Path, keep: usize) {
  let Ok(entries) = std::fs::read_dir(backups) else {
    return;
  };
  let mut dirs: Vec<PathBuf> = entries
    .flatten()
    .map(|entry| entry.path())
    .filter(|path| path.is_dir())
    .collect();
  dirs.sort();
  while dirs.len() > keep {
    let oldest = dirs.remove(0);
    let _ = std::fs::remove_dir_all(oldest);
  }
}

/// Create one backup under `<data>/backups/<unix-seconds>/`.
/// Returns the backup folder path and how many JSON files were copied.
#[tauri::command]
pub async fn create_local_backup() -> Result<serde_json::Value, String> {
  let data = crate::app_dirs::data_dir();
  let stamp = std::time::SystemTime::now()
    .duration_since(std::time::UNIX_EPOCH)
    .map(|d| d.as_secs())
    .unwrap_or(0);
  let backups = data.join("backups");
  let dest = backups.join(stamp.to_string());
  let mut copied: u64 = 0;
  copy_json_tree(
    &crate::app_dirs::profiles_dir(),
    &dest.join("profiles"),
    &mut copied,
  )
  .map_err(|e| e.to_string())?;
  copy_json_tree(
    &crate::app_dirs::settings_dir(),
    &dest.join("settings"),
    &mut copied,
  )
  .map_err(|e| e.to_string())?;
  copy_json_tree(&data, &dest.join("data"), &mut copied).map_err(|e| e.to_string())?;
  prune_old(&backups, 14);
  log::info!(
    "Local backup created path={} files={copied}",
    dest.display()
  );
  Ok(serde_json::json!({
    "path": dest.to_string_lossy(),
    "files": copied,
  }))
}

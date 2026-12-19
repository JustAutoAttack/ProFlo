mod archive;
mod assets;
mod autobackup;
mod backup;
mod diagnostics;
mod edits;
mod ipc;
mod lifecycle;
mod model;
mod project;
mod storage;
mod vault;

use edits::Library;
use std::sync::Mutex;
use storage::SqliteStorage;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        // Must be first: a second launch hands its file to the running window and exits
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            for arg in args.iter().skip(1) {
                ipc::backup::offer_file(app, std::path::Path::new(arg));
            }
            lifecycle::show_main(app);
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&dir)?;
            diagnostics::init(&dir);
            let unclean = diagnostics::mark_started(&dir);
            // Dropped files a crash left in the temp folder
            ipc::assets::clear_staged();
            diagnostics::log(
                "INFO",
                &format!("ProFlo {} started", env!("CARGO_PKG_VERSION")),
            );
            app.manage(diagnostics::Unclean(Mutex::new(unclean)));

            let storage = SqliteStorage::open(dir.join("library.db"))?;
            let mut library = Library::new(storage)?;
            let _ = ipc::library::reclaim(&mut library, &dir.join("assets"));
            app.manage(Mutex::new(library));
            app.manage(ipc::backup::PendingOpen(Mutex::new(None)));
            // A backup opened from the desktop arrives as an argument (Windows and Linux)
            for arg in std::env::args_os().skip(1) {
                ipc::backup::offer_file(app.handle(), std::path::Path::new(&arg));
            }
            lifecycle::setup_tray(app.handle())?;
            // Started at sign-in with the tray on: stay hidden
            if std::env::args().any(|arg| arg == "--hidden")
                && lifecycle::close_to_tray(app.handle())
            {
                lifecycle::hide_main(app.handle());
            }
            autobackup::start(app.handle().clone());
            Ok(())
        })
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::CloseRequested { api, .. } => lifecycle::on_close(window, api),
            tauri::WindowEvent::Destroyed => {
                lifecycle::emit_windows_except(window.app_handle(), Some(window.label()))
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            ipc::library::copy_placements,
            ipc::library::link_placements,
            ipc::library::restore_from_trash,
            ipc::library::delete_forever,
            ipc::library::empty_trash,
            ipc::app::app_version,
            ipc::app::data_folder,
            ipc::app::open_data_folder,
            ipc::app::system_hour24,
            ipc::assets::list_assets,
            ipc::assets::pick_images,
            ipc::assets::import_images,
            ipc::assets::add_library_images,
            ipc::assets::set_cover,
            ipc::assets::clear_cover,
            ipc::assets::pick_folder,
            ipc::assets::scan_folder,
            ipc::library::delete_placements,
            ipc::library::dissolve_space,
            ipc::assets::image_variant,
            ipc::assets::expand_drop,
            ipc::assets::import_url,
            ipc::assets::stage_drop,
            ipc::assets::read_clipboard_images,
            ipc::assets::clear_clipboard,
            ipc::library::set_placement_rotation,
            ipc::library::set_placement_crop,
            ipc::library::load_snapshot,
            ipc::library::create_space,
            ipc::library::create_project,
            ipc::library::delete_project,
            ipc::library::create_tag,
            ipc::library::rename_tag,
            ipc::library::delete_tag,
            ipc::library::add_tag,
            ipc::library::remove_tag,
            ipc::library::create_image,
            ipc::library::rename_object,
            ipc::library::rename_objects,
            ipc::library::set_object_background,
            ipc::library::set_object_border,
            ipc::library::set_placement_rect,
            ipc::library::set_placement_rects,
            ipc::library::delete_placement,
            ipc::library::move_to_new_space,
            ipc::library::group_placements,
            ipc::library::ungroup_placements,
            ipc::library::stack_placements,
            ipc::library::move_placements,
            ipc::library::restack_placements,
            ipc::library::convert_to_space,
            ipc::library::create_content,
            ipc::library::set_object_data,
            ipc::library::set_hide_in_tree,
            ipc::library::set_thumbnail,
            ipc::library::undo,
            ipc::library::redo,
            ipc::library::seed_sample,
            ipc::backup::export_library,
            ipc::backup::backup_now,
            ipc::backup::backup_status,
            ipc::backup::list_backups,
            ipc::backup::pin_backup,
            ipc::backup::delete_backup,
            ipc::backup::verify_backup,
            ipc::backup::reveal_backup,
            ipc::backup::pick_backup_file,
            ipc::backup::inspect_backup,
            ipc::backup::restore_backup,
            ipc::backup::reset_all_data,
            ipc::backup::choose_backup_folder,
            ipc::backup::default_backup_folder,
            ipc::backup::take_pending_open,
            ipc::backup::project_export_summary,
            ipc::backup::export_project,
            ipc::backup::pick_project_file,
            ipc::backup::inspect_project,
            ipc::backup::import_project,
            ipc::dashboard::library_footprint,
            ipc::backup::unused_content,
            ipc::backup::delete_all_content,
            ipc::dashboard::last_backup_time,
            ipc::dashboard::clear_previews,
            ipc::dashboard::clear_unused_content,
            ipc::dashboard::clear_previews,
            ipc::dashboard::clear_unused_content,
            ipc::session::load_session,
            ipc::session::save_session,
            ipc::settings::load_settings,
            ipc::settings::save_settings,
            ipc::kv::load_kv,
            ipc::kv::save_kv,
            ipc::diagnostics::log_ui_error,
            ipc::diagnostics::take_unclean_exit,
            ipc::diagnostics::take_tray_notice,
            ipc::diagnostics::open_logs_folder,
            ipc::diagnostics::diagnostics_summary,
            ipc::diagnostics::set_run_on_startup,
            ipc::diagnostics::prepare_update_restart,
            lifecycle::new_window,
            lifecycle::list_windows,
            lifecycle::focus_window,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|handle, event| match event {
        tauri::RunEvent::Exit => {
            if let Ok(dir) = handle.path().app_data_dir() {
                diagnostics::mark_clean_exit(&dir);
            }
        }
        // macOS hands an opened file over as an event, not as an argument
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Opened { urls } => {
            for url in urls {
                if let Ok(path) = url.to_file_path() {
                    ipc::backup::offer_file(handle, &path);
                }
            }
        }
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Reopen { .. } => lifecycle::show_main(handle),
        _ => {}
    });
}

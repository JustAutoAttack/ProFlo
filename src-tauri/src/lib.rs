mod app;
mod domain;
mod files;
mod ipc;
mod storage;
mod vault;

use app::{autobackup, diagnostics, lifecycle, updates};
use domain::edits::Library;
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
        .plugin(tauri_plugin_notification::init())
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
            app.manage(ipc::feedback::commands::Previewed::default());

            let storage = SqliteStorage::open(dir.join("library.db"))?;
            let mut library = Library::new(storage)?;
            let _ = library.compact();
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
            updates::start(app.handle().clone());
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
            ipc::library::placements::copy_placements,
            ipc::library::placements::link_placements,
            ipc::library::placements::make_original,
            ipc::library::trash::restore_from_trash,
            ipc::library::trash::delete_forever,
            ipc::library::trash::empty_trash,
            ipc::app::app_version,
            ipc::app::data_folder,
            ipc::app::open_data_folder,
            ipc::app::system_hour24,
            ipc::assets::import::list_assets,
            ipc::assets::import::pick_images,
            ipc::assets::import::import_images,
            ipc::assets::import::read_document,
            ipc::assets::import::add_library_images,
            ipc::assets::content::rename_content,
            ipc::assets::content::relink_content,
            ipc::assets::content::relink_from_folder,
            ipc::assets::content::make_clone,
            ipc::assets::content::convert_to_clone,
            ipc::assets::content::remove_content,
            ipc::assets::content::place_content,
            ipc::assets::content::scan_folder_tree,
            ipc::assets::content::add_library_paths,
            ipc::assets::covers::set_cover,
            ipc::assets::covers::clear_cover,
            ipc::assets::folders::pick_folder,
            ipc::assets::folders::scan_folder,
            ipc::library::placements::delete_placements,
            ipc::library::spaces::dissolve_space,
            ipc::assets::covers::image_variant,
            ipc::assets::folders::expand_drop,
            ipc::assets::download::import_url,
            ipc::assets::staging::stage_drop,
            ipc::assets::clipboard::read_clipboard_images,
            ipc::assets::clipboard::clear_clipboard,
            ipc::library::placements::set_placement_rotation,
            ipc::library::placements::settle_placements,
            ipc::library::placements::set_placement_crop,
            ipc::library::spaces::load_snapshot,
            ipc::library::spaces::create_space,
            ipc::library::projects::create_project,
            ipc::library::projects::delete_project,
            ipc::library::tags::create_tag,
            ipc::library::tags::rename_tag,
            ipc::library::tags::delete_tag,
            ipc::library::tags::add_tag,
            ipc::library::tags::remove_tag,
            ipc::library::objects::create_image,
            ipc::library::objects::replace_image,
            ipc::library::projects::convert_to_project,
            ipc::library::placements::reorder_placements,
            ipc::library::objects::rename_object,
            ipc::library::objects::rename_objects,
            ipc::library::objects::set_object_background,
            ipc::library::objects::set_object_border,
            ipc::library::objects::set_object_grid,
            ipc::library::placements::set_placement_rect,
            ipc::library::placements::set_placement_rects,
            ipc::library::placements::delete_placement,
            ipc::library::spaces::move_to_new_space,
            ipc::library::placements::group_placements,
            ipc::library::placements::ungroup_placements,
            ipc::library::placements::stack_placements,
            ipc::library::placements::move_placements,
            ipc::library::placements::restack_placements,
            ipc::library::spaces::convert_to_space,
            ipc::library::spaces::create_content,
            ipc::library::objects::set_object_data,
            ipc::library::objects::set_hide_in_tree,
            ipc::library::objects::set_thumbnail,
            ipc::library::history::undo,
            ipc::library::history::redo,
            ipc::library::history::seed_sample,
            ipc::backup::library_file::export_library,
            ipc::backup::write::backup_now,
            ipc::backup::write::backup_status,
            ipc::backup::manager::list_backups,
            ipc::backup::manager::pin_backup,
            ipc::backup::manager::delete_backup,
            ipc::backup::manager::verify_backup,
            ipc::backup::manager::reveal_backup,
            ipc::backup::library_file::pick_backup_file,
            ipc::backup::library_file::inspect_backup,
            ipc::backup::library_file::restore_backup,
            ipc::backup::reset::reset_all_data,
            ipc::backup::library_file::choose_backup_folder,
            ipc::backup::library_file::default_backup_folder,
            ipc::backup::pending::take_pending_open,
            ipc::backup::project_file::project_export_summary,
            ipc::backup::project_file::export_project,
            ipc::backup::project_file::pick_project_file,
            ipc::backup::project_file::inspect_project,
            ipc::backup::project_file::import_project,
            ipc::dashboard::library_footprint,
            ipc::backup::reset::unused_content,
            ipc::backup::reset::delete_all_content,
            ipc::dashboard::last_backup_time,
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
            ipc::feedback::commands::list_feedback_areas,
            ipc::feedback::commands::preview_feedback,
            ipc::feedback::commands::send_feedback,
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

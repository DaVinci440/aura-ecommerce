#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    use tauri_plugin_sql::{Migration, MigrationKind};

    let migrations = vec![
        Migration { version: 1, description: "initial_offline_pos", sql: include_str!("../migrations/0001_initial_offline_pos.sql"), kind: MigrationKind::Up },
        Migration { version: 2, description: "offline_pin_lockout", sql: include_str!("../migrations/0002_offline_pin_lockout.sql"), kind: MigrationKind::Up },
    ];
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().add_migrations("sqlite:aura-pos.db", migrations).build())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .run(tauri::generate_context!())
        .expect("error while running Aura POS");
}


// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use tauri::Emitter;
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![greet])
        .setup(|app| {
            let app_handle = app.handle().clone();
            std::thread::spawn(move || {
                use device_query::{DeviceQuery, DeviceState, Keycode};
                let device_state = DeviceState::new();
                let mut last_processed = false;

                loop {
                    let keys: Vec<Keycode> = device_state.get_keys();
                    // Check for Right Command key
                    let pressed = keys.contains(&Keycode::RCommand);

                    if pressed && !last_processed {
                        println!("Command Key Pressed");
                        let _ = app_handle.emit("toggle-recording", ());
                        last_processed = true;
                    } else if !pressed {
                        last_processed = false;
                    }

                    // Poll interval to avoid high CPU usage
                    std::thread::sleep(std::time::Duration::from_millis(100));
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

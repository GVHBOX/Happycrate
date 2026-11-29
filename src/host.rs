use std::sync::{LazyLock, Mutex};

use serde_json::Value;
use tauri::Manager;

use crate::api::Api;

static COPIED_LOCK: LazyLock<Mutex<()>> = LazyLock::new(|| Mutex::new(()));

pub struct AppState {
    pub api: Mutex<Api>,
    pub maxed: Mutex<bool>,
}

impl AppState {
    fn api(&self) -> std::sync::MutexGuard<'_, Api> {
        self.api.lock().unwrap_or_else(|e| e.into_inner())
    }
}

#[tauri::command(async)]
fn list_sources(state: tauri::State<AppState>) -> Vec<Value> {
    let mut rows = state.api().list_sources();
    for row in rows.iter_mut() {
        let key = row["key"].as_str().unwrap_or("").to_string();
        if key == crate::javdb_session::KEY {
            row["signed_in"] = Value::Bool(crate::javdb_session::signed_in());
        }
        if crate::sources::WEBVIEW_KEYS.contains(&key.as_str()) {
            row["webview"] = Value::Bool(true);
        }
    }
    rows
}

#[tauri::command(async)]
fn javdb_login(window: tauri::WebviewWindow, state: tauri::State<AppState>) -> Result<(), String> {
    if window.label() != "main" {
        return Err("请从数据源管理打开 JavDB 登录".to_string());
    }
    let source = state
        .api()
        .config
        .get(crate::javdb_session::KEY)
        .ok_or_else(|| "找不到 JavDB 数据源".to_string())?;
    let base = crate::api::base_of(
        crate::javdb_session::KEY,
        source["base"].as_str().unwrap_or(""),
    );
    crate::javdb_session::open(window.app_handle(), &base)
}

#[tauri::command(async)]
fn source_issues(state: tauri::State<AppState>) -> Vec<Value> {
    state.api().source_issues()
}

fn save_result(ok: bool, reason: String) -> Value {
    let effective_reason = if !ok && reason.is_empty() {
        "操作未生效".to_string()
    } else {
        reason
    };
    serde_json::json!({
        "ok": ok && effective_reason.is_empty(),
        "reason": effective_reason
    })
}

#[tauri::command(async)]
fn toggle_source(state: tauri::State<AppState>, key: String, on: bool) -> Value {
    let mut api = state.api();
    let ok = api.toggle_source(&key, on);
    let reason = api.last_write_error.clone();
    save_result(ok, reason)
}

#[tauri::command(async)]
fn reorder_sources(state: tauri::State<AppState>, keys: Vec<String>) -> Value {
    let mut api = state.api();
    let ok = api.reorder_sources(&keys);
    let reason = api.last_write_error.clone();
    save_result(ok, reason)
}

#[tauri::command(async)]
fn set_auto_order(state: tauri::State<AppState>, on: bool) -> Value {
    let mut api = state.api();
    let ok = api.set_auto_order(on);
    let reason = api.last_write_error.clone();
    save_result(ok, reason)
}

#[tauri::command(async)]
fn get_copied_state() -> Value {
    let _guard = COPIED_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    crate::config::load_copied_file(&crate::paths::copied_path())
}

#[tauri::command(async)]
fn save_copied_state(marks: Value, items: Vec<String>) -> Value {
    let _guard = COPIED_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let reason = crate::config::save_copied_file(&crate::paths::copied_path(), &marks, &items);
    save_result(reason.is_empty(), reason)
}

#[tauri::command(async)]
async fn copy_text(text: String) -> bool {
    match tauri::async_runtime::spawn_blocking(move || crate::clipboard::write_text(&text)).await {
        Ok(Ok(())) => true,
        Ok(Err(error)) => {
            crate::log::warning(crate::log::SHELL, &format!("写入剪贴板失败：{error}"));
            false
        }
        Err(error) => {
            crate::log::warning(crate::log::SHELL, &format!("写入剪贴板线程异常：{error}"));
            false
        }
    }
}

#[tauri::command(async)]
fn get_settings(state: tauri::State<AppState>) -> Value {
    state.api().get_settings()
}

#[tauri::command(async)]
fn default_settings(state: tauri::State<AppState>) -> Value {
    state.api().default_settings()
}

#[tauri::command(async)]
fn save_settings(state: tauri::State<AppState>, fields: Value) -> Value {
    let outcome = state.api().save_settings(&fields);
    if outcome.get("ok") == Some(&Value::Bool(true)) {
        crate::web_fetch::refresh_theme();
    }
    outcome
}

#[tauri::command]
fn reload_query_roles(state: tauri::State<AppState>) -> bool {
    state.api().reload_query_roles()
}

#[tauri::command(async)]
fn selftest(state: tauri::State<AppState>) -> Value {
    state.api().selftest()
}

#[tauri::command(async)]
fn app_info(state: tauri::State<AppState>) -> Value {
    state.api().app_info()
}

#[tauri::command]
async fn torrent_files(app: tauri::AppHandle, payload: Value) -> Result<Value, String> {
    let (http, timeout) = {
        let state = app.state::<AppState>();
        let api = state.api();
        (api.http(), api.settings.as_int("timeout", 15))
    };
    let outcome = tauri::async_runtime::spawn_blocking(move || {
        crate::api::torrent_files_fetch(http.as_deref(), timeout, &payload)
    })
    .await
    .unwrap_or_else(|_| {
        serde_json::json!({
            "ok": false,
            "files": [],
            "error": "任务被取消"
        })
    });
    Ok(outcome)
}

#[tauri::command(async)]
fn downloaders(state: tauri::State<AppState>) -> Vec<Value> {
    state.api().downloaders()
}

#[tauri::command]
async fn deliver(
    app: tauri::AppHandle,
    magnets: Vec<Value>,
    key: Option<String>,
) -> Result<Value, String> {
    let (configured, timeout) = {
        let state = app.state::<AppState>();
        let api = state.api();
        (
            api.settings.get("default_downloader"),
            api.settings.as_int("timeout", 15),
        )
    };
    let chosen = key.unwrap_or_default();
    let outcome = tauri::async_runtime::spawn_blocking(move || {
        crate::api::deliver_prepared(&magnets, &chosen, &configured, timeout)
    })
    .await
    .unwrap_or_else(|_| {
        serde_json::json!({
            "ok": false,
            "message": "投递任务被取消"
        })
    });
    Ok(outcome)
}

#[tauri::command(async)]
fn probe_sources(state: tauri::State<AppState>, keys: Option<Vec<String>>) -> i64 {
    state.api().probe_sources(keys.as_deref())
}

#[tauri::command(async)]
fn probe_cancel(state: tauri::State<AppState>) {
    state.api().probe_cancel()
}

#[tauri::command(async)]
fn start_search(state: tauri::State<AppState>, query: String, page: Option<i64>) -> Value {
    let page = page.unwrap_or(1);
    state.api().start_search(&query, page)
}

#[tauri::command]
fn cancel_search(state: tauri::State<AppState>, token: Option<i64>) -> bool {
    state.api().cancel_search(token.unwrap_or(0))
}

#[tauri::command]
async fn proxy_status(app: tauri::AppHandle, force: bool) -> Result<Value, String> {
    let http = {
        let state = app.state::<AppState>();
        let api = state.api();
        api.http()
    };
    let Some(http) = http else {
        return Ok(serde_json::json!({ "error": "网络层不可用" }));
    };
    match tauri::async_runtime::spawn_blocking(move || http.proxy_status(force)).await {
        Ok(outcome) => Ok(outcome),
        Err(_) => Ok(serde_json::json!({ "error": "代理检测失败" })),
    }
}

#[tauri::command]
fn net_throughput() -> Value {
    serde_json::json!({ "down": crate::net::down_rate() })
}

#[tauri::command(async)]
fn open_logs(state: tauri::State<AppState>) -> bool {
    state.api().open_logs()
}

#[tauri::command(async)]
fn open_data_dir(state: tauri::State<AppState>) -> bool {
    state.api().open_data_dir()
}

#[tauri::command(async)]
fn open_repo() -> bool {
    std::process::Command::new("explorer")
        .arg("https://github.com/GVHBOX/Happycrate")
        .spawn()
        .is_ok()
}

#[tauri::command]
fn win_min(window: tauri::Window) -> bool {
    window.minimize().is_ok()
}

#[tauri::command]
fn win_max(window: tauri::Window, state: tauri::State<AppState>) -> bool {
    let mut maxed = state.maxed.lock().unwrap_or_else(|e| e.into_inner());
    let outcome = if *maxed {
        window.unmaximize()
    } else {
        window.maximize()
    };
    if outcome.is_ok() {
        *maxed = !*maxed;
        return true;
    }
    false
}

#[tauri::command]
fn win_close(window: tauri::Window) -> bool {
    window.close().is_ok()
}

#[tauri::command]
fn open_challenge(key: String) -> bool {
    crate::web_fetch::open(&key)
}

#[tauri::command]
fn reload_challenge(key: String) -> bool {
    crate::web_fetch::reload(&key)
}

#[tauri::command]
fn dismiss_challenge(key: String) -> bool {
    crate::web_fetch::dismiss(&key)
}

#[tauri::command(async)]
async fn verify_source(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, AppState>,
    key: String,
) -> Result<Value, String> {
    if window.label() != "main" {
        return Err("请从数据源管理触发验证".to_string());
    }
    let base = {
        let api = state.api();
        let source = api
            .config
            .get(&key)
            .ok_or_else(|| "找不到该数据源".to_string())?;
        crate::api::base_of(&key, source["base"].as_str().unwrap_or(""))
    };
    tauri::async_runtime::spawn_blocking(move || crate::web_fetch::verify_source(&key, &base))
        .await
        .map_err(|err| err.to_string())
}

#[tauri::command]
fn set_window_tone(window: tauri::Window, color: String) -> bool {
    let value = color.trim();
    if !crate::api::hex_color_ok(value) {
        return false;
    }
    let channel = |from: usize| u8::from_str_radix(&value[from..from + 2], 16).unwrap_or(0);
    let ok = window
        .set_background_color(Some(tauri::window::Color(
            channel(1),
            channel(3),
            channel(5),
            255,
        )))
        .is_ok();
    if ok && window.label() == "main" {
        crate::web_fetch::refresh_theme();
    }
    ok
}

fn prepare_shutdown() {
    crate::web_fetch::shutdown();
    crate::sources::cancel_active();
    crate::probe::cancel();
}

fn shutdown_app(app: &tauri::AppHandle) {
    prepare_shutdown();
    for (label, window) in app.windows() {
        if label != "main" {
            let _ = window.destroy();
        }
    }
    app.exit(0);
}

pub fn run() {
    let webview_args = "--disable-features=Translate,OptimizationHints,MediaRouter --disable-component-update --disable-background-networking --disk-cache-size=1048576";
    match std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS") {
        Ok(existing) if !existing.is_empty() => {
            std::env::set_var(
                "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
                format!("{existing} {webview_args}"),
            );
        }
        _ => {
            std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", webview_args);
        }
    }

    crate::log::setup(None);
    crate::log::install_panic_hook();

    if !crate::single::acquire() {
        crate::single::release();
        return;
    }

    crate::paths::ensure_dirs().expect("数据目录建不出来");
    crate::config::sweep_temp_files(&crate::paths::data_dir());

    let api = Api::new(None, None).boot();

    let outcome = tauri::Builder::default()
        .manage(AppState {
            api: Mutex::new(api),
            maxed: Mutex::new(false),
        })
        .invoke_handler(tauri::generate_handler![
            list_sources,
            javdb_login,
            source_issues,
            toggle_source,
            reorder_sources,
            set_auto_order,
            probe_sources,
            probe_cancel,
            start_search,
            cancel_search,
            get_settings,
            default_settings,
            save_settings,
            get_copied_state,
            save_copied_state,
            copy_text,
            reload_query_roles,
            selftest,
            app_info,
            open_logs,
            open_data_dir,
            open_repo,
            proxy_status,
            net_throughput,
            downloaders,
            deliver,
            torrent_files,
            win_min,
            win_max,
            win_close,
            open_challenge,
            reload_challenge,
            dismiss_challenge,
            verify_source,
            set_window_tone,
        ])
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            match event {
                tauri::WindowEvent::CloseRequested { .. } => {
                    prepare_shutdown();
                }
                tauri::WindowEvent::Destroyed => {
                    shutdown_app(window.app_handle());
                }
                _ => {}
            }
        })
        .setup(|app| {
            crate::net::install_runtime(tauri::async_runtime::block_on(async {
                tokio::runtime::Handle::current()
            }));
            let window = app.get_webview_window("main").ok_or("找不到主窗口")?;
            if let Ok(hwnd) = window.hwnd() {
                crate::single::register_main_window(hwnd.0 as usize);
            }
            window.set_focus()?;
            crate::log::info(
                crate::log::SHELL,
                &format!(
                    "{} v{} 就绪 · 界面已内嵌",
                    crate::api::APP_TITLE,
                    crate::api::APP_VERSION
                ),
            );
            let handle = window.clone();
            let push_gate = std::sync::Arc::new(std::sync::Mutex::new(()));
            let state = app.state::<AppState>();
            state
                .api
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .set_push(std::sync::Arc::new(move |event| {
                    let _guard = push_gate.lock().unwrap_or_else(|e| e.into_inner());
                    if handle.eval(crate::search::js_of(&event)).is_err() {
                        crate::log::warning(crate::log::SHELL, "推送前端失败");
                    }
                }));
            let captcha_handle = window.clone();
            crate::web_fetch::on_challenge_event(std::sync::Arc::new(move |ev| {
                let payload = serde_json::json!({
                    "token": ev.token,
                    "key": ev.key,
                    "state": ev.state,
                    "wait_ms": ev.wait_ms,
                });
                let _ = captcha_handle.eval(format!(
                    "window.__onCaptcha && window.__onCaptcha({payload})"
                ));
            }));
            let theme_app = app.handle().clone();
            crate::web_fetch::set_theme_provider(std::sync::Arc::new(move || {
                let state = theme_app.state::<AppState>();
                let api = state.api();
                let theme = crate::config::py_str(&api.settings.get("theme"));
                let brand = crate::config::py_str(&api.settings.get("brand"));
                (theme, brand)
            }));
            crate::web_fetch::init(app.handle());
            Ok(())
        })
        .build(tauri::generate_context!());

    match outcome {
        Ok(app) => {
            app.run(|_app_handle, event| {
                if matches!(event, tauri::RunEvent::Exit) {
                    crate::single::release();
                }
            });
        }
        Err(error) => {
            crate::single::release();
            panic!("Tauri 启动失败: {error}");
        }
    }
}

use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

use happycrate::model::{SourceError, SourceResult};
use happycrate::sources::{batch_alive, bt4g, btdig, cancel_batch, start_batch, Fetch, Req};
use happycrate::web_fetch::{verify_url, ChallengeQueue, Driver, WebFetch};

#[derive(Clone, Default)]
struct MockStats {
    calls: Arc<AtomicUsize>,
    concurrent: Arc<AtomicUsize>,
    peak: Arc<AtomicUsize>,
    seen: Arc<Mutex<Vec<String>>>,
    fail_with: Arc<Mutex<Option<SourceError>>>,
}

struct MockDriver {
    delay: Duration,
    stats: MockStats,
}

impl MockDriver {
    fn new(delay: Duration) -> (MockDriver, MockStats) {
        let stats = MockStats::default();
        (
            MockDriver {
                delay,
                stats: stats.clone(),
            },
            stats,
        )
    }
}

impl Driver for MockDriver {
    fn load(&self, url: &str, deadline: Instant, batch: Option<i64>) -> SourceResult<String> {
        self.stats.calls.fetch_add(1, Ordering::SeqCst);
        self.stats.seen.lock().unwrap().push(url.to_string());
        let now = self.stats.concurrent.fetch_add(1, Ordering::SeqCst) + 1;
        self.stats.peak.fetch_max(now, Ordering::SeqCst);
        let mut slept = Duration::ZERO;
        while slept < self.delay {
            thread::sleep(Duration::from_millis(25));
            slept += Duration::from_millis(25);
            if let Some(token) = batch {
                if !batch_alive(token) {
                    break;
                }
            }
        }
        self.stats.concurrent.fetch_sub(1, Ordering::SeqCst);
        if let Some(token) = batch {
            if !batch_alive(token) {
                return Err(SourceError::Cancelled);
            }
        }
        if let Some(error) = self.stats.fail_with.lock().unwrap().clone() {
            return Err(error);
        }
        if Instant::now() >= deadline {
            return Err(SourceError::Timeout);
        }
        Ok(format!("<html>{url}</html>"))
    }
}

#[test]
fn returns_driver_body() {
    let (driver, stats) = MockDriver::new(Duration::ZERO);
    let fetch = WebFetch::start(driver);
    let html = fetch
        .fetch(Req::get("https://example.com/a"))
        .expect("取数失败");
    assert_eq!(html, "<html>https://example.com/a</html>");
    assert_eq!(stats.calls.load(Ordering::SeqCst), 1);
}

#[test]
fn requests_are_serialized() {
    let (driver, stats) = MockDriver::new(Duration::from_millis(120));
    let fetch = Arc::new(WebFetch::start(driver));
    let mut handles = Vec::new();
    for index in 0..2 {
        let fetch = fetch.clone();
        handles.push(thread::spawn(move || {
            fetch
                .fetch(Req::get(&format!("https://example.com/{index}")))
                .expect("取数失败")
        }));
    }
    for handle in handles {
        handle.join().expect("线程失败");
    }
    assert_eq!(stats.calls.load(Ordering::SeqCst), 2);
    assert_eq!(stats.peak.load(Ordering::SeqCst), 1);
}

#[test]
fn slow_driver_hits_timeout() {
    let (driver, _stats) = MockDriver::new(Duration::from_millis(2000));
    let fetch = WebFetch::start(driver);
    let started = Instant::now();
    let outcome = fetch.fetch(Req::get("https://example.com/slow").timeout(1));
    assert!(matches!(outcome, Err(SourceError::Timeout)));
    assert!(started.elapsed() < Duration::from_millis(2000));
}

#[test]
fn cancel_batch_interrupts_fetch() {
    let (driver, _stats) = MockDriver::new(Duration::from_millis(800));
    let fetch = Arc::new(WebFetch::start(driver));
    let token = start_batch();
    let worker = {
        let fetch = fetch.clone();
        thread::spawn(move || {
            let mut req = Req::get("https://example.com/cancel");
            req.batch = Some(token);
            fetch.fetch(req)
        })
    };
    thread::sleep(Duration::from_millis(150));
    cancel_batch(token);
    let outcome = worker.join().expect("线程失败");
    assert!(matches!(outcome, Err(SourceError::Cancelled)));
}

#[test]
fn driver_error_passes_through() {
    let (driver, stats) = MockDriver::new(Duration::ZERO);
    *stats.fail_with.lock().unwrap() = Some(SourceError::Blocked("验证码拦截".to_string()));
    let fetch = WebFetch::start(driver);
    let outcome = fetch.fetch(Req::get("https://example.com/blocked"));
    match outcome {
        Err(SourceError::Blocked(text)) => assert_eq!(text, "验证码拦截"),
        other => panic!("未按预期透传：{other:?}"),
    }
}

#[test]
fn batch_returns_results_in_order() {
    let (driver, stats) = MockDriver::new(Duration::ZERO);
    let fetch = WebFetch::start(driver);
    let urls: Vec<String> = (0..4)
        .map(|index| format!("https://example.com/{index}"))
        .collect();
    let reqs: Vec<Req> = urls.iter().map(|url| Req::get(url)).collect();
    let results = fetch.fetch_many(reqs);
    assert_eq!(results.len(), 4);
    for (index, result) in results.iter().enumerate() {
        assert_eq!(
            result.as_ref().expect("批量取数失败"),
            &format!("<html>https://example.com/{index}</html>")
        );
    }
    assert_eq!(stats.calls.load(Ordering::SeqCst), 4);
    assert_eq!(stats.peak.load(Ordering::SeqCst), 1);
}

#[test]
fn batch_cancel_marks_all_results() {
    let (driver, _stats) = MockDriver::new(Duration::from_millis(50));
    let fetch = Arc::new(WebFetch::start(driver));
    let token = start_batch();
    let worker = {
        let fetch = fetch.clone();
        thread::spawn(move || {
            let urls: Vec<String> = (0..3)
                .map(|index| format!("https://example.com/{index}"))
                .collect();
            let reqs: Vec<Req> = urls
                .iter()
                .map(|url| {
                    let mut req = Req::get(url);
                    req.batch = Some(token);
                    req
                })
                .collect();
            fetch.fetch_many(reqs)
        })
    };
    thread::sleep(Duration::from_millis(30));
    cancel_batch(token);
    let results = worker.join().expect("线程失败");
    assert_eq!(results.len(), 3);
    assert!(results
        .iter()
        .all(|result| matches!(result, Err(SourceError::Cancelled))));
}

#[test]
fn close_interrupts_fetch() {
    let (driver, _stats) = MockDriver::new(Duration::from_millis(800));
    let fetch = Arc::new(WebFetch::start(driver));
    let worker = {
        let fetch = fetch.clone();
        thread::spawn(move || fetch.fetch(Req::get("https://example.com/close")))
    };
    thread::sleep(Duration::from_millis(120));
    fetch.close();
    let outcome = worker.join().expect("线程失败");
    assert!(matches!(outcome, Err(SourceError::Cancelled)));
}

#[test]
fn batch_stops_on_first_cancel() {
    let (driver, stats) = MockDriver::new(Duration::ZERO);
    *stats.fail_with.lock().unwrap() = Some(SourceError::Cancelled);
    let fetch = WebFetch::start(driver);
    let urls: Vec<String> = (0..4)
        .map(|index| format!("https://example.com/{index}"))
        .collect();
    let reqs: Vec<Req> = urls.iter().map(|url| Req::get(url)).collect();
    let results = fetch.fetch_many(reqs);
    assert_eq!(results.len(), 4);
    assert!(results
        .iter()
        .all(|result| matches!(result, Err(SourceError::Cancelled))));
    assert_eq!(stats.calls.load(Ordering::SeqCst), 1);
}

struct ChallengedDriver {
    delay: Duration,
    flag: Arc<AtomicBool>,
}

impl Driver for ChallengedDriver {
    fn challenge_flag(&self) -> Option<Arc<AtomicBool>> {
        Some(self.flag.clone())
    }

    fn load(&self, url: &str, _deadline: Instant, _batch: Option<i64>) -> SourceResult<String> {
        self.flag.store(true, Ordering::SeqCst);
        thread::sleep(self.delay);
        self.flag.store(false, Ordering::SeqCst);
        Ok(format!("<html>{url}</html>"))
    }
}

#[test]
fn challenge_flag_extends_fetch_timeout() {
    let driver = ChallengedDriver {
        delay: Duration::from_millis(2200),
        flag: Arc::new(AtomicBool::new(false)),
    };
    let fetch = WebFetch::start(driver);
    let outcome = fetch
        .fetch(Req::get("https://example.com/challenge").timeout(1))
        .expect("进入人机验证后不应被短超时掐断");
    assert_eq!(outcome, "<html>https://example.com/challenge</html>");
}

#[test]
fn challenge_queue_single_window_and_advance() {
    let mut queue = ChallengeQueue::new();
    let now = Instant::now();
    let dl_idle = now + Duration::from_secs(60);
    let dl_open = now + Duration::from_secs(120);

    let (prev, show) = queue.enqueue("bt4g", Some(1), dl_idle, false);
    assert_eq!(prev, None);
    assert!(!show);
    assert_eq!(queue.visible_key(), None);
    assert!(!queue.is_opened("bt4g"));
    assert_eq!(queue.position("bt4g"), (1, 1));

    let (prev, show) = queue.enqueue("btdig", Some(1), dl_idle, false);
    assert_eq!(prev, None);
    assert!(!show);
    assert_eq!(queue.position("btdig"), (2, 2));
    assert_eq!(queue.len(), 2);

    let (prev, token, dl) = queue.open("bt4g", dl_open).expect("应能打开 bt4g");
    assert_eq!(prev, None);
    assert_eq!(token, Some(1));
    assert_eq!(dl, dl_open);
    assert!(queue.is_opened("bt4g"));
    assert_eq!(queue.visible_key().as_deref(), Some("bt4g"));
    assert_eq!(queue.max_deadline(), Some(dl_open));

    let (prev, _, _) = queue.open("btdig", dl_open).expect("应能切到 btdig");
    assert_eq!(prev.as_deref(), Some("bt4g"));
    assert_eq!(queue.visible_key().as_deref(), Some("btdig"));

    let (was_vis, next, removed) = queue.remove("btdig");
    assert!(was_vis);
    assert_eq!(next.as_deref(), Some("bt4g"));
    assert!(removed.is_some());
    assert_eq!(queue.visible_key(), None);
    assert_eq!(queue.len(), 1);

    let (was_vis, next, _) = queue.remove("bt4g");
    assert!(!was_vis);
    assert_eq!(next, None);
    assert!(queue.is_empty());
}

#[test]
fn verify_url_matches_webview_sources() {
    assert_eq!(
        verify_url("bt4g", "https://bt4gprx.com/").as_deref(),
        Some("https://bt4gprx.com/search?q=ubuntu&orderby=seeders&p=1")
    );
    assert_eq!(
        verify_url("btdig", "https://btdig.com").as_deref(),
        Some("https://btdig.com/search?q=ubuntu")
    );
    assert_eq!(verify_url("apibay", "https://apibay.org"), None);
}

struct ScriptedFetch {
    single: Vec<SourceResult<String>>,
    batches: Vec<Vec<SourceResult<String>>>,
    single_i: Mutex<usize>,
    batch_i: Mutex<usize>,
}

impl Fetch for ScriptedFetch {
    fn fetch(&self, _req: Req) -> SourceResult<String> {
        let mut idx = self.single_i.lock().unwrap();
        let out = self
            .single
            .get(*idx)
            .cloned()
            .unwrap_or(Err(SourceError::Cancelled));
        *idx += 1;
        out
    }

    fn fetch_many(&self, reqs: Vec<Req>) -> Vec<SourceResult<String>> {
        let mut idx = self.batch_i.lock().unwrap();
        let out = self
            .batches
            .get(*idx)
            .cloned()
            .unwrap_or_else(|| vec![Err(SourceError::Cancelled); reqs.len()]);
        *idx += 1;
        out
    }
}

#[test]
fn btdig_keeps_partial_items_on_cancel() {
    let page1 = r#"<html><body><div class="one_result">
        <div class="torrent_name"><a href="magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567">Ubuntu ISO</a></div>
        <div class="torrent_size">1.5 GB</div>
    </div></body></html>"#;
    let fetcher = ScriptedFetch {
        single: vec![Ok(page1.to_string())],
        batches: vec![vec![
            Err(SourceError::Cancelled),
            Err(SourceError::Cancelled),
            Err(SourceError::Cancelled),
        ]],
        single_i: Mutex::new(0),
        batch_i: Mutex::new(0),
    };
    let items = btdig::search("https://btdig.com", "ubuntu", 1, &fetcher).expect("应保留已收结果");
    assert_eq!(items.len(), 1);
    assert_eq!(items[0].title, "Ubuntu ISO");
}

#[test]
fn bt4g_keeps_partial_items_on_cancel() {
    let list_html = r#"<html><body>
        <div class="notion-list-item">
            <a title="Ubuntu 24.04" href="/magnet/item1">Ubuntu 24.04</a>
            <span>Total Size: 2.0 GB</span><span>Seeders: 50</span><span>Leechers: 5</span><span>Creation Time: 2026-01-01</span>
        </div>
        <div class="notion-list-item">
            <a title="Ubuntu 22.04" href="/magnet/item2">Ubuntu 22.04</a>
            <span>Total Size: 1.8 GB</span><span>Seeders: 30</span><span>Leechers: 3</span><span>Creation Time: 2025-01-01</span>
        </div>
    </body></html>"#;
    let detail1 = "<html><body>magnet:?xt=urn:btih:abcdef0123456789abcdef0123456789abcdef01</body></html>";
    let fetcher = ScriptedFetch {
        single: vec![Ok(list_html.to_string())],
        batches: vec![vec![Ok(detail1.to_string()), Err(SourceError::Cancelled)]],
        single_i: Mutex::new(0),
        batch_i: Mutex::new(0),
    };
    let items = bt4g::search("https://bt4gprx.com", "ubuntu", 1, &fetcher, 30).expect("应保留已收结果");
    assert_eq!(items.len(), 1);
    assert_eq!(items[0].title, "Ubuntu 24.04");
}

#[test]
fn copied_file_roundtrip_and_lru_cap() {
    let dir = std::env::temp_dir().join(format!("hc-copied-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    let path = dir.join("copied.json");

    let empty = happycrate::config::load_copied_file(&path);
    assert_eq!(empty["exists"], false);
    assert_eq!(empty["marks"]["dim"], true);
    assert_eq!(empty["marks"]["check"], true);
    assert_eq!(empty["marks"]["pill"], true);

    let mut raw: Vec<String> = (0..1005).map(|i| format!("HASH_{i:04}")).collect();
    raw.push("hash_0005".to_string());
    let marks = serde_json::json!({"dim": true, "check": false, "pill": true});
    let err = happycrate::config::save_copied_file(&path, &marks, &raw);
    assert!(err.is_empty(), "保存失败：{err}");

    let loaded = happycrate::config::load_copied_file(&path);
    assert_eq!(loaded["exists"], true);
    assert_eq!(loaded["marks"]["dim"], true);
    assert_eq!(loaded["marks"]["check"], false);
    assert_eq!(loaded["marks"]["pill"], true);
    let items = loaded["items"].as_array().unwrap();
    assert_eq!(items.len(), happycrate::config::COPIED_MAX);
    assert_eq!(items.last().unwrap().as_str().unwrap(), "hash_0005");
    let _ = std::fs::remove_dir_all(&dir);
}

#[test]
fn clipboard_utf16_encoding_handles_ascii_cjk_and_emoji() {
    let sample = "magnet:?xt=urn:btih:abc123\n中文测试🎬";
    let wide = happycrate::clipboard::encode_utf16_nul(sample);
    assert_eq!(*wide.last().unwrap(), 0);
    let decoded = String::from_utf16(&wide[..wide.len() - 1]).unwrap();
    assert_eq!(decoded, sample);
    assert_eq!(happycrate::clipboard::encode_utf16_nul(""), vec![0u16]);
}

# happycrate 作业规程

自包含 Rust + Tauri 2 应用，前端 `web/` 编译期内嵌，产品/包/可执行名统一为 `happycrate`，主线唯一分支 `main`。
版本号：小改动按 `1.0.4.01` → `1.0.4.99` 递增（展示版本在 `src/api.rs` 的 `APP_VERSION`，同步窗口标题），满 99 进位时再同步 `Cargo.toml` 与 `tauri.conf.json` 的三段 semver。

## 3 条铁律

1. **核心代码零注释**：`src/`、`tests/`、`web/` 禁止注释与 `///`/`//!`（`tools/` 与 `#[...]` 属性除外）。
2. **克制白描，说人话**：UI、报错、文档、日志只陈事实与结果，不加戏、不营销、不写引导说明字；界面只留字段名、`*`、出错/禁用原因、空占位。日志只记应用级关键事件（时间/对象/PID/路径/状态码/耗时/错误原文），AI 层出口走结构化 `source_issues`。
3. **非源码进 `.scratch/`**：脚本、备份、截图、临时导出全放 `.scratch/`（不入库）；交付写原生 Windows 路径 `D:\...`；不写跨会话记忆文件；不手改 `gen/`；`assets/icon.ico` 由 `python tools/make_icon.py` 从 `web/assets/app-256.png` 原样封装，不重画不缩放。

## 验收与检查

```bash
cargo test                              # 金样（tests/fixtures/、tests/parity/）回归
cargo check --all-targets               # 发布须零警告
python tools/scan_comment.py            # 铁律 1（输出全空 = 绿）
python tools/scan_comment.py --selfcheck
python tools/check_front_hygiene.py     # 铁律 2（仅中文黑名单，英文须人工审）
```

- **金样为凭**：行为改动须过固化金样；新增源金样条数须明显 > 0（空金样不算过）。
- **控依赖**：已明确不引 `regex`、日期库、HTML 实体库、`scraper`/`html5ever`、`anyhow`。
- **真交付闭环**：`cargo build --release` 原位覆盖 `target\release\happycrate.exe`（严禁 `_new.exe` 副本）；遇旧实例文件锁可精准 taskkill 本项目旧进程并回报 PID；自测须基于新产物（新 PID / 新时间戳 / 新日志）。

## 环境与防坑

- **数据目录隔离**：release 便携数据在 `target\release\data\`，debug（`cargo run`）在仓库根 `data\`。**切勿直接 `cargo clean`**（会删掉 `target\release\data\`）。
- **CDP 验证**：验证前端调后端走 `node tools/cdp_eval.mjs 9222 '<JS>'`，启动前必设：
  - `HAPPYCRATE_DATA_DIR=<临时目录>`（绝不指向真实数据目录）
  - `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222`
  - E2E 从搜索框回车触发，勿跳过界面直调接口。
- **回放盲区**：fixture 回放不校验请求头，改默认头须跑 `cargo run --release --example live_smoke` 比耗时；网络诊断用 `cargo run --example net_probe`。
- **工具与日志**：前端排障为 `web/js/diagnostics.js`（`Ctrl+Shift+D` 呼出，非遗留物）；日志在 `<数据目录>/logs/happycrate.log`（1 MB × 3 轮转，`HAPPYCRATE_LOG_LEVEL` 控制级别）；命令行 heredoc 会吃反斜杠，写文件直接用编辑工具。

## 边界

JavDB 仅由用户在独立无痕 WebView2 中手动登录，退出即销毁，不读不存账号凭据；其余站点按游客访问；下载工具仅唤起，不管登录与配额。

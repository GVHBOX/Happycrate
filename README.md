<div align="center">

<img src="web/assets/app-256.png" alt="Happycrate Logo" width="96" height="96" />

# Happycrate · 快乐箱

**磁力搜索聚合工具**

[![Release](https://img.shields.io/github/v/release/GVHBOX/Happycrate?color=blue&logo=github)](https://github.com/GVHBOX/Happycrate/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-0078D6?logo=windows&logoColor=white)](https://github.com/GVHBOX/Happycrate/releases/latest)
[![Rust](https://img.shields.io/badge/Rust-2021%20Edition-DEA584?logo=rust&logoColor=white)](https://www.rust-lang.org/)
[![UI](https://img.shields.io/badge/UI-Tauri%20v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app/)

</div>

---

## 特点

- **内置源**：海盗湾、Nyaa、蜜柑计划、动漫花园、Sukebei、EZTV、TPB 镜像、Knaben、小草磁力、JavBus、BT4G、BTDigg；另内置 BitSearch 与 JavDB（需账号），默认关闭
- **去重合并**：并发检索多站，按 `info_hash` 聚合去重为单一列表
- **检索与操作**：多选、全选、列排序（体积 / 时间 / 做种）、按数据源筛选；右键或悬浮底栏批量复制磁力 / 标题，双击条目可原位展开完整标题局部选字复制或直接重搜
- **已复制标记**：复制磁力或投递后自动软标记（柔灰 / 序号改 ✓ / 尾部标签），支持在设置中自由搭配，记录持久化至便携数据目录
- **量大保全**：0 做种与老种全量保留，分块懒加载；支持一键唤起迅雷 / 115 / PikPak
- **隐私直连**：无中转服务器，请求直连索引站，不保存查询记录与账号凭据

---

## 界面与演示

### 演示视频

https://github.com/user-attachments/assets/30a4efc5-d164-4b2b-9788-3589b3f11f4a

### 界面截图

<p align="center">
  <img src="assets/screenshot_1.png" alt="Happycrate 主界面" width="100%" />
</p>

<p align="center">
  <img src="assets/screenshot_2.png" alt="Happycrate 详情与操作" width="100%" />
</p>

---

## 常见问题（FAQ）

**Q：搜索请求与数据会经过第三方服务器吗？**  
不会。所有请求均由本地直连各站点，本工具不设中转后端，不收集检索内容与硬件信息。

**Q：应用配置保存在哪里？**  
默认保存在程序同级目录的 `data/` 下（`settings.json`、`sources.json`、`copied.json` 及日志 `logs/`）。目录只读时退回 `%APPDATA%\happycrate\data`；在 **设置 → 关于** 可一键打开对应目录，删除即可重置。

**Q：如何配合下载工具使用？**  
右键结果条目或使用悬浮底栏可一键唤起迅雷、115 或 PikPak；也可直接批量复制磁力链接粘贴至任意下载器或离线网盘。

**Q：部分站点访问超时怎么处理？**  
默认留空即可自动跟随系统代理；如需指定独立代理，可在设置中填入本地 HTTP/HTTPS 代理地址（如 `http://127.0.0.1:7890`，不支持 SOCKS）。

**Q：BT4G、BTDigg 这类带人机验证的站点怎么搜？**  
由应用内置 WebView2 访问，遇到验证会先静默等待；确需人工操作时会在进度条提示“待验证”，点击弹出紧凑验证窗完成即可，也可跳过或等待空闲自动跳过，还可在 **数据源管理** 中点“验证”提前通过。

---

## 运行与构建

### 运行
从 [Releases](https://github.com/GVHBOX/Happycrate/releases/latest) 下载 Windows x64 便携 ZIP 包，解压后运行 `happycrate.exe`（便携模式，Windows 10 / 11 开箱即用）。

### 编译
需要 Rust 1.85+ 与 MSVC 环境：
```powershell
cargo build --release
```
编译产物位于 `target\release\happycrate.exe`（前端 `web/` 已编译期内嵌）。

---

## 开源协议

本项目采用 [MIT License](LICENSE) 开源。

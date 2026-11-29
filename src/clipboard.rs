pub fn encode_utf16_nul(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(std::iter::once(0)).collect()
}

#[cfg(windows)]
mod imp {
    use std::sync::Mutex;
    use std::thread;
    use std::time::Duration;

    use super::encode_utf16_nul;

    const CF_UNICODETEXT: u32 = 13;
    const GMEM_MOVEABLE: u32 = 0x0002;
    const OPEN_RETRIES: usize = 10;
    const RETRY_DELAY_MS: u64 = 15;

    static CLIPBOARD_LOCK: Mutex<()> = Mutex::new(());

    #[link(name = "user32")]
    extern "system" {
        fn OpenClipboard(hwnd_new_owner: *mut core::ffi::c_void) -> i32;
        fn CloseClipboard() -> i32;
        fn EmptyClipboard() -> i32;
        fn SetClipboardData(format: u32, mem: *mut core::ffi::c_void) -> *mut core::ffi::c_void;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn GlobalAlloc(flags: u32, bytes: usize) -> *mut core::ffi::c_void;
        fn GlobalLock(mem: *mut core::ffi::c_void) -> *mut core::ffi::c_void;
        fn GlobalUnlock(mem: *mut core::ffi::c_void) -> i32;
        fn GlobalFree(mem: *mut core::ffi::c_void) -> *mut core::ffi::c_void;
        fn GetLastError() -> u32;
    }

    struct ClipboardGuard;

    impl Drop for ClipboardGuard {
        fn drop(&mut self) {
            unsafe {
                CloseClipboard();
            }
        }
    }

    pub fn write_text(text: &str) -> Result<(), String> {
        let _guard = CLIPBOARD_LOCK.lock().unwrap_or_else(|e| e.into_inner());
        let wide = encode_utf16_nul(text);
        let bytes = wide
            .len()
            .checked_mul(std::mem::size_of::<u16>())
            .ok_or_else(|| "文本过长".to_string())?;

        let hmem = unsafe { GlobalAlloc(GMEM_MOVEABLE, bytes) };
        if hmem.is_null() {
            return Err(format!("GlobalAlloc 失败 ({})", unsafe { GetLastError() }));
        }

        let locked = unsafe { GlobalLock(hmem) };
        if locked.is_null() {
            let code = unsafe { GetLastError() };
            unsafe {
                GlobalFree(hmem);
            }
            return Err(format!("GlobalLock 失败 ({code})"));
        }

        unsafe {
            std::ptr::copy_nonoverlapping(wide.as_ptr(), locked as *mut u16, wide.len());
            GlobalUnlock(hmem);
        }

        let mut opened = false;
        let mut open_err = 0u32;
        for attempt in 0..OPEN_RETRIES {
            if unsafe { OpenClipboard(std::ptr::null_mut()) } != 0 {
                opened = true;
                break;
            }
            open_err = unsafe { GetLastError() };
            if attempt + 1 < OPEN_RETRIES {
                thread::sleep(Duration::from_millis(RETRY_DELAY_MS));
            }
        }

        if !opened {
            unsafe {
                GlobalFree(hmem);
            }
            return Err(format!("OpenClipboard 失败 ({open_err})"));
        }

        let _close_guard = ClipboardGuard;

        if unsafe { EmptyClipboard() } == 0 {
            let code = unsafe { GetLastError() };
            unsafe {
                GlobalFree(hmem);
            }
            return Err(format!("EmptyClipboard 失败 ({code})"));
        }

        let result = unsafe { SetClipboardData(CF_UNICODETEXT, hmem) };
        if result.is_null() {
            let code = unsafe { GetLastError() };
            unsafe {
                GlobalFree(hmem);
            }
            return Err(format!("SetClipboardData 失败 ({code})"));
        }

        Ok(())
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn write_text(_text: &str) -> Result<(), String> {
        Err("当前平台不支持原生剪贴板写入".to_string())
    }
}

pub fn write_text(text: &str) -> Result<(), String> {
    imp::write_text(text)
}

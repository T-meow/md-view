use std::{fs, io, path::PathBuf};
use tauri::{Builder, Context, Manager, Runtime, WebviewWindowBuilder};
use windows::{
    core::HSTRING,
    Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK},
};

// Tauri creates the default data directory before setup, even if WebView2 has
// been redirected. Build the configured main window only after choosing a path.
pub fn configure<R: Runtime>(
    builder: Builder<R>,
    mut context: Context<R>,
) -> (Builder<R>, Context<R>) {
    let main = &mut context.config_mut().app.windows[0];
    main.create = false;
    let config = main.clone();
    let builder = builder.setup(move |app| {
        let result = (|| -> tauri::Result<()> {
            let id = &app.config().identifier;
            let portable = std::env::current_exe().ok().and_then(|exe| {
                exe.parent().map(|dir| dir.join(".md-view").join(id))
            });
            let profile = choose_profile([
                app.path().app_local_data_dir().ok(),
                Some(std::env::temp_dir().join(id)),
                portable,
            ].into_iter().flatten())?;
            WebviewWindowBuilder::from_config(app, &config)?
                .data_directory(profile)
                .build()?;
            Ok(())
        })();
        if let Err(error) = result {
            let message = HSTRING::from(format!("无法创建主窗口，请检查 WebView2 和用户目录权限。\n\n{error}"));
            unsafe {
                let _ = MessageBoxW(None, &message, &HSTRING::from(&config.title), MB_ICONERROR | MB_OK);
            }
            app.handle().exit(1);
        }
        Ok(())
    });
    (builder, context)
}

fn choose_profile(candidates: impl IntoIterator<Item = PathBuf>) -> io::Result<PathBuf> {
    let mut errors = Vec::new();
    for path in candidates {
        match writable_profile(&path) {
            Ok(()) => return Ok(path),
            Err(error) => errors.push(format!("{}: {error}", path.display())),
        }
    }
    Err(io::Error::other(errors.join("\n")))
}

fn writable_profile(path: &std::path::Path) -> io::Result<()> {
    let browser = path.join("EBWebView");
    fs::create_dir_all(&browser)?;
    // A pre-existing directory can still be read-only. Probe without touching
    // existing settings, documents or drafts.
    tempfile::tempfile_in(&browser)?;
    let profile = browser.join("Default");
    if profile.exists() {
        tempfile::tempfile_in(profile)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preserves_usable_profiles_and_falls_back_if_storage_is_blocked() {
        let exe = std::env::current_exe().unwrap();
        let root = tempfile::tempdir_in(exe.parent().unwrap()).unwrap();
        let preferred = root.path().join("existing");
        let fallback = root.path().join("fallback");
        let blocked = root.path().join("blocked");
        fs::write(&blocked, "untouched").unwrap();
        assert_eq!(
            choose_profile([preferred.clone(), fallback.clone()]).unwrap(),
            preferred
        );
        assert!(!fallback.exists());
        assert_eq!(
            choose_profile([blocked.clone(), blocked.join("temp"), fallback.clone()]).unwrap(),
            fallback
        );
        assert_eq!(fs::read_to_string(&blocked).unwrap(), "untouched");
        assert!(choose_profile([blocked]).is_err());
    }
}

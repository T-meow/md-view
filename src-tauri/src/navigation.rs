use tauri::{plugin::TauriPlugin, Manager, Runtime, Url};

pub fn plugin<R: Runtime>() -> TauriPlugin<R> {
    tauri::plugin::Builder::new("navigation-guard")
        .on_navigation(|webview, url| {
            let dev_url = if cfg!(debug_assertions) {
                webview.app_handle().config().build.dev_url.as_ref()
            } else {
                None
            };
            is_app_url(url, dev_url)
        })
        .build()
}

fn is_app_url(url: &Url, dev_url: Option<&Url>) -> bool {
    if !url.username().is_empty() || url.password().is_some() {
        return false;
    }
    let bundled = url.port().is_none()
        && match url.scheme() {
            "tauri" => url.host_str() == Some("localhost"),
            "http" | "https" => url.host_str() == Some("tauri.localhost"),
            _ => false,
        };
    bundled || dev_url.is_some_and(|dev| url.origin() == dev.origin())
}

// The system browser must never receive a WebView asset or app URL.
pub fn is_allowed_external_url(raw: &str) -> bool {
    if raw.trim() != raw || raw.chars().any(char::is_control) {
        return false;
    }
    let Ok(url) = Url::parse(raw) else {
        return false;
    };
    match url.scheme() {
        "mailto" | "tel" => !url.path().is_empty(),
        "http" | "https" => {
            let Some((_, rest)) = raw.split_once("://") else {
                return false;
            };
            let Some(host) = url.host_str() else {
                return false;
            };
            let host = host.trim_end_matches('.');
            !rest.starts_with(['/', '\\'])
                && !matches!(host, "tauri.localhost" | "asset.localhost" | "ipc.localhost")
                && !(url.port() == Some(1420) && matches!(host, "127.0.0.1" | "localhost" | "[::1]"))
        }
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_explicit_external_destinations_reach_the_browser() {
        for href in [
            "https://example.org/path?q=1#intro",
            "http://localhost:3000/docs",
            "mailto:user@example.org",
            "tel:123",
        ] {
            assert!(is_allowed_external_url(href), "{href}");
        }
        for href in [
            "#intro",
            "docs/file.md",
            "https:relative",
            "https:///example.org",
            "https://",
            "https://example.org/\n",
            "tauri://localhost/",
            "http://TAURI.localhost./#intro",
            "https://asset.localhost/file",
            "http://ipc.localhost/",
            "http://127.0.0.1:1420/",
        ] {
            assert!(!is_allowed_external_url(href), "{href}");
        }
        assert!(crate::is_external_href("//example.org/docs.md"));
    }

    #[test]
    fn navigation_stays_on_the_application_origin() {
        for url in [
            "tauri://localhost/#intro",
            "http://tauri.localhost/",
            "https://tauri.localhost/",
        ] {
            assert!(is_app_url(&Url::parse(url).unwrap(), None), "{url}");
        }
        for url in [
            "https://example.com/",
            "https://tauri.localhost.evil.test/",
            "http://tauri.localhost:9000/",
            "file:///C:/private.txt",
            "data:text/html,test",
            "javascript:alert(1)",
            "http://127.0.0.1:1420/",
        ] {
            assert!(!is_app_url(&Url::parse(url).unwrap(), None), "{url}");
        }
        let dev = Url::parse("http://127.0.0.1:1420").unwrap();
        assert!(is_app_url(&dev.join("/#intro").unwrap(), Some(&dev)));
        assert!(!is_app_url(
            &Url::parse("http://127.0.0.1:1421/").unwrap(),
            Some(&dev),
        ));
    }
}

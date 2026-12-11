use std::fs::{self, File};
use std::io::{BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::time::Duration;

use futures_util::StreamExt;
use sha2::{Digest, Sha256};

#[derive(Debug, Clone)]
pub struct DownloadResult {
    pub path: PathBuf,
    pub cache_hit: bool,
    pub sha256: String,
}

/// Secure HTTPS-only downloader with persistent cache and SHA-256 verification.
#[derive(Debug, Clone)]
pub struct Downloader {
    cache_dir: PathBuf,
    client: reqwest::Client,
}

impl Default for Downloader {
    fn default() -> Self {
        let base = dirs::cache_dir().unwrap_or_else(std::env::temp_dir);
        Self::with_cache_dir(base.join("code-env").join("downloads"))
    }
}

impl Downloader {
    /// Creates a [`Downloader`] storing cached files under `cache_dir`.
    pub fn with_cache_dir(cache_dir: PathBuf) -> Self {
        let client = reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(20))
            .timeout(Duration::from_secs(300))
            .user_agent("Code-ENV/0.1")
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());

        Self { cache_dir, client }
    }

    pub fn cache_dir(&self) -> &Path {
        &self.cache_dir
    }

    /// Validates that `url` uses `https://` and has a valid host.
    pub fn validate_https_url(url: &str) -> Result<reqwest::Url, String> {
        let trimmed = url.trim();
        let parsed = reqwest::Url::parse(trimmed)
            .map_err(|err| format!("Invalid download URL '{trimmed}': {err}"))?;

        if parsed.scheme() != "https" {
            return Err(format!(
                "Security policy violation: only HTTPS URLs are allowed (got '{}')",
                parsed.scheme()
            ));
        }

        if parsed.host_str().is_none() {
            return Err(format!("Download URL '{trimmed}' is missing a host"));
        }

        Ok(parsed)
    }

    /// Computes the deterministic cache file path for a validated HTTPS URL.
    pub fn cache_path_for_url(&self, url: &reqwest::Url) -> PathBuf {
        let mut hasher = Sha256::new();
        hasher.update(url.as_str().as_bytes());
        let url_hash = hex::encode(hasher.finalize());
        let short_hash = &url_hash[..16];

        let raw_name = url
            .path_segments()
            .and_then(|mut segments| segments.rfind(|s| !s.is_empty()))
            .unwrap_or("installer.bin");

        let safe_name: String = raw_name
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                    c
                } else {
                    '_'
                }
            })
            .collect();

        let file_name = if safe_name.is_empty() {
            format!("{short_hash}_installer.bin")
        } else {
            format!("{short_hash}_{safe_name}")
        };

        self.cache_dir.join(file_name)
    }

    /// Downloads `url` (or reuses a valid cached copy) and enforces `expected_sha256` if provided.
    pub async fn download(
        &self,
        url: &str,
        expected_sha256: Option<&str>,
    ) -> Result<DownloadResult, String> {
        let parsed_url = Self::validate_https_url(url)?;
        let normalized_expected = normalize_sha256(expected_sha256)?;

        fs::create_dir_all(&self.cache_dir).map_err(|err| {
            format!(
                "Failed to create download cache directory '{}': {err}",
                self.cache_dir.display()
            )
        })?;

        let dest_path = self.cache_path_for_url(&parsed_url);

        if let Some(hit) = check_cached_file(&dest_path, normalized_expected.as_deref())? {
            return Ok(hit);
        }

        let part_path = dest_path.with_extension("part");
        let _ = fs::remove_file(&part_path);

        let response = self
            .client
            .get(parsed_url.clone())
            .send()
            .await
            .map_err(|err| format!("Failed to download '{url}': {err}"))?
            .error_for_status()
            .map_err(|err| format!("Download returned HTTP error for '{url}': {err}"))?;

        let mut file = File::create(&part_path).map_err(|err| {
            format!(
                "Failed to create temporary download file '{}': {err}",
                part_path.display()
            )
        })?;

        let mut stream = response.bytes_stream();
        while let Some(chunk_res) = stream.next().await {
            let chunk = match chunk_res {
                Ok(c) => c,
                Err(err) => {
                    let _ = fs::remove_file(&part_path);
                    return Err(format!("Stream error while downloading '{url}': {err}"));
                }
            };
            if let Err(err) = file.write_all(&chunk) {
                let _ = fs::remove_file(&part_path);
                return Err(format!(
                    "Failed to write downloaded chunk to '{}': {err}",
                    part_path.display()
                ));
            }
        }

        file.flush().map_err(|err| {
            let _ = fs::remove_file(&part_path);
            format!("Failed to flush '{}': {err}", part_path.display())
        })?;
        drop(file);

        fs::rename(&part_path, &dest_path).map_err(|err| {
            let _ = fs::remove_file(&part_path);
            format!(
                "Failed to finalize cached download '{}': {err}",
                dest_path.display()
            )
        })?;

        let actual_sha256 = verify_and_enforce_sha256(&dest_path, normalized_expected.as_deref())?;

        Ok(DownloadResult {
            path: dest_path,
            cache_hit: false,
            sha256: actual_sha256,
        })
    }
}

/// Computes the lowercase hex SHA-256 digest of a file using streaming reads.
pub fn compute_file_sha256(path: &Path) -> Result<String, String> {
    let file = File::open(path)
        .map_err(|err| format!("Failed to open '{}' for SHA-256 check: {err}", path.display()))?;
    let mut reader = BufReader::new(file);
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];

    loop {
        let read_bytes = reader
            .read(&mut buf)
            .map_err(|err| format!("Failed to read '{}' for SHA-256 check: {err}", path.display()))?;
        if read_bytes == 0 {
            break;
        }
        hasher.update(&buf[..read_bytes]);
    }

    Ok(hex::encode(hasher.finalize()))
}

/// Verifies `path` against `expected_sha256`; deletes `path` immediately on mismatch.
pub fn verify_and_enforce_sha256(
    path: &Path,
    expected_sha256: Option<&str>,
) -> Result<String, String> {
    let actual = compute_file_sha256(path)?;
    if let Some(expected) = expected_sha256 {
        if !actual.eq_ignore_ascii_case(expected) {
            let _ = fs::remove_file(path);
            return Err(format!(
                "SHA-256 checksum mismatch for '{}': expected {expected}, got {actual}. File deleted.",
                path.display()
            ));
        }
    }
    Ok(actual)
}

fn normalize_sha256(expected: Option<&str>) -> Result<Option<String>, String> {
    match expected.map(str::trim).filter(|s| !s.is_empty()) {
        None => Ok(None),
        Some(raw) => {
            if raw.len() != 64 || !raw.bytes().all(|b| b.is_ascii_hexdigit()) {
                return Err(format!("Invalid SHA-256 digest format in recipe: '{raw}'"));
            }
            Ok(Some(raw.to_ascii_lowercase()))
        }
    }
}

fn check_cached_file(
    dest_path: &Path,
    expected_sha256: Option<&str>,
) -> Result<Option<DownloadResult>, String> {
    let Ok(meta) = fs::metadata(dest_path) else {
        return Ok(None);
    };
    if !meta.is_file() || meta.len() == 0 {
        let _ = fs::remove_file(dest_path);
        return Ok(None);
    }

    match verify_and_enforce_sha256(dest_path, expected_sha256) {
        Ok(actual) => Ok(Some(DownloadResult {
            path: dest_path.to_path_buf(),
            cache_hit: true,
            sha256: actual,
        })),
        Err(_) => {
            // Corrupted or stale cache entry was deleted by `verify_and_enforce_sha256`.
            Ok(None)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn unique_temp_dir(label: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "code_env_dl_{label}_{}_{}",
            std::process::id(),
            chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn rejects_non_https_urls() {
        assert!(Downloader::validate_https_url("http://example.com/file.exe").is_err());
        assert!(Downloader::validate_https_url("file:///etc/passwd").is_err());
        assert!(Downloader::validate_https_url("ftp://example.com/a.tar.gz").is_err());
        assert!(Downloader::validate_https_url("not a url").is_err());
        assert!(Downloader::validate_https_url("https://astral.sh/uv/install.sh").is_ok());
    }

    #[test]
    fn verify_and_enforce_sha256_deletes_file_on_mismatch() {
        let dir = unique_temp_dir("mismatch");
        let file_path = dir.join("payload.bin");
        fs::write(&file_path, b"hello world").unwrap();

        let wrong_hash = "0".repeat(64);
        let result = verify_and_enforce_sha256(&file_path, Some(&wrong_hash));
        assert!(result.is_err());
        assert!(!file_path.exists(), "mismatched file must be deleted");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn cache_hit_returns_verified_file_without_network() {
        let dir = unique_temp_dir("cache_hit");
        let downloader = Downloader::with_cache_dir(dir.clone());
        let url = Downloader::validate_https_url("https://example.com/tools/uv.tar.gz").unwrap();
        let cached_path = downloader.cache_path_for_url(&url);

        fs::write(&cached_path, b"cached installer bytes").unwrap();
        let expected_hash = compute_file_sha256(&cached_path).unwrap();

        let hit = check_cached_file(&cached_path, Some(&expected_hash))
            .unwrap()
            .expect("should hit cache when hash matches");
        assert!(hit.cache_hit);
        assert_eq!(hit.sha256, expected_hash);
        assert_eq!(hit.path, cached_path);

        let _ = fs::remove_dir_all(&dir);
    }
}

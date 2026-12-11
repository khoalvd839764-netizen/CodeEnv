use std::io::{BufRead, BufReader};
use std::process::{Command, Stdio};
use std::sync::Mutex;

use chrono::Utc;
use tauri::{AppHandle, Emitter};

use crate::models::{InstallProgress, InstallStage, LogEvent, LogLevel};

/// Sink for streaming installation logs and progress updates.
pub trait EventSink: Send + Sync {
    fn emit_log(&self, event: LogEvent);
    fn emit_progress(&self, event: InstallProgress);
}

/// Tauri [`EventSink`] that emits `install://log` and `install://progress` events to the WebView.
pub struct TauriEventSink {
    app: AppHandle,
}

impl TauriEventSink {
    pub fn new(app: AppHandle) -> Self {
        Self { app }
    }
}

impl EventSink for TauriEventSink {
    fn emit_log(&self, event: LogEvent) {
        let _ = self.app.emit("install://log", event);
    }

    fn emit_progress(&self, event: InstallProgress) {
        let _ = self.app.emit("install://progress", event);
    }
}

/// In-memory [`EventSink`] for unit tests and diagnostics.
#[derive(Default)]
pub struct RecordingEventSink {
    pub logs: Mutex<Vec<LogEvent>>,
    pub progress: Mutex<Vec<InstallProgress>>,
}

impl EventSink for RecordingEventSink {
    fn emit_log(&self, event: LogEvent) {
        if let Ok(mut guard) = self.logs.lock() {
            guard.push(event);
        }
    }

    fn emit_progress(&self, event: InstallProgress) {
        if let Ok(mut guard) = self.progress.lock() {
            guard.push(event);
        }
    }
}

#[derive(Debug, Clone)]
pub struct CommandCapture {
    pub success: bool,
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
}

pub fn now_timestamp() -> String {
    Utc::now().to_rfc3339()
}

pub fn log_message(sink: &dyn EventSink, recipe_id: Option<&str>, level: LogLevel, message: impl Into<String>) {
    sink.emit_log(LogEvent {
        recipe_id: recipe_id.map(ToString::to_string),
        level,
        message: message.into(),
        timestamp: now_timestamp(),
    });
}

pub fn emit_progress(
    sink: &dyn EventSink,
    recipe_id: &str,
    stage: InstallStage,
    percent: u8,
    message: impl Into<String>,
) {
    sink.emit_progress(InstallProgress {
        recipe_id: recipe_id.to_string(),
        stage,
        percent,
        message: message.into(),
    });
}

/// Executes `bin` with `args` as an argument array (no shell interpolation) and streams stdout/stderr.
pub fn run_streaming(
    bin: &str,
    args: &[&str],
    envs: &[(&str, &str)],
    recipe_id: Option<&str>,
    sink: &dyn EventSink,
) -> Result<(), String> {
    if bin.trim().is_empty() {
        return Err("Command binary must not be empty".to_string());
    }

    let mut command = Command::new(bin);
    command
        .args(args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    for (key, val) in envs {
        command.env(key, val);
    }

    let mut child = command
        .spawn()
        .map_err(|err| format!("Failed to start '{bin}': {err}"))?;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    std::thread::scope(|scope| {
        if let Some(out) = stdout {
            scope.spawn(move || {
                let reader = BufReader::new(out);
                for line in reader.lines().map_while(Result::ok) {
                    if !line.trim().is_empty() {
                        log_message(sink, recipe_id, LogLevel::Stdout, line);
                    }
                }
            });
        }

        if let Some(err_stream) = stderr {
            scope.spawn(move || {
                let reader = BufReader::new(err_stream);
                for line in reader.lines().map_while(Result::ok) {
                    if !line.trim().is_empty() {
                        log_message(sink, recipe_id, LogLevel::Stderr, line);
                    }
                }
            });
        }
    });

    let status = child
        .wait()
        .map_err(|err| format!("Failed while waiting for '{bin}': {err}"))?;

    if status.success() {
        Ok(())
    } else {
        Err(format!(
            "Command '{bin}' exited with status {:?}",
            status.code()
        ))
    }
}

/// Runs `bin` with `args` as an argument array and captures stdout/stderr without shell execution.
pub fn run_capture(
    bin: &str,
    args: &[&str],
    envs: &[(&str, &str)],
) -> Result<CommandCapture, String> {
    if bin.trim().is_empty() {
        return Err("Command binary must not be empty".to_string());
    }

    let mut command = Command::new(bin);
    command.args(args);
    for (key, val) in envs {
        command.env(key, val);
    }

    let output = command
        .output()
        .map_err(|err| format!("Failed to execute '{bin}': {err}"))?;

    Ok(CommandCapture {
        success: output.status.success(),
        exit_code: output.status.code(),
        stdout: String::from_utf8_lossy(&output.stdout).trim().to_string(),
        stderr: String::from_utf8_lossy(&output.stderr).trim().to_string(),
    })
}

/// Splits a simple command string into `(program, args)` respecting single/double quotes.
/// Does not invoke a shell.
pub fn split_command_args(cmd: &str) -> Result<(String, Vec<String>), String> {
    let mut tokens = Vec::new();
    let mut current = String::new();
    let mut in_single = false;
    let mut in_double = false;
    let mut has_token = false;

    for ch in cmd.trim().chars() {
        match ch {
            '\'' if !in_double => {
                in_single = !in_single;
                has_token = true;
            }
            '"' if !in_single => {
                in_double = !in_double;
                has_token = true;
            }
            c if c.is_whitespace() && !in_single && !in_double => {
                if has_token {
                    tokens.push(std::mem::take(&mut current));
                    has_token = false;
                }
            }
            c => {
                current.push(c);
                has_token = true;
            }
        }
    }

    if in_single || in_double {
        return Err(format!("Unterminated quote in command '{cmd}'"));
    }
    if has_token {
        tokens.push(current);
    }
    if tokens.is_empty() {
        return Err("Command string is empty".to_string());
    }

    let program = tokens.remove(0);
    Ok((program, tokens))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_quoted_command_into_program_and_args() {
        let (bin, args) =
            split_command_args("fnm exec --using=\"lts-latest\" node --version").unwrap();
        assert_eq!(bin, "fnm");
        assert_eq!(args, vec!["exec", "--using=lts-latest", "node", "--version"]);
    }

    #[test]
    fn streams_stdout_and_stderr_events() {
        if crate::os::get_driver().find_command_path("sh").is_none() {
            return;
        }
        let sink = RecordingEventSink::default();
        let res = run_streaming(
            "sh",
            &["-c", "echo hello-out; echo hello-err >&2"],
            &[],
            Some("test"),
            &sink,
        );
        assert!(res.is_ok());

        let logs = sink.logs.lock().unwrap();
        assert!(logs
            .iter()
            .any(|l| matches!(l.level, LogLevel::Stdout) && l.message.contains("hello-out")));
        assert!(logs
            .iter()
            .any(|l| matches!(l.level, LogLevel::Stderr) && l.message.contains("hello-err")));
    }
}

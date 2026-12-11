import { useEffect, useRef, useState } from "react";
import { useInstall } from "../context/InstallContext";
import { useI18n } from "../i18n/I18nContext";
import type { LogLevel } from "../types";

const LEVEL_STYLES: Record<LogLevel, string> = {
  info: "text-[#4da3ff]",
  stdout: "text-[#b6c4d0]",
  stderr: "text-[#f0b44c]",
  warn: "text-[#f0b44c]",
  error: "text-rose-400",
};

interface TerminalLogProps {
  onRetryComplete?: () => void;
}

export function TerminalLog({ onRetryComplete }: TerminalLogProps) {
  const { t } = useI18n();
  const {
    logs,
    progressMap,
    isInstalling,
    terminalOpen,
    setTerminalOpen,
    failedIds,
    retryFailed,
    clearLogs,
  } = useInstall();

  const [expanded, setExpanded] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (autoScroll && terminalOpen) {
      logEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs, autoScroll, terminalOpen]);

  if (!terminalOpen) {
    return null;
  }

  const progressItems = Object.values(progressMap);

  let statusText = t("terminal.idle");
  let statusBadgeClass = "bg-[#243445] text-[#b6c4d0]";

  if (isInstalling) {
    statusText = t("terminal.running");
    statusBadgeClass = "bg-[#4da3ff]/20 text-[#4da3ff]";
  } else if (failedIds.length > 0) {
    statusText = t("terminal.completedWithErrors", { count: failedIds.length });
    statusBadgeClass = "bg-rose-500/20 text-rose-300";
  } else if (progressItems.length > 0) {
    statusText = t("terminal.allCompleted");
    statusBadgeClass = "bg-[#62d2a2]/20 text-[#62d2a2]";
  }

  return (
    <section
      className={`dash flex flex-col border-t border-[#243445] bg-[#0d151e] text-[#dce5ec] shadow-2xl transition-all ${
        expanded ? "h-96" : "h-60"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#243445] bg-[#131e2a] px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-semibold  text-[#dce5ec]">
            {t("terminal.title")}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass}`}>
            {statusText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {failedIds.length > 0 && !isInstalling && (
            <button
              type="button"
              onClick={() => void retryFailed(onRetryComplete)}
              className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-rose-500"
            >
              {t("terminal.retryFailed", { count: failedIds.length })}
            </button>
          )}

          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#8499ab]">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-600 bg-[#1b2a3a] text-[#4da3ff]"
            />
            {t("terminal.autoScroll")}
          </label>

          <button
            type="button"
            onClick={clearLogs}
            className="rounded px-2 py-1 text-xs text-[#8499ab] hover:bg-[#1b2a3a] hover:text-[#dce5ec]"
          >
            {t("common.clear")}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="rounded px-2 py-1 text-xs text-[#8499ab] hover:bg-[#1b2a3a] hover:text-[#dce5ec]"
          >
            {expanded ? t("common.collapse") : t("common.expand")}
          </button>

          <button
            type="button"
            onClick={() => setTerminalOpen(false)}
            className="rounded px-2 py-1 text-xs text-[#8499ab] hover:bg-[#1b2a3a] hover:text-[#dce5ec]"
          >
            {t("common.close")}
          </button>
        </div>
      </div>

      {progressItems.length > 0 && (
        <div className="flex flex-wrap gap-2 border-b border-[#243445] bg-[#131e2a]/60 px-4 py-1.5">
          {progressItems.map((item) => (
            <div
              key={item.recipe_id}
              className="flex items-center gap-2 rounded bg-[#1b2a3a] px-2 py-0.5 text-[11px]"
            >
              <span className="font-mono font-semibold text-[#dce5ec]">
                {item.recipe_id}
              </span>
              <span className="text-[#8499ab]">{t(`status.${item.stage}`)}</span>
              <span className="font-mono text-[#4da3ff]">{item.percent}%</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-2 font-mono text-xs leading-5">
        {logs.length === 0 ? (
          <div className="text-[#8499ab]">{t("terminal.empty")}</div>
        ) : (
          logs.map((entry, idx) => (
            <div key={`${entry.timestamp}-${idx}`} className="flex gap-2 break-all py-0.5">
              <span className="shrink-0 text-[#8499ab]">
                {entry.timestamp.slice(11, 19) || entry.timestamp}
              </span>
              {entry.recipe_id && (
                <span className="shrink-0 rounded bg-[#1b2a3a] px-1.5 text-[10px] text-[#4da3ff]">
                  {entry.recipe_id}
                </span>
              )}
              <span className={LEVEL_STYLES[entry.level] ?? "text-[#b6c4d0]"}>
                {entry.message}
              </span>
            </div>
          ))
        )}
        <div ref={logEndRef} />
      </div>
    </section>
  );
}

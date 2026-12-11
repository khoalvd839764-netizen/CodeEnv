import { useEffect, useRef, useState } from "react";
import { useInstall } from "../context/InstallContext";
import { useI18n } from "../i18n/I18nContext";
import type { LogLevel } from "../types";

const LEVEL_STYLES: Record<LogLevel, string> = {
  info: "text-sky-400",
  stdout: "text-slate-300",
  stderr: "text-amber-300",
  warn: "text-amber-400",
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
  let statusBadgeClass = "bg-slate-700 text-slate-300";

  if (isInstalling) {
    statusText = t("terminal.running");
    statusBadgeClass = "bg-indigo-500/20 text-indigo-300";
  } else if (failedIds.length > 0) {
    statusText = t("terminal.completedWithErrors", { count: failedIds.length });
    statusBadgeClass = "bg-rose-500/20 text-rose-300";
  } else if (progressItems.length > 0) {
    statusText = t("terminal.allCompleted");
    statusBadgeClass = "bg-emerald-500/20 text-emerald-300";
  }

  return (
    <section
      className={`flex flex-col border-t border-slate-700 bg-slate-950 text-slate-100 shadow-2xl transition-all ${
        expanded ? "h-96" : "h-60"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-200">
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

          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-800 text-indigo-500"
            />
            {t("terminal.autoScroll")}
          </label>

          <button
            type="button"
            onClick={clearLogs}
            className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            {t("common.clear")}
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            {expanded ? t("common.collapse") : t("common.expand")}
          </button>

          <button
            type="button"
            onClick={() => setTerminalOpen(false)}
            className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            {t("common.close")}
          </button>
        </div>
      </div>

      {progressItems.length > 0 && (
        <div className="flex flex-wrap gap-2 border-b border-slate-800/80 bg-slate-900/50 px-4 py-1.5">
          {progressItems.map((item) => (
            <div
              key={item.recipe_id}
              className="flex items-center gap-2 rounded bg-slate-800/80 px-2 py-0.5 text-[11px]"
            >
              <span className="font-mono font-semibold text-slate-200">
                {item.recipe_id}
              </span>
              <span className="text-slate-400">{t(`status.${item.stage}`)}</span>
              <span className="font-mono text-indigo-300">{item.percent}%</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-2 font-mono text-xs leading-5">
        {logs.length === 0 ? (
          <div className="text-slate-500">{t("terminal.empty")}</div>
        ) : (
          logs.map((entry, idx) => (
            <div key={`${entry.timestamp}-${idx}`} className="flex gap-2 break-all py-0.5">
              <span className="shrink-0 text-slate-600">
                {entry.timestamp.slice(11, 19) || entry.timestamp}
              </span>
              {entry.recipe_id && (
                <span className="shrink-0 rounded bg-slate-800 px-1.5 text-[10px] text-indigo-300">
                  {entry.recipe_id}
                </span>
              )}
              <span className={LEVEL_STYLES[entry.level] ?? "text-slate-300"}>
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

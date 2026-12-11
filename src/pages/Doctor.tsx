import { useState } from "react";
import { BackendOfflineNotice } from "../components/BackendOfflineNotice";
import { ErrorBanner } from "../components/ErrorBanner";
import { useI18n } from "../i18n/I18nContext";
import {
  classifyIpcError,
  fixIssue,
  runDoctor,
  type ClassifiedError,
} from "../services/ipc";
import type { DiagnosticIssue, FixResult, IssueSeverity } from "../types";

const SEVERITY_STYLES: Record<IssueSeverity, string> = {
  info: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  error: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
};

interface DoctorProps {
  onIssuesChange?: (count: number) => void;
}

export function Doctor({ onIssuesChange }: DoctorProps) {
  const { t } = useI18n();

  const [issues, setIssues] = useState<DiagnosticIssue[]>([]);
  const [hasScanned, setHasScanned] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [fixResults, setFixResults] = useState<Record<string, FixResult>>({});
  const [error, setError] = useState<ClassifiedError | null>(null);

  const handleScan = async () => {
    setScanning(true);
    setError(null);
    setFixResults({});
    try {
      const found = await runDoctor();
      setIssues(found);
      setHasScanned(true);
      onIssuesChange?.(found.length);
    } catch (err) {
      setError(classifyIpcError(err));
    } finally {
      setScanning(false);
    }
  };

  const handleAutoFix = async (issueId: string) => {
    setFixingId(issueId);
    setError(null);
    try {
      const result = await fixIssue(issueId);
      setFixResults((prev) => ({
        ...prev,
        [issueId]: result,
      }));
    } catch (err) {
      setError(classifyIpcError(err));
    } finally {
      setFixingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("doctor.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t("doctor.subtitle")}
          </p>
        </div>

        <button
          type="button"
          disabled={scanning || fixingId !== null}
          onClick={() => void handleScan()}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-500 disabled:opacity-50"
        >
          {scanning ? t("doctor.scanning") : t("doctor.scanHealth")}
        </button>
      </div>

      {error?.kind === "backend_unavailable" ? (
        <BackendOfflineNotice onRetry={handleScan} retrying={scanning} />
      ) : error ? (
        <ErrorBanner error={error} onRetry={handleScan} />
      ) : scanning ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          {t("doctor.scanning")}
        </div>
      ) : !hasScanned ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t("doctor.promptScanTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("doctor.promptScanDesc")}
          </p>
        </div>
      ) : issues.length === 0 ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-8 text-center">
          <h2 className="text-base font-semibold text-emerald-800 dark:text-emerald-200">
            {t("doctor.healthyTitle")}
          </h2>
          <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-300">
            {t("doctor.healthyDesc")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t("doctor.issuesFound", { count: issues.length })}
          </div>

          <div className="space-y-3">
            {issues.map((issue) => {
              const result = fixResults[issue.id];
              const isFixing = fixingId === issue.id;

              return (
                <div
                  key={issue.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                            SEVERITY_STYLES[issue.severity]
                          }`}
                        >
                          {t(`doctor.severity.${issue.severity}`)}
                        </span>
                        <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                          {issue.title}
                        </h3>
                        {issue.related_tool && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {t("doctor.relatedTool", { tool: issue.related_tool })}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {issue.description}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {issue.auto_fixable ? (
                        <button
                          type="button"
                          disabled={isFixing || result?.success === true}
                          onClick={() => void handleAutoFix(issue.id)}
                          className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {result?.success
                            ? t("doctor.fixed")
                            : isFixing
                              ? t("doctor.fixing")
                              : t("doctor.autoFix")}
                        </button>
                      ) : (
                        <span className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                          {t("doctor.manualFixOnly")}
                        </span>
                      )}
                    </div>
                  </div>

                  {result && (
                    <div
                      className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                        result.success
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                          : "border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                      }`}
                    >
                      {result.message}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from "react";
import { useI18n } from "../i18n/I18nContext";
import type { ClassifiedError } from "../services/ipc";

interface ErrorBannerProps {
  error: ClassifiedError;
  onRetry?: () => void | Promise<void>;
}

export function ErrorBanner({ error, onRetry }: ErrorBannerProps) {
  const { t } = useI18n();
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-rose-900 dark:text-rose-200">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm font-semibold">
            {t(`errors.${error.kind}.title`)}
          </div>
          <p className="text-xs text-rose-800 dark:text-rose-300">
            {t(`errors.${error.kind}.description`)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {error.message && (
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="rounded-md border border-rose-500/30 bg-white/70 px-2.5 py-1 text-xs font-medium text-rose-800 transition-colors hover:bg-white dark:bg-slate-900/60 dark:text-rose-200"
            >
              {showDetails ? t("common.hideDetails") : t("common.showDetails")}
            </button>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={() => void onRetry()}
              className="rounded-md bg-rose-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
            >
              {t("common.retry")}
            </button>
          )}
        </div>
      </div>

      {showDetails && error.message && (
        <pre className="mt-3 overflow-x-auto rounded-lg border border-rose-500/20 bg-white/80 p-2.5 font-mono text-[11px] text-rose-900 dark:bg-slate-950/60 dark:text-rose-200">
          {error.message}
        </pre>
      )}
    </div>
  );
}

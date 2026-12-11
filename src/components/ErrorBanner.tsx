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
    <div className="dash rounded-lg border border-[#e5484d] bg-[color-mix(in_srgb,#e5484d_10%,transparent)] p-4 text-[var(--d-text)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-sm font-semibold">
            {t(`errors.${error.kind}.title`)}
          </div>
          <p className="text-xs text-[var(--d-text)]">
            {t(`errors.${error.kind}.description`)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {error.message && (
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="rounded-md border border-[#e5484d] bg-[var(--d-panel)] px-2.5 py-1 text-xs font-medium text-[var(--d-text)] transition-colors hover:bg-[var(--d-panel)]"
            >
              {showDetails ? t("common.hideDetails") : t("common.showDetails")}
            </button>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={() => void onRetry()}
              className="rounded-md bg-[#e5484d] px-3 py-1 text-xs font-semibold text-[#ffffff] transition-colors hover:opacity-90"
            >
              {t("common.retry")}
            </button>
          )}
        </div>
      </div>

      {showDetails && error.message && (
        <pre className="mt-3 overflow-x-auto rounded-lg border border-[#e5484d] bg-[var(--d-panel)] p-2.5 font-mono text-[11px] text-[var(--d-text)]">
          {error.message}
        </pre>
      )}
    </div>
  );
}

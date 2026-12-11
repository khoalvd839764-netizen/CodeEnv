import { useI18n } from "../i18n/I18nContext";

interface BackendOfflineNoticeProps {
  onRetry?: () => void | Promise<void>;
  retrying?: boolean;
}

export function BackendOfflineNotice({
  onRetry,
  retrying = false,
}: BackendOfflineNoticeProps) {
  const { t } = useI18n();

  return (
    <div className="dash rounded-lg border border-[var(--d-missing)] bg-[color-mix(in_srgb,var(--d-missing)_10%,transparent)] p-6 text-[var(--d-text)]">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="text-sm font-semibold text-[var(--d-text)]">
            {t("backendOffline.title")}
          </h2>
          <p className="text-xs leading-relaxed text-[var(--d-text)]">
            {t("backendOffline.description")}
          </p>
        </div>

        {onRetry && (
          <button
            type="button"
            disabled={retrying}
            onClick={() => void onRetry()}
            className="rounded-lg border border-[var(--d-missing)] bg-[var(--d-panel)] px-3.5 py-1.5 text-xs font-semibold text-[var(--d-text)] transition-colors hover:bg-[var(--d-sunken)] disabled:opacity-50"
          >
            {retrying ? t("common.loading") : t("backendOffline.retry")}
          </button>
        )}
      </div>
    </div>
  );
}

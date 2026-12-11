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
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-slate-800 dark:text-slate-100">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
            {t("backendOffline.title")}
          </h2>
          <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            {t("backendOffline.description")}
          </p>
        </div>

        {onRetry && (
          <button
            type="button"
            disabled={retrying}
            onClick={() => void onRetry()}
            className="rounded-lg border border-amber-500/40 bg-white px-3.5 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-50 disabled:opacity-50 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-slate-800"
          >
            {retrying ? t("common.loading") : t("backendOffline.retry")}
          </button>
        )}
      </div>
    </div>
  );
}

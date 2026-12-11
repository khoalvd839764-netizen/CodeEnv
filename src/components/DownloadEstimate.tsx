import { useInstall } from "../context/InstallContext";
import { useI18n } from "../i18n/I18nContext";
import {
  ASSUMED_SPEED_MBPS,
  formatSize,
  type EstimateItem,
} from "../data/downloadSizes";

const SEGMENT_COLORS = [
  "bg-indigo-600",
  "bg-sky-500",
  "bg-teal-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-violet-500",
  "bg-emerald-500",
];

function formatDuration(seconds: number, t: (k: string, p?: Record<string, number>) => string) {
  if (seconds < 60) return t("estimate.lessThanMinute");
  const minutes = Math.round(seconds / 60);
  return t("estimate.minutes", { count: minutes });
}

interface DownloadEstimateProps {
  items: EstimateItem[];
}

export function DownloadEstimate({ items }: DownloadEstimateProps) {
  const { t } = useI18n();
  const { progressMap, isInstalling } = useInstall();

  if (items.length === 0) return null;

  const total = items.reduce((sum, item) => sum + item.mb, 0);
  const seconds = total / ASSUMED_SPEED_MBPS;

  const overall = isInstalling
    ? Math.round(
        items.reduce(
          (sum, item) => sum + (progressMap[item.id]?.percent ?? 0),
          0
        ) / items.length
      )
    : null;

  return (
    <div
      className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {t("estimate.total", { size: formatSize(total) })}
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          {t("estimate.time", { time: formatDuration(seconds, t) })}
        </div>
      </div>

      {overall === null ? (
        <>
          <div
            className="mt-2 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
            role="img"
            aria-label={t("estimate.barLabel", { size: formatSize(total) })}
          >
            {items.map((item, i) => (
              <div
                key={item.id}
                className={SEGMENT_COLORS[i % SEGMENT_COLORS.length]}
                style={{ width: `${(item.mb / total) * 100}%` }}
                title={`${item.name}: ${formatSize(item.mb)}`}
              />
            ))}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
            {items.map((item, i) => (
              <li key={item.id} className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-sm ${SEGMENT_COLORS[i % SEGMENT_COLORS.length]}`}
                />
                <span>{item.name}</span>
                <span className="font-mono">{formatSize(item.mb)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
            {t("estimate.disclaimer", { speed: ASSUMED_SPEED_MBPS })}
          </p>
        </>
      ) : (
        <div className="mt-2">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>{t("estimate.overall")}</span>
            <span className="font-mono">{overall}%</span>
          </div>
          <div
            className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={overall}
          >
            <div
              className="h-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${overall}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

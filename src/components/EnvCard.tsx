import { useI18n } from "../i18n/I18nContext";
import type { InstallProgress, RecipeSummary } from "../types";

export type CppCompilerOption = "winlibs" | "msys2" | "llvm";

interface EnvCardProps {
  recipe: RecipeSummary;
  selected: boolean;
  onToggle: (id: string) => void;
  progress?: InstallProgress;
  isWindows: boolean;
  cppCompiler: CppCompilerOption;
  onChangeCppCompiler: (compiler: CppCompilerOption) => void;
  disabled?: boolean;
}

export function EnvCard({
  recipe,
  selected,
  onToggle,
  progress,
  isWindows,
  cppCompiler,
  onChangeCppCompiler,
  disabled = false,
}: EnvCardProps) {
  const { t } = useI18n();

  const isFailed = progress?.stage === "failed";
  const isCompleted = progress?.stage === "completed";
  const isRunning =
    progress &&
    ["pending", "checking", "prerequisites", "installing", "verifying"].includes(
      progress.stage
    );

  let dotClass = "bg-amber-500";
  let statusLabel: string;
  let statusClass: string;

  if (isFailed) {
    dotClass = "bg-rose-500";
    statusLabel = t("status.error");
    statusClass = "text-rose-600 dark:text-rose-400";
  } else if (isRunning) {
    dotClass = "bg-indigo-500 animate-pulse";
    statusLabel = t(`status.${progress.stage}`);
    statusClass = "text-indigo-600 dark:text-indigo-400";
  } else if (recipe.installed || isCompleted) {
    dotClass = "bg-emerald-500";
    statusLabel = t("status.ready");
    statusClass = "text-emerald-600 dark:text-emerald-400";
  } else {
    dotClass = "bg-amber-500";
    statusLabel = t("status.missing");
    statusClass = "text-amber-600 dark:text-amber-400";
  }

  const categoryKey = recipe.category ?? "other";
  const categoryLabel = t(`dashboard.category.${categoryKey}`);

  return (
    <div
      className={`flex flex-col justify-between rounded-xl border p-4 transition-all ${
        selected
          ? "border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500/30 dark:border-indigo-500/70 dark:bg-indigo-950/20"
          : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-slate-700"
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={selected}
              disabled={disabled}
              onChange={() => onToggle(recipe.id)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {recipe.name}
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {categoryLabel}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {recipe.description}
              </p>
            </div>
          </label>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${statusClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
            {statusLabel}
          </span>
        </div>

        {(recipe.installed_version || recipe.prerequisites.length > 0) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 pl-7 text-xs text-slate-500 dark:text-slate-400">
            {recipe.installed_version && (
              <span>
                {t("dashboard.versionLabel")}{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                  {recipe.installed_version}
                </code>
              </span>
            )}
            {recipe.prerequisites.length > 0 && (
              <span>
                {t("dashboard.prerequisitesLabel")}{" "}
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {recipe.prerequisites.join(", ")}
                </span>
              </span>
            )}
          </div>
        )}

        {isWindows && recipe.id === "cpp" && (
          <div className="mt-3 pl-7">
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {t("dashboard.compilerLabel")}
            </label>
            <select
              value={cppCompiler}
              disabled={disabled}
              onChange={(e) => onChangeCppCompiler(e.target.value as CppCompilerOption)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="winlibs">{t("dashboard.compilers.winlibs")}</option>
              <option value="msys2">{t("dashboard.compilers.msys2")}</option>
              <option value="llvm">{t("dashboard.compilers.llvm")}</option>
            </select>
          </div>
        )}
      </div>

      {progress && (
        <div className="mt-3 pl-7">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="truncate">{progress.message || t(`status.${progress.stage}`)}</span>
            <span className="ml-2 font-mono">{progress.percent}%</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className={`h-full transition-all duration-300 ${
                isFailed
                  ? "bg-rose-500"
                  : isCompleted
                    ? "bg-emerald-500"
                    : "bg-indigo-500"
              }`}
              style={{ width: `${Math.min(100, Math.max(0, progress.percent))}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

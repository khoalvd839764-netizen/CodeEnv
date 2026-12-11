import { useI18n } from "../i18n/I18nContext";
import { RECIPE_DOWNLOAD_MB, UNKNOWN_RECIPE_MB, formatSize } from "../data/downloadSizes";
import type { InstallProgress, RecipeSummary } from "../types";

export type CppCompilerOption = "winlibs" | "msys2" | "llvm";

export const ROW_GRID =
  "grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[1.5rem_minmax(0,1fr)_9rem_6rem_6.5rem]";

interface EnvRowProps {
  recipe: RecipeSummary;
  selected: boolean;
  onToggle: (id: string) => void;
  progress?: InstallProgress;
  isWindows: boolean;
  cppCompiler: CppCompilerOption;
  onChangeCppCompiler: (compiler: CppCompilerOption) => void;
  disabled?: boolean;
}

export function EnvRow({
  recipe,
  selected,
  onToggle,
  progress,
  isWindows,
  cppCompiler,
  onChangeCppCompiler,
  disabled = false,
}: EnvRowProps) {
  const { t } = useI18n();

  const isFailed = progress?.stage === "failed";
  const isCompleted = progress?.stage === "completed";
  const isRunning =
    !!progress &&
    ["pending", "checking", "prerequisites", "installing", "verifying"].includes(progress.stage);
  const isReady = (recipe.installed || isCompleted) && !isFailed && !isRunning;

  const statusColor = isFailed
    ? "#e5484d"
    : isReady
      ? "var(--d-ready)"
      : isRunning
        ? "var(--d-action)"
        : "var(--d-missing)";
  const statusLabel = isFailed
    ? t("status.error")
    : isRunning
      ? t(`status.${progress.stage}`)
      : isReady
        ? t("status.ready")
        : t("status.missing");

  const size = RECIPE_DOWNLOAD_MB[recipe.id] ?? UNKNOWN_RECIPE_MB;
  const pct = Math.min(100, Math.max(0, progress?.percent ?? 0));
  const inputId = `env-${recipe.id}`;

  return (
    <div
      className={`border-t border-[var(--d-line)] px-4 py-3 first:border-t-0 ${
        selected ? "bg-[color-mix(in_srgb,var(--d-action)_8%,transparent)]" : ""
      }`}
    >
      <div className={ROW_GRID}>
        <input
          id={inputId}
          type="checkbox"
          checked={selected}
          disabled={disabled}
          onChange={() => onToggle(recipe.id)}
          className="h-4 w-4 accent-[var(--d-action)]"
        />

        <label htmlFor={inputId} className="min-w-0 cursor-pointer">
          <div className="truncate text-[15px] font-semibold">{recipe.name}</div>
          <div className="mt-0.5 line-clamp-1 text-[13px] text-[var(--d-muted)]">
            {recipe.description}
          </div>
        </label>

        <div className="hidden truncate font-mono text-xs text-[var(--d-muted)] sm:block">
          {recipe.installed_version ?? "-"}
        </div>
        <div className="hidden font-mono text-xs text-[var(--d-muted)] sm:block">
          {recipe.installed && !selected ? "-" : formatSize(size)}
        </div>

        <div
          className="flex items-center justify-end gap-2 text-[13px] font-medium sm:justify-start"
          style={{ color: statusColor }}
        >
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: statusColor }}
          />
          {statusLabel}
        </div>
      </div>

      {isWindows && recipe.id === "cpp" && (
        <div className="mt-2 pl-[2.25rem]">
          <label className="block text-xs text-[var(--d-muted)]" htmlFor="cpp-compiler">
            {t("dashboard.compilerLabel")}
          </label>
          <select
            id="cpp-compiler"
            value={cppCompiler}
            disabled={disabled}
            onChange={(e) => onChangeCppCompiler(e.target.value as CppCompilerOption)}
            className="mt-1 w-full max-w-sm rounded border border-[var(--d-line)] bg-[var(--d-sunken)] px-2 py-1.5 text-xs"
          >
            <option value="winlibs">{t("dashboard.compilers.winlibs")}</option>
            <option value="msys2">{t("dashboard.compilers.msys2")}</option>
            <option value="llvm">{t("dashboard.compilers.llvm")}</option>
          </select>
        </div>
      )}

      {progress && (
        <div className="mt-2 pl-[2.25rem]">
          <div className="flex items-center justify-between text-xs text-[var(--d-muted)]">
            <span className="truncate">{progress.message || statusLabel}</span>
            <span className="ml-2 font-mono">{pct}%</span>
          </div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--d-sunken)]">
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${pct}%`, backgroundColor: statusColor }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

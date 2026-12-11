import { useMemo, useState } from "react";
import { BackendOfflineNotice } from "../components/BackendOfflineNotice";
import { EnvCard, type CppCompilerOption } from "../components/EnvCard";
import { ErrorBanner } from "../components/ErrorBanner";
import { useInstall } from "../context/InstallContext";
import { useI18n } from "../i18n/I18nContext";
import type { ClassifiedError } from "../services/ipc";
import type { RecipeSummary, SystemInfo } from "../types";

interface DashboardProps {
  systemInfo: SystemInfo | null;
  recipes: RecipeSummary[];
  loading: boolean;
  error: ClassifiedError | null;
  onRescan: () => Promise<void>;
  onOpenLanguages: () => void;
}

export function Dashboard({
  systemInfo,
  recipes,
  loading,
  error,
  onRescan,
  onOpenLanguages,
}: DashboardProps) {
  const { t } = useI18n();
  const {
    progressMap,
    isInstalling,
    startInstall,
    runUpgrade,
    terminalOpen,
    setTerminalOpen,
  } = useInstall();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [cppCompiler, setCppCompiler] = useState<CppCompilerOption>("winlibs");

  const isWindows = useMemo(() => {
    return systemInfo?.os.toLowerCase().includes("win") ?? false;
  }, [systemInfo]);

  const toolRecipes = useMemo(() => {
    return recipes.filter(
      (r) => r.category !== "language" && r.category !== "compiler"
    );
  }, [recipes]);

  const updatableRecipes = useMemo(() => {
    return recipes.filter((r) => r.update_available);
  }, [recipes]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allSelected =
    toolRecipes.length > 0 && selectedIds.length === toolRecipes.length;

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(toolRecipes.map((r) => r.id));
    }
  };

  const handleInstallSelected = async () => {
    if (selectedIds.length === 0 || isInstalling) return;
    await startInstall(selectedIds, () => {
      void onRescan();
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t("dashboard.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t("dashboard.subtitle")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTerminalOpen(!terminalOpen)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {terminalOpen ? t("terminal.hideLog") : t("terminal.showLog")}
          </button>

          <button
            type="button"
            disabled={loading || isInstalling}
            onClick={() => void onRescan()}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {loading ? t("dashboard.scanning") : t("dashboard.rescan")}
          </button>
        </div>
      </div>

      {error?.kind === "backend_unavailable" ? (
        <BackendOfflineNotice onRetry={onRescan} retrying={loading} />
      ) : error ? (
        <ErrorBanner error={error} onRetry={onRescan} />
      ) : (
        <>
          <section className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-900/60">
            <span className="font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {t("dashboard.systemInfo")}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">{t("dashboard.os")}:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {loading && !systemInfo ? t("common.loading") : systemInfo?.os ?? t("common.unknown")}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">{t("dashboard.distro")}:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {loading && !systemInfo ? t("common.loading") : systemInfo?.distro ?? t("common.none")}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">{t("dashboard.arch")}:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                {loading && !systemInfo ? t("common.loading") : systemInfo?.arch ?? t("common.unknown")}
              </span>
            </div>
          </section>

          {updatableRecipes.length > 0 && (
            <section className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                    {t("dashboard.updatesBannerTitle", {
                      count: updatableRecipes.length,
                    })}
                  </h2>
                  <p className="mt-0.5 text-xs text-indigo-700 dark:text-indigo-300">
                    {t("dashboard.updatesBannerDesc")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenLanguages}
                  className="rounded-lg border border-indigo-500/30 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-50 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-slate-800"
                >
                  {t("dashboard.openLanguages")}
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {updatableRecipes.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 rounded-lg border border-indigo-500/20 bg-white px-3 py-1.5 text-xs dark:bg-slate-900/80"
                  >
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.name}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {item.installed_version} → {item.latest_version}
                    </span>
                    {item.has_upgrade_command && (
                      <button
                        type="button"
                        disabled={isInstalling}
                        onClick={() =>
                          void runUpgrade(item.id, () => {
                            void onRescan();
                          })
                        }
                        className="rounded bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                      >
                        {t("dashboard.updateNow")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {t("dashboard.environmentsTitle")}
                </h2>
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {t("dashboard.environmentsCount", { count: toolRecipes.length })}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {toolRecipes.length > 0 && (
                  <button
                    type="button"
                    disabled={isInstalling}
                    onClick={handleToggleAll}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {allSelected ? t("common.deselectAll") : t("common.selectAll")}
                  </button>
                )}

                <button
                  type="button"
                  disabled={selectedIds.length === 0 || isInstalling}
                  onClick={() => void handleInstallSelected()}
                  className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isInstalling
                    ? t("common.installing")
                    : t("dashboard.installSelected", { count: selectedIds.length })}
                </button>
              </div>
            </div>

            {loading && toolRecipes.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                {t("common.loading")}
              </div>
            ) : toolRecipes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {t("dashboard.noRecipes")}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {toolRecipes.map((recipe) => (
                  <EnvCard
                    key={recipe.id}
                    recipe={recipe}
                    selected={selectedIds.includes(recipe.id)}
                    onToggle={toggleSelect}
                    progress={progressMap[recipe.id]}
                    isWindows={isWindows}
                    cppCompiler={cppCompiler}
                    onChangeCppCompiler={setCppCompiler}
                    disabled={isInstalling}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

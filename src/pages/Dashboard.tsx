import { useEffect, useMemo, useState } from "react";
import { BackendOfflineNotice } from "../components/BackendOfflineNotice";
import { DownloadEstimate } from "../components/DownloadEstimate";
import { EnvRow, ROW_GRID, type CppCompilerOption } from "../components/EnvRow";
import { ErrorBanner } from "../components/ErrorBanner";
import { estimateItems } from "../data/downloadSizes";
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

  // Bỏ chọn các mục đã cài xong để thanh ước tính dung lượng không còn hiện chúng.
  useEffect(() => {
    if (isInstalling) return;
    setSelectedIds((prev) => {
      const next = prev.filter((id) => progressMap[id]?.stage !== "completed");
      return next.length === prev.length ? prev : next;
    });
  }, [isInstalling, progressMap]);

  const estimate = useMemo(
    () =>
      estimateItems(
        selectedIds,
        (id) => recipes.find((r) => r.id === id)?.name ?? id
      ),
    [selectedIds, recipes]
  );

  const handleInstallSelected = async () => {
    if (selectedIds.length === 0 || isInstalling) return;
    await startInstall(selectedIds, () => {
      void onRescan();
    });
  };

  const readyCount = toolRecipes.filter((r) => r.installed).length;
  const missing = toolRecipes.filter((r) => !r.installed);
  const sysFacts: [string, string][] = [
    [t("dashboard.os"), systemInfo?.os ?? t("common.unknown")],
    [t("dashboard.distro"), systemInfo?.distro ?? t("common.none")],
    [t("dashboard.arch"), systemInfo?.arch ?? t("common.unknown")],
  ];
  const btn =
    "rounded border border-[var(--d-line)] bg-[var(--d-panel)] px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-[var(--d-sunken)] disabled:opacity-50";

  return (
    <div className="dash space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-semibold leading-tight">{t("dashboard.title")}</h1>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setTerminalOpen(!terminalOpen)} className={btn}>
            {terminalOpen ? t("terminal.hideLog") : t("terminal.showLog")}
          </button>
          <button
            type="button"
            disabled={loading || isInstalling}
            onClick={() => void onRescan()}
            className={btn}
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
          <section className="grid gap-6 rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-5 md:grid-cols-[1fr_auto]">
            <div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[44px] font-medium leading-none">
                  {loading && toolRecipes.length === 0 ? "-" : `${readyCount}/${toolRecipes.length}`}
                </span>
                <span className="text-[15px] text-[var(--d-muted)]">
                  {t("dashboard.readoutLabel")}
                </span>
              </div>
              <div
                className="mt-4 flex h-2 w-full max-w-md gap-1"
                role="img"
                aria-label={`${readyCount}/${toolRecipes.length}`}
              >
                {toolRecipes.map((r) => (
                  <div
                    key={r.id}
                    title={r.name}
                    className="h-full flex-1 rounded-sm"
                    style={{
                      backgroundColor: r.installed ? "var(--d-ready)" : "var(--d-missing)",
                    }}
                  />
                ))}
              </div>
              <p className="mt-3 text-[13px] text-[var(--d-muted)]">
                {toolRecipes.length === 0
                  ? ""
                  : missing.length === 0
                    ? t("dashboard.allReady")
                    : t("dashboard.missingList", {
                        names: missing.map((r) => r.name).join(", "),
                      })}
              </p>
            </div>

            <dl className="grid grid-cols-[auto_auto] content-start gap-x-4 gap-y-1.5 text-[13px] md:border-l md:border-[var(--d-line)] md:pl-6">
              {sysFacts.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-[var(--d-muted)]">{k}</dt>
                  <dd className="font-mono">{loading && !systemInfo ? t("common.loading") : v}</dd>
                </div>
              ))}
            </dl>
          </section>

          {updatableRecipes.length > 0 && (
            <section className="rounded-lg border border-[var(--d-action)]/40 bg-[color-mix(in_srgb,var(--d-action)_8%,transparent)] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[14px] font-semibold">
                    {t("dashboard.updatesBannerTitle", { count: updatableRecipes.length })}
                  </h2>
                  <p className="text-[13px] text-[var(--d-muted)]">
                    {t("dashboard.updatesBannerDesc")}
                  </p>
                </div>
                <button type="button" onClick={onOpenLanguages} className={btn}>
                  {t("dashboard.openLanguages")}
                </button>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {updatableRecipes.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-2 rounded border border-[var(--d-line)] bg-[var(--d-panel)] px-3 py-1.5 text-[13px]"
                  >
                    <span className="font-semibold">{item.name}</span>
                    <span className="font-mono text-xs text-[var(--d-muted)]">
                      {item.installed_version} to {item.latest_version}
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
                        className="rounded bg-[var(--d-action)] px-2 py-0.5 text-xs font-semibold text-[var(--d-action-text)] disabled:opacity-50"
                      >
                        {t("dashboard.updateNow")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold">
                {t("dashboard.environmentsTitle")}{" "}
                <span className="font-normal text-[var(--d-muted)]">
                  ({toolRecipes.length})
                </span>
              </h2>
              {toolRecipes.length > 0 && (
                <button type="button" disabled={isInstalling} onClick={handleToggleAll} className={btn}>
                  {allSelected ? t("common.deselectAll") : t("common.selectAll")}
                </button>
              )}
            </div>

            {loading && toolRecipes.length === 0 ? (
              <div className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-8 text-center text-sm text-[var(--d-muted)]">
                {t("common.loading")}
              </div>
            ) : toolRecipes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--d-line)] p-8 text-center text-sm text-[var(--d-muted)]">
                {t("dashboard.noRecipes")}
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)]">
                <div
                  className={`${ROW_GRID} border-b border-[var(--d-line)] bg-[var(--d-sunken)] px-4 py-2 text-xs text-[var(--d-muted)]`}
                >
                  <span />
                  <span>{t("dashboard.colTool")}</span>
                  <span className="hidden sm:block">{t("dashboard.colVersion")}</span>
                  <span className="hidden sm:block">{t("dashboard.colSize")}</span>
                  <span className="text-right sm:text-left">{t("dashboard.colStatus")}</span>
                </div>
                {toolRecipes.map((recipe) => (
                  <EnvRow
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

          <div className="sticky bottom-0 -mx-1 flex flex-wrap items-end gap-3 bg-slate-50 px-1 pb-1 pt-3 dark:bg-slate-950">
            <div className="min-w-0 flex-1">
              {estimate.length > 0 ? (
                <DownloadEstimate items={estimate} />
              ) : (
                <p className="px-1 pb-2 text-[13px] text-[var(--d-muted)]">
                  {t("dashboard.selectHint")}
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={selectedIds.length === 0 || isInstalling}
              onClick={() => void handleInstallSelected()}
              className="rounded bg-[var(--d-action)] px-5 py-2.5 text-sm font-semibold text-[var(--d-action-text)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isInstalling
                ? t("common.installing")
                : t("dashboard.installSelected", { count: selectedIds.length })}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

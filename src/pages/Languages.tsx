import { useEffect, useMemo, useState } from "react";
import { BackendOfflineNotice } from "../components/BackendOfflineNotice";
import { ErrorBanner } from "../components/ErrorBanner";
import { useInstall } from "../context/InstallContext";
import { useI18n } from "../i18n/I18nContext";
import type { ClassifiedError } from "../services/ipc";
import type { RecipeSummary } from "../types";

interface LanguagesProps {
  recipes: RecipeSummary[];
  loading: boolean;
  error: ClassifiedError | null;
  onRescan: () => Promise<void>;
}

type LanguageGroupKey = "core" | "backend" | "specialized";
type FilterGroup = "all" | LanguageGroupKey;
type StatusFilter = "all" | "installed" | "missing" | "updates";

const GROUP_ASSIGNMENTS: Record<LanguageGroupKey, string[]> = {
  core: ["python", "nodejs", "cpp"],
  backend: ["rust", "go", "java", "dotnet", "php"],
  specialized: [
    "flutter",
    "kotlin",
    "zig",
    "julia",
    "r",
    "lua",
    "scala",
    "elixir",
    "haskell",
    "ruby",
    "swift",
    "perl",
  ],
};

function getGroupForRecipe(id: string): LanguageGroupKey {
  if (GROUP_ASSIGNMENTS.core.includes(id)) return "core";
  if (GROUP_ASSIGNMENTS.backend.includes(id)) return "backend";
  return "specialized";
}

export function Languages({ recipes, loading, error, onRescan }: LanguagesProps) {
  const { t } = useI18n();
  const {
    progressMap,
    isInstalling,
    startInstall,
    runUpgrade,
    runUninstall,
    runInstallVersion,
  } = useInstall();

  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<FilterGroup>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [activeId, setActiveId] = useState<string>("python");
  const [selectedOptional, setSelectedOptional] = useState<Record<string, string[]>>({});
  const [selectedVersion, setSelectedVersion] = useState<Record<string, string>>({});

  const languageRecipes = useMemo(() => {
    return recipes.filter(
      (r) => r.category === "language" || r.category === "compiler"
    );
  }, [recipes]);

  const updateCount = useMemo(
    () => languageRecipes.filter((r) => r.update_available).length,
    [languageRecipes]
  );

  useEffect(() => {
    setSelectedOptional((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const r of languageRecipes) {
        if (!(r.id in next)) {
          next[r.id] = r.optional_packages
            .filter((pkg) => pkg.default_selected)
            .map((pkg) => pkg.id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [languageRecipes]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return languageRecipes.filter((r) => {
      if (activeGroup !== "all" && getGroupForRecipe(r.id) !== activeGroup) {
        return false;
      }
      if (statusFilter === "installed" && !r.installed) return false;
      if (statusFilter === "missing" && r.installed) return false;
      if (statusFilter === "updates" && !r.update_available) return false;

      if (!q) return true;
      if (
        r.name.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
      ) {
        return true;
      }
      return r.optional_packages.some(
        (pkg) =>
          pkg.name.toLowerCase().includes(q) ||
          pkg.id.toLowerCase().includes(q) ||
          pkg.description.toLowerCase().includes(q)
      );
    });
  }, [languageRecipes, activeGroup, statusFilter, search]);

  useEffect(() => {
    if (
      filteredRecipes.length > 0 &&
      !filteredRecipes.some((r) => r.id === activeId)
    ) {
      setActiveId(filteredRecipes[0].id);
    }
  }, [filteredRecipes, activeId]);

  const activeRecipe = useMemo(
    () => filteredRecipes.find((r) => r.id === activeId) ?? null,
    [filteredRecipes, activeId]
  );

  const toggleOptionalPkg = (recipeId: string, pkgId: string) => {
    setSelectedOptional((prev) => {
      const current = prev[recipeId] ?? [];
      const exists = current.includes(pkgId);
      return {
        ...prev,
        [recipeId]: exists
          ? current.filter((id) => id !== pkgId)
          : [...current, pkgId],
      };
    });
  };

  const handleInstallSingle = async (recipeId: string) => {
    if (isInstalling) return;
    const opts: Record<string, string[]> = {};
    if (selectedOptional[recipeId]?.length) {
      opts[recipeId] = selectedOptional[recipeId];
    }
    await startInstall([recipeId], () => void onRescan(), opts);
  };

  const handleUpgrade = async (recipeId: string) => {
    if (isInstalling) return;
    await runUpgrade(recipeId, () => void onRescan());
  };

  const handleUninstall = async (recipeId: string) => {
    if (isInstalling) return;
    await runUninstall(recipeId, () => void onRescan());
  };

  const handleInstallVersion = async (recipeId: string, version: string) => {
    if (isInstalling || !version) return;
    await runInstallVersion(recipeId, version, () => void onRescan());
  };

  return (
    <div className="dash space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold leading-tight  text-[var(--d-text)]">
            {t("languages.title")}
          </h1>
          <p className="mt-0.5 text-sm text-[var(--d-muted)]">
            {t("languages.subtitle")}
          </p>
        </div>

        <button
          type="button"
          disabled={loading || isInstalling}
          onClick={() => void onRescan()}
          className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--d-text)] transition-colors hover:bg-[var(--d-sunken)] disabled:opacity-50"
        >
          {loading ? t("dashboard.scanning") : t("dashboard.rescan")}
        </button>
      </div>

      {error?.kind === "backend_unavailable" ? (
        <BackendOfflineNotice onRetry={onRescan} retrying={loading} />
      ) : error ? (
        <ErrorBanner error={error} onRetry={onRescan} />
      ) : loading && languageRecipes.length === 0 ? (
        <div className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-8 text-center text-sm text-[var(--d-muted)]">
          {t("common.loading")}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--d-line)] pb-3">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex flex-wrap gap-1">
                {(["all", "installed", "missing", "updates"] as StatusFilter[]).map(
                  (status) => {
                    const active = statusFilter === status;
                    const labelKey =
                      status === "all"
                        ? "languages.statusAll"
                        : status === "installed"
                          ? "languages.statusInstalled"
                          : status === "missing"
                            ? "languages.statusMissing"
                            : "languages.statusUpdates";
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setStatusFilter(status)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "bg-[var(--d-action)] text-[var(--d-action-text)]"
                            : "text-[var(--d-muted)] hover:bg-[var(--d-sunken)]"
                        }`}
                      >
                        {t(labelKey)}
                        {status === "updates" && updateCount > 0
                          ? ` (${updateCount})`
                          : ""}
                      </button>
                    );
                  }
                )}
              </div>

              <select
                value={activeGroup}
                onChange={(e) => setActiveGroup(e.target.value as FilterGroup)}
                className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] px-2.5 py-1 text-xs font-medium text-[var(--d-text)] focus:border-[var(--d-action)] focus:outline-none"
              >
                <option value="all">{t("languages.allGroups")}</option>
                <option value="core">{t("languages.groups.core")}</option>
                <option value="backend">{t("languages.groups.backend")}</option>
                <option value="specialized">
                  {t("languages.groups.specialized")}
                </option>
              </select>
            </div>

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("languages.searchPlaceholder")}
              className="w-full rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] px-3 py-1.5 text-xs text-[var(--d-text)] placeholder-slate-400 focus:border-[var(--d-action)] focus:outline-none sm:w-64"
            />
          </div>

          {filteredRecipes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--d-line)] p-8 text-center text-sm text-[var(--d-muted)]">
              {t("languages.noMatch")}
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="max-h-[34rem] divide-y divide-[var(--d-line)] overflow-y-auto rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] lg:col-span-5">
                {filteredRecipes.map((recipe) => {
                  const isCurrent = activeRecipe?.id === recipe.id;
                  const progress = progressMap[recipe.id];
                  const isRunning =
                    progress &&
                    [
                      "pending",
                      "checking",
                      "prerequisites",
                      "installing",
                      "verifying",
                    ].includes(progress.stage);

                  let dotClass = "bg-[var(--d-missing)]";
                  let statusLabel = t("status.missing");
                  if (isRunning) {
                    dotClass = "bg-indigo-500 animate-pulse";
                    statusLabel = t(`status.${progress.stage}`);
                  } else if (recipe.update_available && recipe.latest_version) {
                    dotClass = "bg-indigo-500";
                    statusLabel = t("status.updateAvailable", {
                      version: recipe.latest_version,
                    });
                  } else if (recipe.installed) {
                    dotClass = "bg-[var(--d-ready)]";
                    statusLabel = t("status.ready");
                  }

                  return (
                    <button
                      key={recipe.id}
                      type="button"
                      onClick={() => setActiveId(recipe.id)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        isCurrent
                          ? "bg-[color-mix(in_srgb,var(--d-action)_10%,transparent)]"
                          : "hover:bg-[var(--d-sunken)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[var(--d-text)]">
                          {recipe.name}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[var(--d-muted)]">
                          {recipe.installed_version ?? t(`languages.groups.${getGroupForRecipe(recipe.id)}`)}
                        </div>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[var(--d-muted)]">
                        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                        <span>{statusLabel}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-5 lg:col-span-7">
                {!activeRecipe ? (
                  <div className="py-12 text-center text-sm text-[var(--d-muted)]">
                    {t("languages.selectLanguagePrompt")}
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--d-line)] pb-4">
                      <div className="space-y-1">
                        <h2 className="text-lg font-semibold text-[var(--d-text)]">
                          {activeRecipe.name}
                        </h2>
                        <p className="text-xs leading-relaxed text-[var(--d-muted)]">
                          {activeRecipe.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {activeRecipe.update_available &&
                          activeRecipe.latest_version &&
                          activeRecipe.has_upgrade_command && (
                            <button
                              type="button"
                              disabled={isInstalling}
                              onClick={() => void handleUpgrade(activeRecipe.id)}
                              className="rounded-lg bg-[var(--d-action)] px-3.5 py-2 text-xs font-semibold text-[var(--d-action-text)] transition-colors hover:opacity-90 disabled:opacity-50"
                            >
                              {t("languages.upgradeButton", {
                                version: activeRecipe.latest_version,
                              })}
                            </button>
                          )}

                        <button
                          type="button"
                          disabled={
                            isInstalling ||
                            (activeRecipe.installed &&
                              (selectedOptional[activeRecipe.id]?.length ?? 0) === 0)
                          }
                          onClick={() => void handleInstallSingle(activeRecipe.id)}
                          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                            activeRecipe.installed
                              ? "border border-[var(--d-line)] bg-[var(--d-panel)] text-[var(--d-text)] hover:bg-[var(--d-sunken)]"
                              : "bg-[var(--d-action)] text-[var(--d-action-text)] hover:opacity-90"
                          }`}
                        >
                          {activeRecipe.installed
                            ? t("languages.installPackagesOnly")
                            : t("languages.installLanguage")}
                        </button>

                        {activeRecipe.installed &&
                          activeRecipe.has_uninstall_command && (
                            <button
                              type="button"
                              disabled={isInstalling}
                              onClick={() => void handleUninstall(activeRecipe.id)}
                              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500/20 disabled:opacity-40 dark:text-rose-300"
                            >
                              {t("languages.uninstallButton")}
                            </button>
                          )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[var(--d-muted)]">
                          {t("dashboard.versionLabel")}
                        </span>
                        <span className="font-mono font-semibold text-[var(--d-text)]">
                          {activeRecipe.installed_version ?? t("status.missing")}
                        </span>
                      </div>

                      {activeRecipe.latest_version && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[var(--d-muted)]">
                            {t("languages.latestVersionLabel")}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              activeRecipe.update_available
                                ? "text-[var(--d-action)]"
                                : "text-[var(--d-text)]"
                            }`}
                          >
                            {activeRecipe.latest_version}
                          </span>
                        </div>
                      )}
                    </div>

                    {activeRecipe.available_versions.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--d-line)] bg-[var(--d-sunken)] px-3.5 py-2.5">
                        <span className="text-xs font-medium text-[var(--d-text)]">
                          {t("languages.multiVersionLabel")}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            value={
                              selectedVersion[activeRecipe.id] ??
                              activeRecipe.available_versions[0]
                            }
                            onChange={(e) =>
                              setSelectedVersion((prev) => ({
                                ...prev,
                                [activeRecipe.id]: e.target.value,
                              }))
                            }
                            className="rounded-md border border-[var(--d-line)] bg-[var(--d-panel)] px-2.5 py-1 font-mono text-xs text-[var(--d-text)] focus:border-[var(--d-action)] focus:outline-none"
                          >
                            {activeRecipe.available_versions.map((ver) => (
                              <option key={ver} value={ver}>
                                {ver}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={isInstalling}
                            onClick={() =>
                              void handleInstallVersion(
                                activeRecipe.id,
                                selectedVersion[activeRecipe.id] ??
                                  activeRecipe.available_versions[0]
                              )
                            }
                            className="rounded-md bg-[var(--d-action)] px-3 py-1 text-xs font-semibold text-[var(--d-action-text)] transition-colors hover:opacity-90 disabled:opacity-40"
                          >
                            {t("languages.installVersionButton", {
                              version:
                                selectedVersion[activeRecipe.id] ??
                                activeRecipe.available_versions[0],
                            })}
                          </button>
                        </div>
                      </div>
                    )}

                    {activeRecipe.optional_packages.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold  text-[var(--d-muted)]">
                            {t("languages.suggestedPackages")}
                          </h3>
                          <span className="text-xs text-[var(--d-muted)]">
                            {t("languages.selectedPackagesCount", {
                              count:
                                selectedOptional[activeRecipe.id]?.length ?? 0,
                            })}
                          </span>
                        </div>

                        <div className="divide-y divide-[var(--d-line)] rounded-lg border border-[var(--d-line)]">
                          {activeRecipe.optional_packages.map((pkg) => {
                            const checked = (
                              selectedOptional[activeRecipe.id] ?? []
                            ).includes(pkg.id);
                            return (
                              <label
                                key={pkg.id}
                                className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5 transition-colors hover:bg-[var(--d-sunken)]"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={isInstalling}
                                  onChange={() =>
                                    toggleOptionalPkg(activeRecipe.id, pkg.id)
                                  }
                                  className="mt-0.5 h-4 w-4 rounded border-[var(--d-line)] text-[var(--d-action)] focus:ring-[var(--d-action)]"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold text-[var(--d-text)]">
                                    {pkg.name}
                                  </div>
                                  <div className="text-xs text-[var(--d-muted)]">
                                    {pkg.description}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

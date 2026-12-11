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
  const { progressMap, isInstalling, startInstall, runUpgrade } = useInstall();

  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<FilterGroup>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [activeId, setActiveId] = useState<string>("python");
  const [selectedOptional, setSelectedOptional] = useState<Record<string, string[]>>({});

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t("languages.title")}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {t("languages.subtitle")}
          </p>
        </div>

        <button
          type="button"
          disabled={loading || isInstalling}
          onClick={() => void onRescan()}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {loading ? t("dashboard.scanning") : t("dashboard.rescan")}
        </button>
      </div>

      {error?.kind === "backend_unavailable" ? (
        <BackendOfflineNotice onRetry={onRescan} retrying={loading} />
      ) : error ? (
        <ErrorBanner error={error} onRetry={onRescan} />
      ) : loading && languageRecipes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          {t("common.loading")}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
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
                            ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                            : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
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
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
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
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-indigo-500 focus:outline-none sm:w-64 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500"
            />
          </div>

          {filteredRecipes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
              {t("languages.noMatch")}
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-12">
              <div className="max-h-[34rem] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white lg:col-span-5 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/60">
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

                  let dotClass = "bg-amber-500";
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
                    dotClass = "bg-emerald-500";
                    statusLabel = t("status.ready");
                  }

                  return (
                    <button
                      key={recipe.id}
                      type="button"
                      onClick={() => setActiveId(recipe.id)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        isCurrent
                          ? "bg-indigo-50/70 dark:bg-indigo-950/30"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {recipe.name}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {recipe.installed_version ?? t(`languages.groups.${getGroupForRecipe(recipe.id)}`)}
                        </div>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
                        <span>{statusLabel}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/60">
                {!activeRecipe ? (
                  <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    {t("languages.selectLanguagePrompt")}
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                      <div className="space-y-1">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                          {activeRecipe.name}
                        </h2>
                        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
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
                              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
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
                              ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                              : "bg-indigo-600 text-white hover:bg-indigo-500"
                          }`}
                        >
                          {activeRecipe.installed
                            ? t("languages.installPackagesOnly")
                            : t("languages.installLanguage")}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 dark:text-slate-400">
                          {t("dashboard.versionLabel")}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {activeRecipe.installed_version ?? t("status.missing")}
                        </span>
                      </div>

                      {activeRecipe.latest_version && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-500 dark:text-slate-400">
                            {t("languages.latestVersionLabel")}
                          </span>
                          <span
                            className={`font-mono font-semibold ${
                              activeRecipe.update_available
                                ? "text-indigo-600 dark:text-indigo-400"
                                : "text-slate-900 dark:text-slate-100"
                            }`}
                          >
                            {activeRecipe.latest_version}
                          </span>
                        </div>
                      )}
                    </div>

                    {activeRecipe.optional_packages.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t("languages.suggestedPackages")}
                          </h3>
                          <span className="text-xs text-slate-400 dark:text-slate-500">
                            {t("languages.selectedPackagesCount", {
                              count:
                                selectedOptional[activeRecipe.id]?.length ?? 0,
                            })}
                          </span>
                        </div>

                        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                          {activeRecipe.optional_packages.map((pkg) => {
                            const checked = (
                              selectedOptional[activeRecipe.id] ?? []
                            ).includes(pkg.id);
                            return (
                              <label
                                key={pkg.id}
                                className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={isInstalling}
                                  onChange={() =>
                                    toggleOptionalPkg(activeRecipe.id, pkg.id)
                                  }
                                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                    {pkg.name}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400">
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

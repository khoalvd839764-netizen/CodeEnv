import { useMemo, useState } from "react";
import { BackendOfflineNotice } from "../components/BackendOfflineNotice";
import { ErrorBanner } from "../components/ErrorBanner";
import { DownloadEstimate } from "../components/DownloadEstimate";
import { estimateItems } from "../data/downloadSizes";
import { useInstall } from "../context/InstallContext";
import { useI18n } from "../i18n/I18nContext";
import type { ClassifiedError } from "../services/ipc";
import type { RecipeSummary } from "../types";

interface ProfileDefinition {
  id:
    | "python-ai"
    | "mobile-app"
    | "web-docker"
    | "backend-systems"
    | "enterprise-backend"
    | "data-analytics"
    | "cpp-starter";
  recipes: string[];
  defaultOptionalPackages: Record<string, string[]>;
  vscodeExtensions: string[];
}

const PROFILES: ProfileDefinition[] = [
  {
    id: "python-ai",
    recipes: ["git", "python", "docker", "vscode"],
    defaultOptionalPackages: {
      python: ["pip", "ipython", "jupyterlab", "numpy", "pandas", "fastapi", "ruff"],
    },
    vscodeExtensions: [
      "ms-python.python",
      "ms-toolsai.jupyter",
      "charliermarsh.ruff",
      "eamodio.gitlens",
    ],
  },
  {
    id: "mobile-app",
    recipes: ["git", "flutter", "kotlin", "java", "vscode"],
    defaultOptionalPackages: {
      flutter: ["flutter-doctor", "android-cmdline-tools"],
      kotlin: ["gradle", "ktlint"],
      java: ["gradle"],
    },
    vscodeExtensions: [
      "Dart-Code.flutter",
      "Dart-Code.dart-code",
      "fwcd.kotlin",
      "eamodio.gitlens",
    ],
  },
  {
    id: "web-docker",
    recipes: ["git", "nodejs", "docker", "vscode"],
    defaultOptionalPackages: {
      nodejs: ["pnpm", "typescript", "tsx", "eslint", "prettier", "vite"],
    },
    vscodeExtensions: [
      "ms-azuretools.vscode-docker",
      "dbaeumer.vscode-eslint",
      "esbenp.prettier-vscode",
      "eamodio.gitlens",
    ],
  },
  {
    id: "backend-systems",
    recipes: ["git", "go", "rust", "docker", "vscode"],
    defaultOptionalPackages: {
      go: ["gopls", "delve", "golangci-lint"],
      rust: ["clippy", "rustfmt"],
    },
    vscodeExtensions: [
      "golang.go",
      "rust-lang.rust-analyzer",
      "ms-azuretools.vscode-docker",
      "eamodio.gitlens",
    ],
  },
  {
    id: "enterprise-backend",
    recipes: ["git", "java", "dotnet", "docker", "vscode"],
    defaultOptionalPackages: {
      java: ["maven", "gradle"],
      dotnet: ["ef", "dotnet-format"],
    },
    vscodeExtensions: [
      "vscjava.vscode-java-pack",
      "ms-dotnettools.csdevkit",
      "ms-azuretools.vscode-docker",
    ],
  },
  {
    id: "data-analytics",
    recipes: ["git", "python", "r", "julia", "vscode"],
    defaultOptionalPackages: {
      python: ["jupyterlab", "numpy", "pandas"],
      r: ["tidyverse", "ggplot2", "rmarkdown"],
      julia: ["ijulia", "plots", "dataframes"],
    },
    vscodeExtensions: [
      "ms-python.python",
      "REditorSupport.r",
      "julialang.language-julia",
      "ms-toolsai.jupyter",
    ],
  },
  {
    id: "cpp-starter",
    recipes: ["git", "cpp", "vscode"],
    defaultOptionalPackages: {
      cpp: ["cmake", "gdb", "make"],
    },
    vscodeExtensions: [
      "ms-vscode.cpptools",
      "ms-vscode.cmake-tools",
      "eamodio.gitlens",
    ],
  },
];

interface ProfilesProps {
  recipes: RecipeSummary[];
  loading: boolean;
  error: ClassifiedError | null;
  onInstallComplete: () => Promise<void>;
}

export function Profiles({ recipes, loading, error, onInstallComplete }: ProfilesProps) {
  const { t } = useI18n();
  const { isInstalling, startInstall } = useInstall();

  const recipeMap = useMemo(() => {
    const map: Record<string, RecipeSummary> = {};
    for (const r of recipes) {
      map[r.id] = r;
    }
    return map;
  }, [recipes]);

  const [selectedRecipesByProfile, setSelectedRecipesByProfile] = useState<
    Record<string, string[]>
  >(() => {
    const initial: Record<string, string[]> = {};
    for (const p of PROFILES) {
      initial[p.id] = [...p.recipes];
    }
    return initial;
  });

  const [selectedOptionalByProfile, setSelectedOptionalByProfile] = useState<
    Record<string, Record<string, string[]>>
  >(() => {
    const initial: Record<string, Record<string, string[]>> = {};
    for (const p of PROFILES) {
      initial[p.id] = { ...p.defaultOptionalPackages };
    }
    return initial;
  });

  const toggleRecipeInProfile = (profileId: string, recipeId: string) => {
    setSelectedRecipesByProfile((prev) => {
      const current = prev[profileId] ?? [];
      const exists = current.includes(recipeId);
      return {
        ...prev,
        [profileId]: exists
          ? current.filter((id) => id !== recipeId)
          : [...current, recipeId],
      };
    });
  };

  const toggleOptionalInProfile = (
    profileId: string,
    recipeId: string,
    pkgId: string
  ) => {
    setSelectedOptionalByProfile((prev) => {
      const profileOpts = prev[profileId] ?? {};
      const current = profileOpts[recipeId] ?? [];
      const exists = current.includes(pkgId);
      return {
        ...prev,
        [profileId]: {
          ...profileOpts,
          [recipeId]: exists
            ? current.filter((id) => id !== pkgId)
            : [...current, pkgId],
        },
      };
    });
  };

  const handleInstallProfile = async (profile: ProfileDefinition) => {
    if (isInstalling) return;
    const ids = selectedRecipesByProfile[profile.id] ?? [];
    if (ids.length === 0) return;

    const rawOpts = selectedOptionalByProfile[profile.id] ?? {};
    const filteredOpts: Record<string, string[]> = {};
    for (const id of ids) {
      if (rawOpts[id]?.length) {
        filteredOpts[id] = rawOpts[id];
      }
    }

    await startInstall(
      ids,
      () => {
        void onInstallComplete();
      },
      filteredOpts
    );
  };

  return (
    <div className="dash space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold leading-tight  text-[var(--d-text)]">
          {t("profiles.title")}
        </h1>
        <p className="mt-0.5 text-sm text-[var(--d-muted)]">
          {t("profiles.subtitle")}
        </p>
      </div>

      {error?.kind === "backend_unavailable" ? (
        <BackendOfflineNotice onRetry={onInstallComplete} retrying={loading} />
      ) : error ? (
        <ErrorBanner error={error} onRetry={onInstallComplete} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
        {PROFILES.map((profile) => {
          const selectedIds = selectedRecipesByProfile[profile.id] ?? [];
          const coreRecipes = profile.recipes.filter((id) => id !== "vscode");
          const withVscode = selectedIds.includes("vscode");
          const profileOpts = selectedOptionalByProfile[profile.id] ?? {};

          return (
            <div
              key={profile.id}
              className="flex flex-col justify-between rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-5"
            >
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-[var(--d-text)]">
                    {t(`profiles.items.${profile.id}.name`)}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--d-muted)]">
                    {t(`profiles.items.${profile.id}.description`)}
                  </p>
                </div>

                <div>
                  <div className="text-[11px] font-semibold  text-[var(--d-muted)]">
                    {t("profiles.includesTools", {
                      selected: selectedIds.length,
                      total: profile.recipes.length,
                    })}
                  </div>

                  <div className="mt-2 divide-y divide-[var(--d-line)] rounded-lg border border-[var(--d-line)]">
                    {coreRecipes.map((toolId) => {
                      const summary = recipeMap[toolId];
                      const isChecked = selectedIds.includes(toolId);
                      const availableOpts = summary?.optional_packages ?? [];
                      const checkedOpts = profileOpts[toolId] ?? [];

                      return (
                        <div key={toolId} className="px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[var(--d-text)]">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                disabled={isInstalling}
                                onChange={() =>
                                  toggleRecipeInProfile(profile.id, toolId)
                                }
                                className="h-3.5 w-3.5 rounded border-[var(--d-line)] text-[var(--d-action)] focus:ring-[var(--d-action)]"
                              />
                              <span>{summary?.name ?? toolId}</span>
                            </label>

                            {summary && (
                              <span
                                className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                                  summary.installed
                                    ? "text-[var(--d-ready)]"
                                    : "text-[var(--d-missing)]"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    summary.installed
                                      ? "bg-[var(--d-ready)]"
                                      : "bg-[var(--d-missing)]"
                                  }`}
                                />
                                {summary.installed
                                  ? t("status.ready")
                                  : t("status.missing")}
                              </span>
                            )}
                          </div>

                          {isChecked && availableOpts.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-6">
                              <span className="text-[11px] text-[var(--d-muted)]">
                                {t("profiles.optionalPackages")}:
                              </span>
                              {availableOpts.map((pkg) => {
                                const pkgChecked = checkedOpts.includes(pkg.id);
                                return (
                                  <label
                                    key={pkg.id}
                                    title={pkg.description}
                                    className={`inline-flex cursor-pointer items-center gap-1 text-[11px] ${
                                      pkgChecked
                                        ? "font-medium text-[var(--d-action)]"
                                        : "text-[var(--d-muted)]"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={pkgChecked}
                                      disabled={isInstalling}
                                      onChange={() =>
                                        toggleOptionalInProfile(
                                          profile.id,
                                          toolId,
                                          pkg.id
                                        )
                                      }
                                      className="h-3 w-3 rounded border-[var(--d-line)] text-[var(--d-action)] focus:ring-[var(--d-action)]"
                                    />
                                    <span>{pkg.name}</span>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <div className="px-3 py-2">
                      <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[var(--d-text)]">
                        <input
                          type="checkbox"
                          checked={withVscode}
                          disabled={isInstalling}
                          onChange={() =>
                            toggleRecipeInProfile(profile.id, "vscode")
                          }
                          className="h-3.5 w-3.5 rounded border-[var(--d-line)] text-[var(--d-action)] focus:ring-[var(--d-action)]"
                        />
                        <span>{t("profiles.includeVscode")}</span>
                      </label>

                      {withVscode && (
                        <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 pl-6">
                          {profile.vscodeExtensions.map((ext) => (
                            <span
                              key={ext}
                              className="font-mono text-[11px] text-[var(--d-muted)]"
                            >
                              {ext}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <DownloadEstimate
                  items={estimateItems(
                    selectedIds,
                    (id) => recipeMap[id]?.name ?? id,
                    (id) => profileOpts[id]?.length ?? 0
                  )}
                />
              </div>

              <button
                type="button"
                disabled={isInstalling || selectedIds.length === 0}
                onClick={() => void handleInstallProfile(profile)}
                className="mt-3 w-full rounded-lg bg-[var(--d-action)] px-4 py-2 text-xs font-semibold text-[var(--d-action-text)] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isInstalling
                  ? t("common.installing")
                  : t("profiles.installProfile", { count: selectedIds.length })}
              </button>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}

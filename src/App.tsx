import { useCallback, useEffect, useState } from "react";
import { Sidebar, type NavTab } from "./components/Sidebar";
import { TerminalLog } from "./components/TerminalLog";
import { InstallProvider } from "./context/InstallContext";
import { ThemeProvider } from "./context/ThemeContext";
import { I18nProvider, useI18n } from "./i18n/I18nContext";
import { Dashboard } from "./pages/Dashboard";
import { Doctor } from "./pages/Doctor";
import { Languages } from "./pages/Languages";
import { Profiles } from "./pages/Profiles";
import { ProjectEnv } from "./pages/ProjectEnv";
import { Settings } from "./pages/Settings";
import {
  checkNetwork,
  checkRecipeUpdates,
  classifyIpcError,
  isUsingMock,
  listRecipes,
  scanSystem,
  type ClassifiedError,
} from "./services/ipc";
import type { NetworkStatus, RecipeSummary, SystemInfo } from "./types";

function AppShell() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [systemInfo, setSystemInfo] = useState<SystemInfo | null>(null);
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ClassifiedError | null>(null);
  const [issueCount, setIssueCount] = useState(0);
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus | null>(null);
  const mockActive = isUsingMock();

  const refreshNetwork = useCallback(async () => {
    try {
      const status = await checkNetwork();
      setNetworkStatus(status);
    } catch {
      setNetworkStatus(null);
    }
  }, []);

  const loadSystemAndRecipes = useCallback(async () => {
    setLoading(true);
    setError(null);
    void refreshNetwork();
    try {
      const [sys, recs] = await Promise.all([scanSystem(), listRecipes()]);
      setSystemInfo(sys);
      setRecipes(recs);

      // Non-blocking background check for newer language/tool releases
      const installedVersions: Record<string, string> = {};
      for (const r of recs) {
        if (r.installed && r.installed_version) {
          installedVersions[r.id] = r.installed_version;
        }
      }
      if (Object.keys(installedVersions).length > 0) {
        void checkRecipeUpdates(installedVersions)
          .then((updates) => {
            if (updates.length === 0) return;
            const updateMap = new Map(updates.map((u) => [u.id, u]));
            setRecipes((prev) =>
              prev.map((r) => {
                const info = updateMap.get(r.id);
                if (!info) return r;
                return {
                  ...r,
                  latest_version: info.latest_version,
                  update_available: info.update_available,
                };
              })
            );
          })
          .catch(() => {
            // Network/offline update check failures are silently ignored
          });
      }
    } catch (err) {
      setError(classifyIpcError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSystemAndRecipes();
  }, [loadSystemAndRecipes]);

  useEffect(() => {
    const handleNetworkChange = () => {
      void refreshNetwork();
    };
    window.addEventListener("online", handleNetworkChange);
    window.addEventListener("offline", handleNetworkChange);
    return () => {
      window.removeEventListener("online", handleNetworkChange);
      window.removeEventListener("offline", handleNetworkChange);
    };
  }, [refreshNetwork]);

  const updateCount = recipes.filter((r) => r.update_available).length;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        issueCount={issueCount}
        updateCount={updateCount}
        networkStatus={networkStatus}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {mockActive && (
          <div className="dash border-b border-[var(--d-line)] bg-[color-mix(in_srgb,var(--d-action)_10%,transparent)] px-5 py-2 text-xs font-medium">
            {t("mockBanner.text")}
          </div>
        )}
        {networkStatus && !networkStatus.online && (
          <div className="dash border-b border-[var(--d-missing)] bg-[color-mix(in_srgb,var(--d-missing)_10%,transparent)] px-5 py-2 text-xs font-medium">
            {t("network.offlineBanner")}
          </div>
        )}
        <main className="flex-1 overflow-y-auto p-5 md:p-8">
          <div className="mx-auto max-w-5xl">
            {activeTab === "dashboard" && (
              <Dashboard
                systemInfo={systemInfo}
                recipes={recipes}
                loading={loading}
                error={error}
                onRescan={loadSystemAndRecipes}
                onOpenLanguages={() => setActiveTab("languages")}
              />
            )}

            {activeTab === "languages" && (
              <Languages
                recipes={recipes}
                loading={loading}
                error={error}
                onRescan={loadSystemAndRecipes}
              />
            )}

            {activeTab === "projectEnv" && <ProjectEnv />}

            {activeTab === "profiles" && (
              <Profiles
                recipes={recipes}
                loading={loading}
                error={error}
                onInstallComplete={loadSystemAndRecipes}
              />
            )}

            {activeTab === "doctor" && <Doctor onIssuesChange={setIssueCount} />}

            {activeTab === "settings" && <Settings />}
          </div>
        </main>

        <TerminalLog onRetryComplete={() => void loadSystemAndRecipes()} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <InstallProvider>
          <AppShell />
        </InstallProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

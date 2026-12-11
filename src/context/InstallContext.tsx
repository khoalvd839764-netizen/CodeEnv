import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  installEnvs,
  onInstallLog,
  onInstallProgress,
  upgradeRecipe,
} from "../services/ipc";
import type { InstallProgress, LogEvent } from "../types";

interface InstallContextValue {
  logs: LogEvent[];
  progressMap: Record<string, InstallProgress>;
  isInstalling: boolean;
  terminalOpen: boolean;
  setTerminalOpen: (open: boolean) => void;
  failedIds: string[];
  startInstall: (
    ids: string[],
    onComplete?: () => void,
    optionalPackages?: Record<string, string[]>
  ) => Promise<void>;
  runUpgrade: (id: string, onComplete?: () => void) => Promise<void>;
  retryFailed: (onComplete?: () => void) => Promise<void>;
  clearLogs: () => void;
}

const InstallContext = createContext<InstallContextValue | null>(null);

export function InstallProvider({ children }: { children: ReactNode }) {
  const [logs, setLogs] = useState<LogEvent[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, InstallProgress>>({});
  const [isInstalling, setIsInstalling] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let unlistenLog: (() => void) | undefined;
    let unlistenProgress: (() => void) | undefined;

    async function subscribe() {
      try {
        const [uLog, uProgress] = await Promise.all([
          onInstallLog((payload) => {
            if (!active) return;
            setLogs((prev) => [...prev, payload]);
          }),
          onInstallProgress((payload) => {
            if (!active) return;
            setProgressMap((prev) => ({
              ...prev,
              [payload.recipe_id]: payload,
            }));
          }),
        ]);
        if (!active) {
          uLog();
          uProgress();
          return;
        }
        unlistenLog = uLog;
        unlistenProgress = uProgress;
      } catch {
        // Non-Tauri environment or listener unavailable; handled gracefully when invoking.
      }
    }

    subscribe();
    return () => {
      active = false;
      unlistenLog?.();
      unlistenProgress?.();
    };
  }, []);

  const failedIds = useMemo(() => {
    return Object.values(progressMap)
      .filter((item) => item.stage === "failed")
      .map((item) => item.recipe_id);
  }, [progressMap]);

  const startInstall = useCallback(
    async (
      ids: string[],
      onComplete?: () => void,
      optionalPackages?: Record<string, string[]>
    ) => {
      if (ids.length === 0) return;

    setTerminalOpen(true);
    setIsInstalling(true);
    setProgressMap((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        next[id] = {
          recipe_id: id,
          stage: "pending",
          percent: 0,
          message: "",
        };
      }
      return next;
    });

    try {
      await installEnvs(ids, optionalPackages);
      onComplete?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setLogs((prev) => [
        ...prev,
        {
          recipe_id: null,
          level: "error",
          message,
          timestamp: new Date().toISOString(),
        },
      ]);
      setProgressMap((prev) => {
        const next = { ...prev };
        for (const id of ids) {
          if (next[id]?.stage === "pending" || next[id]?.stage === "installing") {
            next[id] = {
              recipe_id: id,
              stage: "failed",
              percent: 0,
              message,
            };
          }
        }
        return next;
      });
    } finally {
      setIsInstalling(false);
    }
  }, []);

  const runUpgrade = useCallback(async (id: string, onComplete?: () => void) => {
    setTerminalOpen(true);
    setIsInstalling(true);
    setProgressMap((prev) => ({
      ...prev,
      [id]: {
        recipe_id: id,
        stage: "installing",
        percent: 10,
        message: "",
      },
    }));

    try {
      await upgradeRecipe(id);
      onComplete?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setLogs((prev) => [
        ...prev,
        {
          recipe_id: id,
          level: "error",
          message,
          timestamp: new Date().toISOString(),
        },
      ]);
      setProgressMap((prev) => ({
        ...prev,
        [id]: {
          recipe_id: id,
          stage: "failed",
          percent: 0,
          message,
        },
      }));
    } finally {
      setIsInstalling(false);
    }
  }, []);

  const retryFailed = useCallback(
    async (onComplete?: () => void) => {
      if (failedIds.length === 0 || isInstalling) return;
      await startInstall(failedIds, onComplete);
    },
    [failedIds, isInstalling, startInstall]
  );

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return (
    <InstallContext.Provider
      value={{
        logs,
        progressMap,
        isInstalling,
        terminalOpen,
        setTerminalOpen,
        failedIds,
        startInstall,
        runUpgrade,
        retryFailed,
        clearLogs,
      }}
    >
      {children}
    </InstallContext.Provider>
  );
}

export function useInstall(): InstallContextValue {
  const ctx = useContext(InstallContext);
  if (!ctx) {
    throw new Error("useInstall must be used within an InstallProvider");
  }
  return ctx;
}

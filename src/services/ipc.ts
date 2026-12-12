import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { check, type Update } from "@tauri-apps/plugin-updater";
import type {
  DiagnosticIssue,
  FixResult,
  InstallProgress,
  IntegrityInfo,
  LogEvent,
  NetworkStatus,
  RecipeSummary,
  RecipeUpdateInfo,
  SystemInfo,
} from "../types";

interface TauriWindow extends Window {
  __TAURI_INTERNALS__?: unknown;
}

export class BackendUnavailableError extends Error {
  constructor(message = "Tauri backend is unavailable in browser mode.") {
    super(message);
    this.name = "BackendUnavailableError";
  }
}

export class RustCommandError extends Error {
  readonly rawMessage: string;

  constructor(rawMessage: string) {
    super(rawMessage);
    this.name = "RustCommandError";
    this.rawMessage = rawMessage;
  }
}

export type ErrorKind = "backend_unavailable" | "rust_error" | "unknown";

export interface ClassifiedError {
  kind: ErrorKind;
  message: string;
}

export function isTauri(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return Boolean((window as TauriWindow).__TAURI_INTERNALS__);
}

export function isUsingMock(): boolean {
  return (
    !isTauri() &&
    import.meta.env.DEV &&
    import.meta.env.VITE_USE_MOCK !== "false"
  );
}

export function classifyIpcError(err: unknown): ClassifiedError {
  if (err instanceof BackendUnavailableError) {
    return { kind: "backend_unavailable", message: err.message };
  }
  if (err instanceof RustCommandError) {
    return { kind: "rust_error", message: err.rawMessage };
  }
  if (err instanceof Error) {
    return { kind: "unknown", message: err.message };
  }
  if (typeof err === "string") {
    return { kind: "unknown", message: err };
  }
  return { kind: "unknown", message: String(err) };
}

type MockModule = typeof import("./mock");

async function loadMock(): Promise<MockModule> {
  return import("./mock");
}

async function withIpc<T>(
  tauriFn: () => Promise<T>,
  mockFn: (mock: MockModule) => Promise<T>
): Promise<T> {
  if (isTauri()) {
    try {
      return await tauriFn();
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      throw new RustCommandError(raw);
    }
  }

  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== "false") {
    const mock = await loadMock();
    return mockFn(mock);
  }

  throw new BackendUnavailableError();
}

export async function scanSystem(): Promise<SystemInfo> {
  return withIpc(
    () => invoke<SystemInfo>("scan_system"),
    (mock) => mock.mockScanSystem()
  );
}

export async function listRecipes(): Promise<RecipeSummary[]> {
  return withIpc(
    () => invoke<RecipeSummary[]>("list_recipes"),
    (mock) => mock.mockListRecipes()
  );
}

export async function installEnvs(
  ids: string[],
  optionalPackages?: Record<string, string[]>
): Promise<void> {
  return withIpc(
    () =>
      invoke<void>("install_envs", {
        ids,
        optionalPackages: optionalPackages ?? null,
      }),
    (mock) => mock.mockInstallEnvs(ids, optionalPackages)
  );
}

export async function runDoctor(): Promise<DiagnosticIssue[]> {
  return withIpc(
    () => invoke<DiagnosticIssue[]>("run_doctor"),
    (mock) => mock.mockRunDoctor()
  );
}

export async function fixIssue(issueId: string): Promise<FixResult> {
  return withIpc(
    () => invoke<FixResult>("fix_issue", { issueId }),
    (mock) => mock.mockFixIssue(issueId)
  );
}

export async function checkRecipeUpdates(
  installedVersions: Record<string, string>
): Promise<RecipeUpdateInfo[]> {
  return withIpc(
    () => invoke<RecipeUpdateInfo[]>("check_recipe_updates", { installedVersions }),
    (mock) => mock.mockCheckRecipeUpdates(installedVersions)
  );
}

export async function upgradeRecipe(id: string): Promise<void> {
  return withIpc(
    () => invoke<void>("upgrade_recipe", { id }),
    (mock) => mock.mockUpgradeRecipe(id)
  );
}

export async function checkNetwork(): Promise<NetworkStatus> {
  return withIpc(
    () => invoke<NetworkStatus>("check_network"),
    (mock) => mock.mockCheckNetwork()
  );
}

export async function getIntegrityInfo(): Promise<IntegrityInfo> {
  return withIpc(
    () => invoke<IntegrityInfo>("get_integrity_info"),
    (mock) => mock.mockGetIntegrityInfo()
  );
}

export async function uninstallRecipe(id: string): Promise<void> {
  return withIpc(
    () => invoke<void>("uninstall_recipe", { id }),
    (mock) => mock.mockUninstallRecipe(id)
  );
}

export async function installRecipeVersion(
  id: string,
  version: string
): Promise<void> {
  return withIpc(
    () => invoke<void>("install_recipe_version", { id, version }),
    (mock) => mock.mockInstallRecipeVersion(id, version)
  );
}

export async function setupProjectEnv(params: {
  projectDir: string;
  purpose: string;
  language: string;
  version: string;
  packages: string[];
}): Promise<void> {
  return withIpc(
    () =>
      invoke<void>("setup_project_env", {
        projectDir: params.projectDir,
        purpose: params.purpose,
        language: params.language,
        version: params.version,
        packages: params.packages,
      }),
    (mock) => mock.mockSetupProjectEnv(params)
  );
}

export async function checkForUpdates(): Promise<Update | null> {
  return withIpc(
    () => check(),
    async () => {
      throw new BackendUnavailableError(
        "Updater is only available inside the Tauri desktop app."
      );
    }
  );
}

export async function onInstallProgress(
  handler: (payload: InstallProgress) => void
): Promise<UnlistenFn> {
  return withIpc(
    () =>
      listen<InstallProgress>("install://progress", (event) => {
        handler(event.payload);
      }),
    async (mock) => mock.mockOnInstallProgress(handler)
  );
}

export async function onInstallLog(
  handler: (payload: LogEvent) => void
): Promise<UnlistenFn> {
  return withIpc(
    () =>
      listen<LogEvent>("install://log", (event) => {
        handler(event.payload);
      }),
    async (mock) => mock.mockOnInstallLog(handler)
  );
}

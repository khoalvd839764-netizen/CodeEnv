export interface InstalledTool {
  id: string;
  name: string;
  version: string | null;
  path: string | null;
}

export interface SystemInfo {
  os: string;
  distro: string | null;
  arch: string;
  installed_tools: InstalledTool[];
}

export interface RecipeDetect {
  commands: string[];
}

export interface WindowsInstall {
  method: string;
  package: string | null;
  url: string | null;
  sha256: string | null;
  requires_admin: boolean;
}

export interface LinuxInstall {
  apt: string | null;
  dnf: string | null;
  pacman: string | null;
  script: string | null;
  requires_admin: boolean | null;
}

export interface RecipeInstall {
  windows: WindowsInstall | null;
  linux: LinuxInstall | null;
}

export interface RecipePostInstall {
  add_to_path: string[];
  verify_command: string;
}

export interface OptionalPackage {
  id: string;
  name: string;
  description: string;
  default_selected: boolean;
  install_command: string;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  category: string | null;
  detect: RecipeDetect;
  prerequisites: string[];
  install: RecipeInstall;
  post_install: RecipePostInstall;
  optional_packages: OptionalPackage[];
}

export interface RecipeSummary {
  id: string;
  name: string;
  description: string;
  category: string | null;
  prerequisites: string[];
  installed: boolean;
  installed_version: string | null;
  optional_packages: OptionalPackage[];
  latest_version: string | null;
  update_available: boolean;
  has_upgrade_command: boolean;
  has_uninstall_command: boolean;
  available_versions: string[];
}

export interface RecipeUpdateInfo {
  id: string;
  latest_version: string;
  update_available: boolean;
}

export interface NetworkStatus {
  online: boolean;
  endpoint: string;
  latency_ms: number | null;
}

export interface IntegrityInfo {
  app_version: string;
  bundled_recipes_count: number;
  manifest_sha256: string;
  https_only_enforced: boolean;
  updater_configured: boolean;
}

export type InstallStage =
  | "pending"
  | "checking"
  | "prerequisites"
  | "installing"
  | "verifying"
  | "completed"
  | "failed"
  | "skipped";

export interface InstallProgress {
  recipe_id: string;
  stage: InstallStage;
  percent: number;
  message: string;
}

export type LogLevel = "info" | "stdout" | "stderr" | "warn" | "error";

export interface LogEvent {
  recipe_id: string | null;
  level: LogLevel;
  message: string;
  timestamp: string;
}

export type IssueSeverity = "info" | "warning" | "error";

export interface DiagnosticIssue {
  id: string;
  title: string;
  description: string;
  severity: IssueSeverity;
  auto_fixable: boolean;
  related_tool: string | null;
}

export interface FixResult {
  issue_id: string;
  success: boolean;
  message: string;
}

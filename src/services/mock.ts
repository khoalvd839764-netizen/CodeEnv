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

type ProgressHandler = (payload: InstallProgress) => void;
type LogHandler = (payload: LogEvent) => void;

const progressHandlers = new Set<ProgressHandler>();
const logHandlers = new Set<LogHandler>();

const MOCK_INSTALLED_IDS = new Set<string>(["git", "python", "rust"]);

type MockRecipeSeed = Omit<
  RecipeSummary,
  | "latest_version"
  | "update_available"
  | "has_upgrade_command"
  | "has_uninstall_command"
  | "available_versions"
>;

const MOCK_RECIPES: MockRecipeSeed[] = [
  {
    id: "python",
    name: "Python (via uv)",
    description: "Cài đặt và quản lý phiên bản Python siêu nhanh ở user-space bằng uv",
    category: "language",
    prerequisites: [],
    installed: true,
    installed_version: "Python 3.12.3",
    optional_packages: [
      { id: "pip", name: "pip", description: "Trình cài đặt gói Python truyền thống (kèm venv)", default_selected: true, install_command: "uv pip install --system pip" },
      { id: "ipython", name: "IPython", description: "Interactive Python shell", default_selected: true, install_command: "uv tool install ipython" },
      { id: "jupyterlab", name: "JupyterLab", description: "Môi trường notebook tương tác", default_selected: false, install_command: "uv tool install jupyterlab" },
      { id: "numpy", name: "NumPy", description: "Thư viện tính toán mảng số học", default_selected: true, install_command: "uv pip install --system numpy" },
      { id: "pandas", name: "pandas", description: "Thư viện phân tích dữ liệu dạng bảng", default_selected: false, install_command: "uv pip install --system pandas" },
      { id: "fastapi", name: "FastAPI", description: "Web API framework hiệu năng cao", default_selected: false, install_command: "uv pip install --system fastapi uvicorn" },
      { id: "ruff", name: "Ruff", description: "Linter và formatter Python siêu nhanh", default_selected: true, install_command: "uv tool install ruff" },
    ],
  },
  {
    id: "nodejs",
    name: "Node.js (via fnm)",
    description: "Cài đặt và chuyển đổi nhiều phiên bản Node.js LTS ở user-space bằng fnm",
    category: "language",
    prerequisites: [],
    installed: true,
    installed_version: "v22.22.1",
    optional_packages: [
      { id: "pnpm", name: "pnpm", description: "Trình quản lý gói Node.js nhanh", default_selected: true, install_command: "npm install -g pnpm" },
      { id: "typescript", name: "TypeScript", description: "Trình biên dịch TypeScript", default_selected: true, install_command: "npm install -g typescript" },
      { id: "tsx", name: "tsx", description: "Chạy trực tiếp file TypeScript", default_selected: false, install_command: "npm install -g tsx" },
      { id: "eslint", name: "ESLint", description: "Công cụ phân tích tĩnh JS/TS", default_selected: false, install_command: "npm install -g eslint" },
      { id: "prettier", name: "Prettier", description: "Trình định dạng code chuẩn", default_selected: true, install_command: "npm install -g prettier" },
      { id: "vite", name: "Vite", description: "Công cụ build frontend siêu nhanh", default_selected: false, install_command: "npm install -g create-vite" },
    ],
  },
  {
    id: "cpp",
    name: "C / C++ Toolchain",
    description: "Trình biên dịch C/C++, CMake và trình gỡ lỗi",
    category: "compiler",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "cmake", name: "CMake", description: "Hệ thống cấu hình build đa nền tảng", default_selected: true, install_command: "sudo apt-get install -y cmake" },
      { id: "gdb", name: "GDB", description: "GNU Debugger cho C/C++", default_selected: true, install_command: "sudo apt-get install -y gdb" },
      { id: "ninja", name: "Ninja", description: "Build system siêu nhanh", default_selected: false, install_command: "sudo apt-get install -y ninja-build" },
      { id: "make", name: "GNU Make", description: "Công cụ build qua Makefile", default_selected: true, install_command: "sudo apt-get install -y make" },
      { id: "clang-format", name: "clang-format", description: "Định dạng code C/C++", default_selected: false, install_command: "sudo apt-get install -y clang-format" },
    ],
  },
  {
    id: "rust",
    name: "Rust (via rustup)",
    description: "Ngôn ngữ lập trình hệ thống an toàn bộ nhớ kèm Cargo và rustup",
    category: "language",
    prerequisites: [],
    installed: true,
    installed_version: "rustc 1.85.0",
    optional_packages: [
      { id: "clippy", name: "Clippy", description: "Công cụ lint chính thức cho Rust", default_selected: true, install_command: "rustup component add clippy" },
      { id: "rustfmt", name: "rustfmt", description: "Trình định dạng code Rust chuẩn", default_selected: true, install_command: "rustup component add rustfmt" },
      { id: "cargo-watch", name: "cargo-watch", description: "Tự động biên dịch khi file thay đổi", default_selected: false, install_command: "cargo install cargo-watch" },
      { id: "cargo-edit", name: "cargo-edit", description: "Lệnh cargo add/rm/upgrade", default_selected: false, install_command: "cargo install cargo-edit" },
    ],
  },
  {
    id: "go",
    name: "Go (Golang)",
    description: "Ngôn ngữ lập trình Go hiệu năng cao cho backend, CLI và cloud-native",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "gopls", name: "gopls", description: "Go Language Server chính thức", default_selected: true, install_command: "go install golang.org/x/tools/gopls@latest" },
      { id: "delve", name: "Delve (dlv)", description: "Trình gỡ lỗi chuẩn cho Go", default_selected: true, install_command: "go install github.com/go-delve/delve/cmd/dlv@latest" },
      { id: "golangci-lint", name: "golangci-lint", description: "Bộ linter tổng hợp cho Go", default_selected: false, install_command: "go install github.com/golangci/golangci-lint/cmd/golangci-lint@latest" },
      { id: "air", name: "Air", description: "Live-reload cho web app Go", default_selected: false, install_command: "go install github.com/air-verse/air@latest" },
    ],
  },
  {
    id: "java",
    name: "Java (Eclipse Temurin OpenJDK)",
    description: "JDK chuẩn công nghiệp Eclipse Temurin (OpenJDK 21 LTS)",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "maven", name: "Apache Maven", description: "Quản lý dự án và build Java", default_selected: true, install_command: "sudo apt-get install -y maven" },
      { id: "gradle", name: "Gradle", description: "Hệ thống build cho Java/Kotlin", default_selected: false, install_command: "sudo apt-get install -y gradle" },
      { id: "spring-boot-cli", name: "Spring Boot CLI", description: "CLI khởi tạo nhanh Spring Boot", default_selected: false, install_command: "sdk install springboot" },
    ],
  },
  {
    id: "dotnet",
    name: "C# / .NET SDK",
    description: "Bộ phát triển .NET 8 LTS cho C# và ASP.NET Core",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "ef", name: "Entity Framework Core CLI (dotnet-ef)", description: "Migration và quản lý CSDL", default_selected: true, install_command: "dotnet tool install --global dotnet-ef" },
      { id: "dotnet-format", name: "dotnet-format", description: "Định dạng code C#", default_selected: false, install_command: "dotnet tool install --global dotnet-format" },
    ],
  },
  {
    id: "php",
    name: "PHP & Composer",
    description: "Ngôn ngữ lập trình PHP kèm trình quản lý gói Composer",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "composer", name: "Composer", description: "Trình quản lý gói chuẩn cho PHP", default_selected: true, install_command: "sudo apt-get install -y composer" },
      { id: "laravel-installer", name: "Laravel Installer", description: "CLI khởi tạo dự án Laravel", default_selected: false, install_command: "composer global require laravel/installer" },
      { id: "phpunit", name: "PHPUnit", description: "Unit testing framework cho PHP", default_selected: false, install_command: "composer global require phpunit/phpunit" },
    ],
  },
  {
    id: "flutter",
    name: "Dart / Flutter SDK",
    description: "Bộ phát triển ứng dụng đa nền tảng Flutter kèm ngôn ngữ Dart",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "flutter-doctor", name: "Flutter Doctor Check", description: "Kiểm tra môi trường Flutter", default_selected: true, install_command: "flutter doctor" },
      { id: "android-cmdline-tools", name: "Android Command-line Tools", description: "Công cụ SDK Android để build APK", default_selected: false, install_command: "sdkmanager --list" },
    ],
  },
  {
    id: "kotlin",
    name: "Kotlin",
    description: "Ngôn ngữ lập trình hiện đại cho JVM, Android và Multiplatform",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "gradle", name: "Gradle", description: "Hệ thống build chuẩn cho Kotlin", default_selected: true, install_command: "sdk install gradle" },
      { id: "ktlint", name: "ktlint", description: "Linter và formatter cho Kotlin", default_selected: false, install_command: "ktlint --version" },
    ],
  },
  {
    id: "zig",
    name: "Zig",
    description: "Ngôn ngữ lập trình hệ thống gọn nhẹ và cross-compile C/C++",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "zls", name: "ZLS (Zig Language Server)", description: "Language Server cho Zig", default_selected: true, install_command: "zls --version" },
    ],
  },
  {
    id: "julia",
    name: "Julia (via juliaup)",
    description: "Ngôn ngữ tính toán khoa học và AI hiệu năng cao",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "ijulia", name: "IJulia", description: "Kernel Julia cho Jupyter", default_selected: true, install_command: "julia -e 'using Pkg; Pkg.add(\"IJulia\")'" },
      { id: "plots", name: "Plots.jl", description: "Thư viện vẽ biểu đồ", default_selected: true, install_command: "julia -e 'using Pkg; Pkg.add(\"Plots\")'" },
      { id: "dataframes", name: "DataFrames.jl", description: "Xử lý dữ liệu dạng bảng", default_selected: false, install_command: "julia -e 'using Pkg; Pkg.add(\"DataFrames\")'" },
    ],
  },
  {
    id: "r",
    name: "R (CRAN)",
    description: "Ngôn ngữ phân tích thống kê và khoa học dữ liệu",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "tidyverse", name: "tidyverse", description: "Bộ thư viện khoa học dữ liệu", default_selected: true, install_command: "Rscript -e \"install.packages('tidyverse')\"" },
      { id: "ggplot2", name: "ggplot2", description: "Thư viện vẽ biểu đồ thống kê", default_selected: true, install_command: "Rscript -e \"install.packages('ggplot2')\"" },
      { id: "rmarkdown", name: "rmarkdown", description: "Tạo báo cáo động", default_selected: false, install_command: "Rscript -e \"install.packages('rmarkdown')\"" },
    ],
  },
  {
    id: "lua",
    name: "Lua & LuaRocks",
    description: "Ngôn ngữ kịch bản siêu nhẹ cho nhúng và game",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "luarocks", name: "LuaRocks", description: "Trình quản lý gói cho Lua", default_selected: true, install_command: "sudo apt-get install -y luarocks" },
      { id: "luacheck", name: "luacheck", description: "Linter cho mã nguồn Lua", default_selected: false, install_command: "luarocks install luacheck" },
      { id: "stylua", name: "StyLua", description: "Định dạng code Lua", default_selected: false, install_command: "cargo install stylua" },
    ],
  },
  {
    id: "scala",
    name: "Scala (via Coursier)",
    description: "Ngôn ngữ hướng đối tượng & lập trình hàm trên JVM",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "sbt", name: "sbt (Scala Build Tool)", description: "Công cụ build chuẩn cho Scala", default_selected: true, install_command: "cs install sbt" },
      { id: "metals", name: "Metals", description: "Scala Language Server", default_selected: true, install_command: "cs install metals" },
    ],
  },
  {
    id: "elixir",
    name: "Elixir & Erlang/OTP",
    description: "Ngôn ngữ lập trình hàm phân tán chạy trên BEAM",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "hex", name: "Hex Package Manager", description: "Trình quản lý gói cho Elixir", default_selected: true, install_command: "mix local.hex --force" },
      { id: "phoenix", name: "Phoenix Framework", description: "Web framework real-time", default_selected: false, install_command: "mix archive.install hex phx_new --force" },
    ],
  },
  {
    id: "haskell",
    name: "Haskell (via GHCup)",
    description: "Ngôn ngữ lập trình hàm thuần túy với hệ thống kiểu tĩnh",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "cabal", name: "Cabal", description: "Công cụ build chuẩn cho Haskell", default_selected: true, install_command: "ghcup install cabal recommended" },
      { id: "stack", name: "Stack", description: "Build tool với snapshot tái lập", default_selected: false, install_command: "ghcup install stack recommended" },
      { id: "hls", name: "Haskell Language Server (HLS)", description: "Language Server cho Haskell", default_selected: true, install_command: "ghcup install hls recommended" },
    ],
  },
  {
    id: "ruby",
    name: "Ruby",
    description: "Ngôn ngữ lập trình năng động phổ biến với Ruby on Rails",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "bundler", name: "Bundler", description: "Quản lý gem cho Ruby", default_selected: true, install_command: "gem install bundler" },
      { id: "rails", name: "Ruby on Rails", description: "Web framework full-stack", default_selected: false, install_command: "gem install rails" },
      { id: "rubocop", name: "RuboCop", description: "Linter và formatter cho Ruby", default_selected: false, install_command: "gem install rubocop" },
    ],
  },
  {
    id: "swift",
    name: "Swift Toolchain",
    description: "Ngôn ngữ lập trình nhanh, an toàn của Apple",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "swift-format", name: "swift-format", description: "Định dạng code Swift", default_selected: true, install_command: "swift package --version" },
    ],
  },
  {
    id: "perl",
    name: "Perl",
    description: "Ngôn ngữ xử lý văn bản và kịch bản hệ thống",
    category: "language",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [
      { id: "cpanminus", name: "cpanminus (cpanm)", description: "Trình cài đặt module CPAN", default_selected: true, install_command: "sudo apt-get install -y cpanminus" },
    ],
  },
  {
    id: "docker",
    name: "Docker Engine",
    description: "Nền tảng container hóa ứng dụng cho phát triển và triển khai",
    category: "container",
    prerequisites: [],
    installed: false,
    installed_version: null,
    optional_packages: [],
  },
  {
    id: "git",
    name: "Git",
    description: "Hệ thống quản lý phiên bản phân tán",
    category: "tool",
    prerequisites: [],
    installed: true,
    installed_version: "git version 2.43.0",
    optional_packages: [],
  },
  {
    id: "vscode",
    name: "Visual Studio Code",
    description: "Trình soạn thảo mã nguồn phổ biến kèm extension theo lộ trình",
    category: "ide",
    prerequisites: [],
    installed: true,
    installed_version: "1.96.2",
    optional_packages: [],
  },
];

const MOCK_ISSUES: DiagnosticIssue[] = [
  {
    id: "missing_path_uv",
    title: "uv binary directory is missing from shell PATH",
    description: "$HOME/.local/bin is not present in ~/.bashrc or ~/.zshrc.",
    severity: "warning",
    auto_fixable: true,
    related_tool: "uv",
  },
  {
    id: "docker_group_missing",
    title: "Current user is not in the docker group",
    description: "Running docker without sudo requires membership in the docker group.",
    severity: "info",
    auto_fixable: true,
    related_tool: "docker",
  },
];

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function emitProgress(payload: InstallProgress): void {
  for (const handler of progressHandlers) {
    handler(payload);
  }
}

function emitLog(payload: LogEvent): void {
  for (const handler of logHandlers) {
    handler(payload);
  }
}

export async function mockScanSystem(): Promise<SystemInfo> {
  await delay(120);
  return {
    os: "linux",
    distro: "ubuntu 24.04",
    arch: "x86_64",
    installed_tools: [
      { id: "python", name: "Python", version: "3.12.3", path: "/usr/bin/python3" },
      { id: "git", name: "Git", version: "2.43.0", path: "/usr/bin/git" },
    ],
  };
}

export async function mockListRecipes(): Promise<RecipeSummary[]> {
  await delay(120);
  return MOCK_RECIPES.map((recipe) => ({
    ...recipe,
    installed: MOCK_INSTALLED_IDS.has(recipe.id) || recipe.installed,
    installed_version:
      recipe.installed_version ??
      (MOCK_INSTALLED_IDS.has(recipe.id) ? "mock-latest" : null),
    latest_version: null,
    update_available: false,
    has_upgrade_command: ["python", "nodejs", "rust", "flutter"].includes(recipe.id),
    has_uninstall_command: ["python", "nodejs", "rust", "go", "java", "dotnet"].includes(recipe.id),
    available_versions:
      recipe.id === "python"
        ? ["3.13", "3.12", "3.11", "3.10"]
        : recipe.id === "nodejs"
          ? ["22", "20", "18"]
          : recipe.id === "rust"
            ? ["stable", "beta", "nightly"]
            : recipe.id === "go"
              ? ["1.23.4", "1.22.10", "1.21.13"]
              : recipe.id === "java"
                ? ["21", "17", "11"]
                : recipe.id === "dotnet"
                  ? ["8.0", "9.0"]
                  : [],
  }));
}

export async function mockCheckRecipeUpdates(
  installedVersions: Record<string, string>
): Promise<RecipeUpdateInfo[]> {
  await delay(180);
  const updates: RecipeUpdateInfo[] = [];
  if (installedVersions.python) {
    updates.push({
      id: "python",
      latest_version: "3.13.2",
      update_available: true,
    });
  }
  if (installedVersions.nodejs) {
    updates.push({
      id: "nodejs",
      latest_version: "22.14.0",
      update_available: false,
    });
  }
  return updates;
}

export async function mockUpgradeRecipe(id: string): Promise<void> {
  emitProgress({
    recipe_id: id,
    stage: "installing",
    percent: 45,
    message: `[Mock] Upgrading ${id}...`,
  });
  emitLog({
    recipe_id: id,
    level: "stdout",
    message: `[Mock] Running upgrade command for ${id}...`,
    timestamp: new Date().toISOString(),
  });
  await delay(350);
  emitProgress({
    recipe_id: id,
    stage: "completed",
    percent: 100,
    message: `[Mock] ${id} upgraded`,
  });
}

export async function mockCheckNetwork(): Promise<NetworkStatus> {
  await delay(80);
  const online = typeof navigator !== "undefined" ? navigator.onLine : true;
  return {
    online,
    endpoint: "https://endoflife.date/api/python.json",
    latency_ms: online ? 42 : null,
  };
}

export async function mockGetIntegrityInfo(): Promise<IntegrityInfo> {
  await delay(80);
  return {
    app_version: "0.1.0",
    bundled_recipes_count: MOCK_RECIPES.length,
    manifest_sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    https_only_enforced: true,
    updater_configured: false,
  };
}

export async function mockUninstallRecipe(id: string): Promise<void> {
  emitProgress({
    recipe_id: id,
    stage: "installing",
    percent: 40,
    message: `[Mock] Uninstalling ${id}...`,
  });
  emitLog({
    recipe_id: id,
    level: "info",
    message: `[Mock] Uninstalling ${id}...`,
    timestamp: new Date().toISOString(),
  });
  await delay(300);
  MOCK_INSTALLED_IDS.delete(id);
  emitProgress({
    recipe_id: id,
    stage: "completed",
    percent: 100,
    message: `[Mock] ${id} uninstalled`,
  });
}

export async function mockInstallRecipeVersion(
  id: string,
  version: string
): Promise<void> {
  emitProgress({
    recipe_id: id,
    stage: "installing",
    percent: 50,
    message: `[Mock] Installing ${id} ${version}...`,
  });
  emitLog({
    recipe_id: id,
    level: "stdout",
    message: `[Mock] Installing ${id} version ${version}...`,
    timestamp: new Date().toISOString(),
  });
  await delay(320);
  MOCK_INSTALLED_IDS.add(id);
  emitProgress({
    recipe_id: id,
    stage: "completed",
    percent: 100,
    message: `[Mock] ${id} ${version} installed`,
  });
}

export async function mockSetupProjectEnv(params: {
  projectDir: string;
  purpose: string;
  language: string;
  version: string;
  packages: string[];
}): Promise<void> {
  emitProgress({
    recipe_id: "project-env",
    stage: "installing",
    percent: 35,
    message: `[Mock] Creating ${params.purpose} env in ${params.projectDir}...`,
  });
  emitLog({
    recipe_id: "project-env",
    level: "info",
    message: `[Mock] Setting up ${params.language} ${params.version} (${params.packages.join(", ")}) in ${params.projectDir}`,
    timestamp: new Date().toISOString(),
  });
  await delay(350);
  emitProgress({
    recipe_id: "project-env",
    stage: "completed",
    percent: 100,
    message: "[Mock] Project environment ready",
  });
}

export async function mockInstallEnvs(
  ids: string[],
  optionalPackages?: Record<string, string[]>
): Promise<void> {
  for (const id of ids) {
    const recipe = MOCK_RECIPES.find((r) => r.id === id);
    const label = recipe?.name ?? id;

    emitProgress({
      recipe_id: id,
      stage: "checking",
      percent: 15,
      message: `[Mock] Checking ${label}...`,
    });
    emitLog({
      recipe_id: id,
      level: "info",
      message: `[Mock] Checking existing installation for ${label}...`,
      timestamp: new Date().toISOString(),
    });
    await delay(220);

    emitProgress({
      recipe_id: id,
      stage: "installing",
      percent: 55,
      message: `[Mock] Installing ${label}...`,
    });
    emitLog({
      recipe_id: id,
      level: "stdout",
      message: `[Mock] Downloading and configuring ${label}...`,
      timestamp: new Date().toISOString(),
    });
    await delay(300);

    const selectedOpts = optionalPackages?.[id] ?? [];
    if (selectedOpts.length > 0) {
      emitLog({
        recipe_id: id,
        level: "stdout",
        message: `[Mock] Installing optional packages: ${selectedOpts.join(", ")}`,
        timestamp: new Date().toISOString(),
      });
      await delay(220);
    }

    emitProgress({
      recipe_id: id,
      stage: "verifying",
      percent: 90,
      message: `[Mock] Verifying ${label}...`,
    });
    await delay(180);

    MOCK_INSTALLED_IDS.add(id);
    emitProgress({
      recipe_id: id,
      stage: "completed",
      percent: 100,
      message: `[Mock] ${label} ready`,
    });
    emitLog({
      recipe_id: id,
      level: "info",
      message: `[Mock] ${label} installed and verified`,
      timestamp: new Date().toISOString(),
    });
  }
}

export async function mockRunDoctor(): Promise<DiagnosticIssue[]> {
  await delay(180);
  return MOCK_ISSUES;
}

export async function mockFixIssue(issueId: string): Promise<FixResult> {
  await delay(220);
  return {
    issue_id: issueId,
    success: true,
    message: `[Mock] Applied simulated fix for ${issueId}`,
  };
}

export function mockOnInstallProgress(handler: ProgressHandler): () => void {
  progressHandlers.add(handler);
  return () => {
    progressHandlers.delete(handler);
  };
}

export function mockOnInstallLog(handler: LogHandler): () => void {
  logHandlers.add(handler);
  return () => {
    logHandlers.delete(handler);
  };
}

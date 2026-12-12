import { useMemo, useState } from "react";
import { useInstall } from "../context/InstallContext";
import { useI18n } from "../i18n/I18nContext";

type ProjectPurpose = "web" | "ml" | "dl";
type ProjectLanguage = "python" | "nodejs" | "go" | "rust";

interface PackagePreset {
  id: string;
  label: string;
  description: string;
  defaultSelected: boolean;
}

const LANGUAGE_VERSIONS: Record<ProjectLanguage, string[]> = {
  python: ["3.12", "3.13", "3.11", "3.10"],
  nodejs: ["22", "20", "18"],
  go: ["1.23.4", "1.22.10"],
  rust: ["stable", "nightly"],
};

const PURPOSE_LANGUAGES: Record<ProjectPurpose, ProjectLanguage[]> = {
  web: ["python", "nodejs", "go", "rust"],
  ml: ["python"],
  dl: ["python"],
};

const PRESET_PACKAGES: Record<ProjectPurpose, Partial<Record<ProjectLanguage, PackagePreset[]>>> = {
  web: {
    python: [
      { id: "fastapi", label: "FastAPI", description: "Web API framework hiệu năng cao", defaultSelected: true },
      { id: "uvicorn[standard]", label: "Uvicorn", description: "ASGI server cho FastAPI", defaultSelected: true },
      { id: "pydantic", label: "Pydantic", description: "Kiểm tra kiểu dữ liệu & schema", defaultSelected: true },
      { id: "httpx", label: "HTTPX", description: "Async HTTP client hiện đại", defaultSelected: false },
      { id: "pytest", label: "Pytest", description: "Framework kiểm thử tự động", defaultSelected: false },
    ],
    nodejs: [
      { id: "vite", label: "Vite", description: "Build tool frontend siêu nhanh", defaultSelected: true },
      { id: "react", label: "React", description: "Thư viện UI phổ biến", defaultSelected: true },
      { id: "react-dom", label: "React DOM", description: "Renderer cho trình duyệt", defaultSelected: true },
      { id: "typescript", label: "TypeScript", description: "JavaScript có kiểu tĩnh", defaultSelected: true },
      { id: "tailwindcss", label: "Tailwind CSS", description: "Utility-first CSS framework", defaultSelected: true },
    ],
  },
  ml: {
    python: [
      { id: "numpy", label: "NumPy", description: "Tính toán mảng và đại số tuyến tính", defaultSelected: true },
      { id: "pandas", label: "pandas", description: "Xử lý dữ liệu dạng bảng (DataFrame)", defaultSelected: true },
      { id: "scikit-learn", label: "scikit-learn", description: "Thuật toán Machine Learning cổ điển", defaultSelected: true },
      { id: "matplotlib", label: "Matplotlib", description: "Vẽ biểu đồ trực quan hóa dữ liệu", defaultSelected: true },
      { id: "seaborn", label: "Seaborn", description: "Biểu đồ thống kê nâng cao", defaultSelected: false },
      { id: "jupyterlab", label: "JupyterLab", description: "Môi trường notebook tương tác", defaultSelected: true },
    ],
  },
  dl: {
    python: [
      { id: "torch", label: "PyTorch", description: "Deep Learning framework phổ biến nhất", defaultSelected: true },
      { id: "torchvision", label: "torchvision", description: "Mô hình & xử lý ảnh cho PyTorch", defaultSelected: true },
      { id: "transformers", label: "Hugging Face Transformers", description: "LLM & mô hình Transformer tiền huấn luyện", defaultSelected: true },
      { id: "datasets", label: "Datasets", description: "Tải và xử lý dữ liệu huấn luyện", defaultSelected: false },
      { id: "accelerate", label: "Accelerate", description: "Tối ưu huấn luyện đa GPU / mixed precision", defaultSelected: false },
      { id: "jupyterlab", label: "JupyterLab", description: "Môi trường notebook tương tác", defaultSelected: true },
    ],
  },
};

export function ProjectEnv() {
  const { t } = useI18n();
  const { isInstalling, runProjectSetup } = useInstall();

  const [projectDir, setProjectDir] = useState("~/Projects/my-app");
  const [purpose, setPurpose] = useState<ProjectPurpose>("ml");
  const [language, setLanguage] = useState<ProjectLanguage>("python");
  const [version, setVersion] = useState<string>("3.12");
  const [selectedPackages, setSelectedPackages] = useState<string[]>(() =>
    (PRESET_PACKAGES.ml.python ?? [])
      .filter((p) => p.defaultSelected)
      .map((p) => p.id)
  );

  const availableLanguages = PURPOSE_LANGUAGES[purpose];
  const availableVersions = LANGUAGE_VERSIONS[language];
  const presetPackages = useMemo(
    () => PRESET_PACKAGES[purpose][language] ?? [],
    [purpose, language]
  );

  const applyDefaults = (nextPurpose: ProjectPurpose, nextLang: ProjectLanguage) => {
    const presets = PRESET_PACKAGES[nextPurpose][nextLang] ?? [];
    setSelectedPackages(presets.filter((p) => p.defaultSelected).map((p) => p.id));
  };

  const handlePurposeChange = (nextPurpose: ProjectPurpose) => {
    setPurpose(nextPurpose);
    const langs = PURPOSE_LANGUAGES[nextPurpose];
    const nextLang = langs.includes(language) ? language : langs[0];
    if (nextLang !== language) {
      setLanguage(nextLang);
      setVersion(LANGUAGE_VERSIONS[nextLang][0]);
    }
    applyDefaults(nextPurpose, nextLang);
  };

  const handleLanguageChange = (nextLang: ProjectLanguage) => {
    setLanguage(nextLang);
    setVersion(LANGUAGE_VERSIONS[nextLang][0]);
    applyDefaults(purpose, nextLang);
  };

  const togglePackage = (pkgId: string) => {
    setSelectedPackages((prev) =>
      prev.includes(pkgId) ? prev.filter((id) => id !== pkgId) : [...prev, pkgId]
    );
  };

  const handleCreate = async () => {
    if (!projectDir.trim() || isInstalling) return;
    await runProjectSetup({
      projectDir: projectDir.trim(),
      purpose,
      language,
      version,
      packages: selectedPackages,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {t("projectEnv.title")}
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          {t("projectEnv.subtitle")}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t("projectEnv.folderLabel")}
            </label>
            <input
              type="text"
              value={projectDir}
              onChange={(e) => setProjectDir(e.target.value)}
              placeholder={t("projectEnv.folderPlaceholder")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t("projectEnv.purposeLabel")}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["web", "ml", "dl"] as ProjectPurpose[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => handlePurposeChange(item)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    purpose === item
                      ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {t(`projectEnv.purposes.${item}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t("projectEnv.languageLabel")}
            </label>
            <div className="flex flex-wrap gap-2">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as ProjectLanguage)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {availableLanguages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang.toUpperCase()}
                  </option>
                ))}
              </select>

              <select
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {availableVersions.map((ver) => (
                  <option key={ver} value={ver}>
                    {ver}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={!projectDir.trim() || isInstalling}
            onClick={() => void handleCreate()}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isInstalling ? t("projectEnv.creating") : t("projectEnv.createButton")}
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t("projectEnv.packagesLabel", { count: selectedPackages.length })}
          </h2>

          {presetPackages.length === 0 ? (
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              {t("common.none")}
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {presetPackages.map((pkg) => {
                const checked = selectedPackages.includes(pkg.id);
                return (
                  <label
                    key={pkg.id}
                    className="flex cursor-pointer items-start gap-3 px-3.5 py-2.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={isInstalling}
                      onChange={() => togglePackage(pkg.id)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {pkg.label}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {pkg.description}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import type { Update } from "@tauri-apps/plugin-updater";
import { useTheme } from "../context/ThemeContext";
import { useI18n } from "../i18n/I18nContext";
import {
  checkForUpdates,
  classifyIpcError,
  getIntegrityInfo,
  isTauri,
} from "../services/ipc";
import type { IntegrityInfo } from "../types";

type UpdateStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "upToDate" }
  | { state: "available"; update: Update }
  | { state: "installing" }
  | { state: "error"; message: string };

export function Settings() {
  const { locale, setLocale, t } = useI18n();
  const { theme, setTheme } = useTheme();
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>({ state: "idle" });
  const [integrity, setIntegrity] = useState<IntegrityInfo | null>(null);
  const [verifyingIntegrity, setVerifyingIntegrity] = useState(false);
  const tauriAvailable = isTauri();

  const handleVerifyIntegrity = async () => {
    setVerifyingIntegrity(true);
    try {
      const info = await getIntegrityInfo();
      setIntegrity(info);
    } catch {
      // Handled gracefully if backend unavailable
    } finally {
      setVerifyingIntegrity(false);
    }
  };

  useEffect(() => {
    void handleVerifyIntegrity();
  }, []);

  const handleCheckUpdate = async () => {
    if (!tauriAvailable) return;
    setUpdateStatus({ state: "checking" });
    try {
      const update = await checkForUpdates();
      if (update) {
        setUpdateStatus({ state: "available", update });
      } else {
        setUpdateStatus({ state: "upToDate" });
      }
    } catch (err) {
      const classified = classifyIpcError(err);
      setUpdateStatus({
        state: "error",
        message: classified.message,
      });
    }
  };

  const handleInstallUpdate = async (update: Update) => {
    setUpdateStatus({ state: "installing" });
    try {
      await update.downloadAndInstall();
    } catch (err) {
      setUpdateStatus({
        state: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t("settings.title")}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t("settings.subtitle")}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t("settings.language.title")}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {t("settings.language.description")}
          </p>

          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                locale === "en"
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {t("settings.language.en")}
            </button>
            <button
              type="button"
              onClick={() => setLocale("vi")}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                locale === "vi"
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {t("settings.language.vi")}
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t("settings.theme.title")}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {t("settings.theme.description")}
          </p>

          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                theme === "dark"
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {t("settings.theme.dark")}
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                theme === "light"
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {t("settings.theme.light")}
            </button>
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/60">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("settings.updates.title")}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {t("settings.updates.description")}
            </p>
            <p className="mt-2 font-mono text-xs text-slate-500 dark:text-slate-400">
              {t("settings.updates.currentVersion", { version: t("app.version") })}
            </p>
          </div>

          <button
            type="button"
            disabled={
              !tauriAvailable ||
              updateStatus.state === "checking" ||
              updateStatus.state === "installing"
            }
            onClick={() => void handleCheckUpdate()}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {updateStatus.state === "checking"
              ? t("settings.updates.checking")
              : t("settings.updates.checkButton")}
          </button>
        </div>

        {!tauriAvailable && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            {t("settings.updates.desktopOnly")}
          </div>
        )}

        {updateStatus.state === "upToDate" && (
          <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
            {t("settings.updates.upToDate")}
          </div>
        )}

        {updateStatus.state === "available" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-2.5 text-xs text-indigo-800 dark:text-indigo-200">
            <span>
              {t("settings.updates.available", {
                version: updateStatus.update.version,
              })}
            </span>
            <button
              type="button"
              onClick={() => void handleInstallUpdate(updateStatus.update)}
              className="rounded-md bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-500"
            >
              {t("settings.updates.installButton")}
            </button>
          </div>
        )}

        {updateStatus.state === "installing" && (
          <div className="mt-4 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-2.5 text-xs text-indigo-800 dark:text-indigo-200">
            {t("settings.updates.installing")}
          </div>
        )}

        {updateStatus.state === "error" && (
          <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
            {t("settings.updates.error", { message: updateStatus.message })}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/60">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t("settings.developer.title")}
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {t("settings.developer.description")}
          </p>

          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">
                {t("settings.developer.nameLabel")}
              </dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100">
                {t("settings.developer.nameValue")}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">
                {t("settings.developer.roleLabel")}
              </dt>
              <dd className="font-medium text-slate-800 dark:text-slate-200">
                {t("settings.developer.roleValue")}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">
                {t("settings.developer.contactLabel")}
              </dt>
              <dd>
                <a
                  href={t("settings.developer.contactUrl")}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {t("settings.developer.contactDisplay")}
                </a>
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t("settings.integrity.title")}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                {t("settings.integrity.description")}
              </p>
            </div>

            <button
              type="button"
              disabled={verifyingIntegrity}
              onClick={() => void handleVerifyIntegrity()}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {verifyingIntegrity
                ? t("settings.integrity.verifying")
                : t("settings.integrity.verifyButton")}
            </button>
          </div>

          {integrity && (
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t("settings.integrity.recipesCount")}
                </dt>
                <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {integrity.bundled_recipes_count}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t("settings.integrity.httpsPolicy")}
                </dt>
                <dd className="font-medium text-emerald-700 dark:text-emerald-400">
                  {t("settings.integrity.httpsOnly")}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 dark:border-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t("settings.integrity.updaterKey")}
                </dt>
                <dd
                  className={`font-medium ${
                    integrity.updater_configured
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-amber-700 dark:text-amber-400"
                  }`}
                >
                  {integrity.updater_configured
                    ? t("settings.integrity.configured")
                    : t("settings.integrity.pendingKey")}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-slate-500 dark:text-slate-400">
                  {t("settings.integrity.manifestHash")}
                </dt>
                <dd className="break-all rounded bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                  {integrity.manifest_sha256}
                </dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </div>
  );
}

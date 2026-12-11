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
    <div className="dash space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold leading-tight  text-[var(--d-text)]">
          {t("settings.title")}
        </h1>
        <p className="mt-1 text-sm text-[var(--d-muted)]">
          {t("settings.subtitle")}
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-5 shadow-xs">
          <h2 className="text-base font-semibold text-[var(--d-text)]">
            {t("settings.language.title")}
          </h2>
          <p className="mt-1 text-xs text-[var(--d-muted)]">
            {t("settings.language.description")}
          </p>

          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                locale === "en"
                  ? "border-[var(--d-action)] bg-[color-mix(in_srgb,var(--d-action)_10%,transparent)] text-[var(--d-action)]"
                  : "border-[var(--d-line)] bg-[var(--d-panel)] text-[var(--d-text)] hover:bg-[var(--d-sunken)]"
              }`}
            >
              {t("settings.language.en")}
            </button>
            <button
              type="button"
              onClick={() => setLocale("vi")}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                locale === "vi"
                  ? "border-[var(--d-action)] bg-[color-mix(in_srgb,var(--d-action)_10%,transparent)] text-[var(--d-action)]"
                  : "border-[var(--d-line)] bg-[var(--d-panel)] text-[var(--d-text)] hover:bg-[var(--d-sunken)]"
              }`}
            >
              {t("settings.language.vi")}
            </button>
          </div>
        </section>

        <section className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-5 shadow-xs">
          <h2 className="text-base font-semibold text-[var(--d-text)]">
            {t("settings.theme.title")}
          </h2>
          <p className="mt-1 text-xs text-[var(--d-muted)]">
            {t("settings.theme.description")}
          </p>

          <div className="mt-4 flex gap-3">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                theme === "dark"
                  ? "border-[var(--d-action)] bg-[color-mix(in_srgb,var(--d-action)_10%,transparent)] text-[var(--d-action)]"
                  : "border-[var(--d-line)] bg-[var(--d-panel)] text-[var(--d-text)] hover:bg-[var(--d-sunken)]"
              }`}
            >
              {t("settings.theme.dark")}
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                theme === "light"
                  ? "border-[var(--d-action)] bg-[color-mix(in_srgb,var(--d-action)_10%,transparent)] text-[var(--d-action)]"
                  : "border-[var(--d-line)] bg-[var(--d-panel)] text-[var(--d-text)] hover:bg-[var(--d-sunken)]"
              }`}
            >
              {t("settings.theme.light")}
            </button>
          </div>
        </section>
      </div>

      <section className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--d-text)]">
              {t("settings.updates.title")}
            </h2>
            <p className="mt-1 text-xs text-[var(--d-muted)]">
              {t("settings.updates.description")}
            </p>
            <p className="mt-2 font-mono text-xs text-[var(--d-muted)]">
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
            className="rounded-lg bg-[var(--d-action)] px-4 py-2 text-xs font-semibold text-[var(--d-action-text)] shadow-xs transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {updateStatus.state === "checking"
              ? t("settings.updates.checking")
              : t("settings.updates.checkButton")}
          </button>
        </div>

        {!tauriAvailable && (
          <div className="mt-4 rounded-lg border border-[var(--d-line)] bg-[var(--d-sunken)] px-3.5 py-2.5 text-xs text-[var(--d-muted)]">
            {t("settings.updates.desktopOnly")}
          </div>
        )}

        {updateStatus.state === "upToDate" && (
          <div className="mt-4 rounded-lg border border-[var(--d-ready)] bg-[color-mix(in_srgb,var(--d-ready)_10%,transparent)] px-3.5 py-2.5 text-xs text-[var(--d-ready)]">
            {t("settings.updates.upToDate")}
          </div>
        )}

        {updateStatus.state === "available" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--d-action)] bg-[color-mix(in_srgb,var(--d-action)_10%,transparent)] px-3.5 py-2.5 text-xs text-[var(--d-action)]">
            <span>
              {t("settings.updates.available", {
                version: updateStatus.update.version,
              })}
            </span>
            <button
              type="button"
              onClick={() => void handleInstallUpdate(updateStatus.update)}
              className="rounded-md bg-[var(--d-action)] px-3 py-1.5 font-semibold text-[var(--d-action-text)] hover:opacity-90"
            >
              {t("settings.updates.installButton")}
            </button>
          </div>
        )}

        {updateStatus.state === "installing" && (
          <div className="mt-4 rounded-lg border border-[var(--d-action)] bg-[color-mix(in_srgb,var(--d-action)_10%,transparent)] px-3.5 py-2.5 text-xs text-[var(--d-action)]">
            {t("settings.updates.installing")}
          </div>
        )}

        {updateStatus.state === "error" && (
          <div className="mt-4 rounded-lg border border-[var(--d-missing)] bg-[color-mix(in_srgb,var(--d-missing)_10%,transparent)] px-3.5 py-2.5 text-xs text-[var(--d-missing)]">
            {t("settings.updates.error", { message: updateStatus.message })}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-5 shadow-xs">
          <h2 className="text-base font-semibold text-[var(--d-text)]">
            {t("settings.developer.title")}
          </h2>
          <p className="mt-1 text-xs text-[var(--d-muted)]">
            {t("settings.developer.description")}
          </p>

          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-4 border-b border-[var(--d-line)] pb-2">
              <dt className="text-[var(--d-muted)]">
                {t("settings.developer.nameLabel")}
              </dt>
              <dd className="font-semibold text-[var(--d-text)]">
                {t("settings.developer.nameValue")}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-[var(--d-line)] pb-2">
              <dt className="text-[var(--d-muted)]">
                {t("settings.developer.roleLabel")}
              </dt>
              <dd className="font-medium text-[var(--d-text)]">
                {t("settings.developer.roleValue")}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[var(--d-muted)]">
                {t("settings.developer.contactLabel")}
              </dt>
              <dd>
                <a
                  href={t("settings.developer.contactUrl")}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono font-semibold text-[var(--d-action)] hover:underline"
                >
                  {t("settings.developer.contactDisplay")}
                </a>
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] p-5 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--d-text)]">
                {t("settings.integrity.title")}
              </h2>
              <p className="mt-1 text-xs text-[var(--d-muted)]">
                {t("settings.integrity.description")}
              </p>
            </div>

            <button
              type="button"
              disabled={verifyingIntegrity}
              onClick={() => void handleVerifyIntegrity()}
              className="rounded-lg border border-[var(--d-line)] bg-[var(--d-panel)] px-3 py-1.5 text-xs font-medium text-[var(--d-text)] transition-colors hover:bg-[var(--d-sunken)] disabled:opacity-50"
            >
              {verifyingIntegrity
                ? t("settings.integrity.verifying")
                : t("settings.integrity.verifyButton")}
            </button>
          </div>

          {integrity && (
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-4 border-b border-[var(--d-line)] pb-2">
                <dt className="text-[var(--d-muted)]">
                  {t("settings.integrity.recipesCount")}
                </dt>
                <dd className="font-mono font-semibold text-[var(--d-text)]">
                  {integrity.bundled_recipes_count}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-[var(--d-line)] pb-2">
                <dt className="text-[var(--d-muted)]">
                  {t("settings.integrity.httpsPolicy")}
                </dt>
                <dd className="font-medium text-[var(--d-ready)]">
                  {t("settings.integrity.httpsOnly")}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-b border-[var(--d-line)] pb-2">
                <dt className="text-[var(--d-muted)]">
                  {t("settings.integrity.updaterKey")}
                </dt>
                <dd
                  className={`font-medium ${
                    integrity.updater_configured
                      ? "text-[var(--d-ready)]"
                      : "text-[var(--d-missing)]"
                  }`}
                >
                  {integrity.updater_configured
                    ? t("settings.integrity.configured")
                    : t("settings.integrity.pendingKey")}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="text-[var(--d-muted)]">
                  {t("settings.integrity.manifestHash")}
                </dt>
                <dd className="break-all rounded bg-[var(--d-sunken)] px-2 py-1 font-mono text-[11px] text-[var(--d-text)]">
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

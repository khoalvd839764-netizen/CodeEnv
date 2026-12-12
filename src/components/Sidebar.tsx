import { useI18n } from "../i18n/I18nContext";
import type { NetworkStatus } from "../types";

export type NavTab =
  | "dashboard"
  | "languages"
  | "projectEnv"
  | "profiles"
  | "doctor"
  | "settings";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  issueCount?: number;
  updateCount?: number;
  networkStatus?: NetworkStatus | null;
}

interface NavItem {
  id: NavTab;
  labelKey: string;
  icon: (active: boolean) => React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    labelKey: "nav.dashboard",
    icon: (active) => (
      <svg
        className={`h-5 w-5 shrink-0 ${active ? "text-[var(--d-action)]" : "text-[var(--d-muted)]"}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"
        />
      </svg>
    ),
  },
  {
    id: "languages",
    labelKey: "nav.languages",
    icon: (active) => (
      <svg
        className={`h-5 w-5 shrink-0 ${active ? "text-[var(--d-action)]" : "text-[var(--d-muted)]"}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5"
        />
      </svg>
    ),
  },
  {
    id: "projectEnv",
    labelKey: "nav.projectEnv",
    icon: (active) => (
      <svg
        className={`h-5 w-5 shrink-0 ${active ? "text-indigo-500 dark:text-indigo-400" : "text-slate-400"}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 12.75V12A2.25 2.25 0 014.5 9.75h15A2.25 2.25 0 0121.75 12v.75m-8.69-6.44l-2.12-2.12a1.5 1.5 0 00-1.061-.44H4.5A2.25 2.25 0 002.25 6v12a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9a2.25 2.25 0 00-2.25-2.25h-5.379a1.5 1.5 0 01-1.06-.44z"
        />
      </svg>
    ),
  },
  {
    id: "profiles",
    labelKey: "nav.profiles",
    icon: (active) => (
      <svg
        className={`h-5 w-5 shrink-0 ${active ? "text-[var(--d-action)]" : "text-[var(--d-muted)]"}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9"
        />
      </svg>
    ),
  },
  {
    id: "doctor",
    labelKey: "nav.doctor",
    icon: (active) => (
      <svg
        className={`h-5 w-5 shrink-0 ${active ? "text-[var(--d-action)]" : "text-[var(--d-muted)]"}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
        />
      </svg>
    ),
  },
  {
    id: "settings",
    labelKey: "nav.settings",
    icon: (active) => (
      <svg
        className={`h-5 w-5 shrink-0 ${active ? "text-[var(--d-action)]" : "text-[var(--d-muted)]"}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={1.8}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
    ),
  },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  issueCount = 0,
  updateCount = 0,
  networkStatus = null,
}: SidebarProps) {
  const { t } = useI18n();

  return (
    <aside className="dash flex w-16 shrink-0 flex-col border-r border-[var(--d-line)] bg-[var(--d-panel)] transition-colors md:w-60">
      <div className="flex h-16 items-center gap-3 border-b border-[var(--d-line)] px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--d-action)] text-sm font-bold text-[var(--d-action-text)] shadow-sm">
          CE
        </div>
        <div className="hidden min-w-0 md:block">
          <div className="truncate text-sm font-bold  text-[var(--d-text)]">
            {t("app.name")}
          </div>
          <div className="truncate text-[11px] text-[var(--d-muted)]">
            {t("app.tagline")}
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-2 md:p-3" aria-label={t("app.name")}>
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              title={t(item.labelKey)}
              className={`flex w-full items-center justify-center gap-3 rounded-lg px-2.5 py-2.5 text-sm font-medium transition-colors md:justify-start md:px-3 ${
                isActive
                  ? "bg-[color-mix(in_srgb,var(--d-action)_12%,transparent)] text-[var(--d-action)]"
                  : "text-[var(--d-muted)] hover:bg-[var(--d-sunken)] hover:text-[var(--d-text)]"
              }`}
            >
              {item.icon(isActive)}
              <span className="hidden flex-1 truncate text-left md:inline">
                {t(item.labelKey)}
              </span>
              {item.id === "languages" && updateCount > 0 && (
                <span className="hidden rounded-full bg-[color-mix(in_srgb,var(--d-action)_18%,transparent)] px-2 py-0.5 text-xs font-semibold text-[var(--d-action)] md:inline">
                  {updateCount}
                </span>
              )}
              {item.id === "doctor" && issueCount > 0 && (
                <span className="hidden rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-700 md:inline">
                  {issueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-[var(--d-line)] p-3 text-center text-xs text-[var(--d-muted)] md:text-left">
        <div
          className="flex items-center justify-center gap-2 md:justify-start"
          title={
            networkStatus === null
              ? t("network.checking")
              : networkStatus.online
                ? t("network.online")
                : t("network.offline")
          }
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              networkStatus === null
                ? "bg-slate-400 animate-pulse"
                : networkStatus.online
                  ? "bg-emerald-500"
                  : "bg-amber-500"
            }`}
          />
          <span
            className={`hidden truncate text-[11px] font-medium md:inline ${
              networkStatus === null
                ? "text-[var(--d-muted)]"
                : networkStatus.online
                  ? "text-emerald-700"
                  : "text-amber-700"
            }`}
          >
            {networkStatus === null
              ? t("network.checking")
              : networkStatus.online
                ? networkStatus.latency_ms !== null
                  ? t("network.onlineLatency", { ms: networkStatus.latency_ms })
                  : t("network.online")
                : t("network.offline")}
          </span>
        </div>
        <div>
          <span className="hidden md:inline">{t("app.version")}</span>
          <span className="md:hidden">v0.1</span>
        </div>
      </div>
    </aside>
  );
}

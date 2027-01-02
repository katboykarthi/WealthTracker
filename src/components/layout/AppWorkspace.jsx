import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import Icon from "../../design-system/Icon";
import { DASHBOARD_TABS } from "../../constants/navigation";
import { OverlayHistory } from "../../design-system/components/OverlayHistory";
import { createWorkspaceHistory } from "../../features/navigation/workspaceHistory";
import { useOffline } from "../../hooks/useOffline";
import { prefetchFrequentRoutes, prefetchRoute } from "../../routes";
import { useTheme } from "../../design-system/theme/ThemeProvider";
import Sidebar from "./Sidebar";
import TopNavbar from "./TopNavbar";
import BottomTabbar from "./BottomTabbar";
import PageContainer from "./PageContainer";
import PixelAuraBackground from "./PixelAuraBackground";
import { CommandPalette } from "../../features/navigation/CommandPalette";
import { DemoBanner, DemoResetModal } from "../../features/demo/DemoBanner";
import { AppShell, OfflineBanner, SkipLink, ToastStack, ToastChip, ToastClose } from "./AppShellStyles";

export default function AppWorkspace({
  isDemo = false,
  demoStorageWarning = "",
  demoOtherTabChanged = false,
  onResetDemo,
  onExitDemo,
  onReloadDemo,
  isMobile,
  activeSection,
  navigateToSection,
  handleSignOut,
  headerScrolled,
  setActiveNav,
  syncMessage,
  activeSectionItems,
  activeNav,
  dashboardTab,
  handleMainScroll,
  navSections,
  renderedPage,
  toast,
  onDismissToast,
  onPauseToast,
  onResumeToast,
  user,
}) {
  const offline = useOffline();
  const toastSwipe = useRef(null);
  const themeCtx = useTheme();
  const [localBlur, setLocalBlur] = useState(false);
  const backdrop = themeCtx?.backdrop ?? "pixel-live";
  const privacyBlur = themeCtx?.privacyBlur ?? localBlur;
  const setPrivacyBlur = themeCtx?.setPrivacyBlur ?? setLocalBlur;

  const [privateView, setPrivateView] = useState(() => {
    try { return localStorage.getItem("wealthtracker.privacy") === "hidden"; } catch { return false; }
  });
  const [temporary, setTemporary] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [demoResetOpen, setDemoResetOpen] = useState(false);
  const [demoResetBusy, setDemoResetBusy] = useState(false);
  const confirmDemoReset = useCallback(async () => {
    if (demoResetBusy || !onResetDemo) return;
    setDemoResetBusy(true);
    try {
      await onResetDemo();
      setDemoResetOpen(false);
    } finally {
      setDemoResetBusy(false);
    }
  }, [demoResetBusy, onResetDemo]);
  const changePrivacy = useCallback(hidden => {
    setPrivateView(hidden);
    try {
      localStorage.setItem("wealthtracker.privacy", hidden ? "hidden" : "visible");
      setTemporary(false);
    } catch { setTemporary(true); }
  }, []);
  useEffect(() => {
    const onKeyDown = event => {
      if (event.defaultPrevented || event.altKey) return;
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && key === "k") {
        if (!paletteOpen && document.querySelector("dialog[open]")) return;
        event.preventDefault();
        setPaletteOpen(prev => !prev);
        return;
      }
      if (event.metaKey || event.ctrlKey || key !== "p") return;
      const target = event.target;
      if (target instanceof HTMLElement && (
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable
      )) return;
      event.preventDefault();
      changePrivacy(!privateView);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changePrivacy, privateView, paletteOpen]);
  useEffect(() => {
    const root = document.documentElement;
    if (privacyBlur) root.dataset.privacyBlur = "true";
    else delete root.dataset.privacyBlur;
    return () => { delete root.dataset.privacyBlur; };
  }, [privacyBlur]);
  const page = activeSectionItems.find(item => item.id === activeNav)?.label;
  const view = activeNav === "dashboard" && DASHBOARD_TABS.find(tab => tab.id === dashboardTab)?.label;
  const title = [view, page, "WealthTracker"].filter(Boolean).join(" - ");
  useLayoutEffect(() => {
    const original = document.title;
    document.title = title;
    return () => { document.title = original; };
  }, [title]);

  const scroll = useRef(null);
  const focusedSection = useRef(null);
  // The rail and dock replace each other at the mobile breakpoint.
  const navigationRef = useCallback(node => {
    if (!node) return undefined;
    if (focusedSection.current) {
      const target = [...node.querySelectorAll("[data-section]")].find(
        button => button.dataset.section === focusedSection.current);
      (target ?? node.querySelector('[aria-current="page"]'))?.focus();
      focusedSection.current = null;
    }
    return () => {
      const focused = node.ownerDocument.activeElement;
      if (node.contains(focused)) focusedSection.current = focused.dataset.section || "toggle";
    };
  }, []);
  const [visits] = useState(createWorkspaceHistory);
  useLayoutEffect(() => visits.start(window, scroll.current, setActiveNav), [visits, setActiveNav]);
  useLayoutEffect(() => visits.show(activeNav, dashboardTab), [visits, activeNav, dashboardTab]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(() => prefetchFrequentRoutes(), { timeout: 2000 });
      return () => window.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(() => prefetchFrequentRoutes(), 800);
    return () => clearTimeout(timer);
  }, []);

  const prefetchSection = useCallback(item => {
    const first = item?.items?.[0]?.id;
    if (first) prefetchRoute(first);
  }, []);

  const shell = (
    <AppShell className="wt-workspace" $isMobile={isMobile} data-privacy-blur={privacyBlur ? "true" : undefined}>
      <PixelAuraBackground mode={backdrop} />
      <SkipLink href="#section-content" tabIndex={0} onClick={event => {
        event.preventDefault();
        const content = scroll.current.querySelector("#section-content");
        content.focus({ preventScroll: true });
        content.scrollIntoView({ block: "start" });
      }}>Skip to content</SkipLink>
      {!isMobile && (
        <Sidebar
          navigationRef={navigationRef}
          sections={navSections}
          activeSection={activeSection}
          onNavigateSection={navigateToSection}
          onPrefetchSection={prefetchSection}
          user={user}
        />
      )}

      <PageContainer
        scroll={scroll}
        isMobile={isMobile}
        scrolled={headerScrolled}
        topBar={(
          <TopNavbar
            isDemo={isDemo}
            privacy={{ privateView, changePrivacy, temporary }}
            privacyBlur={privacyBlur}
            onTogglePrivacyBlur={() => setPrivacyBlur(!privacyBlur)}
            onOpenCommandPalette={() => setPaletteOpen(true)}
            isMobile={isMobile}
            headerScrolled={headerScrolled}
            sectionLabel={activeSection}
            pageLabel={page}
            onDashboardClick={() => setActiveNav("dashboard")}
            onSignOut={handleSignOut}
          />
        )}
        syncMessage={syncMessage}
        activeSectionItems={activeSectionItems}
        activeNav={activeNav}
        onTabSelect={setActiveNav}
        onTabPrefetch={prefetchRoute}
        onScroll={handleMainScroll}
        bottomBar={(
          <BottomTabbar
            navigationRef={navigationRef}
            isMobile={isMobile}
            sections={navSections}
            activeSection={activeSection}
            onSelectSection={navigateToSection}
            onPrefetchSection={prefetchSection}
          />
        )}
      >
        {isDemo && (
          <DemoBanner
            storageWarning={demoStorageWarning}
            otherTabChanged={demoOtherTabChanged}
            onResetDemo={onResetDemo ? () => setDemoResetOpen(true) : undefined}
            onExitDemo={onExitDemo}
            onReloadDemo={onReloadDemo}
          />
        )}
        {privateView && <section className="wt-finance-panel">
          <h2>Financial details hidden</h2>
          <p>Anyone using this screen can reveal the current page.</p>
          <Button onClick={() => changePrivacy(false)}>Show financial details</Button>
        </section>}
        <div style={{ display: privateView ? "none" : "contents" }}>{renderedPage}</div>
      </PageContainer>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navSections={navSections}
        activeNav={activeNav}
        onSelectPage={setActiveNav}
        onPrefetchPage={prefetchRoute}
        privacyBlur={privacyBlur}
        onTogglePrivacyBlur={() => setPrivacyBlur(!privacyBlur)}
        privateView={privateView}
        onTogglePrivateView={() => changePrivacy(!privateView)}
        onResetDemo={isDemo && onResetDemo ? () => setDemoResetOpen(true) : undefined}
        onExitDemo={isDemo ? onExitDemo : undefined}
      />

      {isDemo && (
        <DemoResetModal
          open={demoResetOpen}
          busy={demoResetBusy}
          onConfirm={confirmDemoReset}
          onCancel={() => setDemoResetOpen(false)}
        />
      )}

      {offline && (
        <OfflineBanner role="status" aria-live="polite">
          You’re offline. Changes stay on this device until you reconnect.
        </OfflineBanner>
      )}
      {!privateView && toast && (
        <ToastStack role="region" aria-label="Notifications">
          <ToastChip
            $type={toast.type}
            onPointerLeave={event => {
              if (event.pointerType !== "touch") onResumeToast();
            }}
            onFocus={onPauseToast}
            onBlur={onResumeToast}
            onPointerDown={event => {
              if (event.pointerType === "touch") {
                toastSwipe.current = { x: event.clientX, el: event.currentTarget, dx: 0 };
              }
            }}
            onPointerMove={event => {
              if (event.pointerType === "mouse" || event.pointerType === "pen") onPauseToast();
              const drag = toastSwipe.current;
              if (!drag) return;
              drag.dx = event.clientX - drag.x;
              drag.el.style.transform = `translateX(${drag.dx}px)`;
              drag.el.style.opacity = String(Math.max(0.25, 1 - Math.abs(drag.dx) / 180));
            }}
            onPointerUp={() => {
              const drag = toastSwipe.current;
              if (!drag) return;
              toastSwipe.current = null;
              if (Math.abs(drag.dx) >= 72) {
                onDismissToast?.();
              } else {
                drag.el.style.transform = "";
                drag.el.style.opacity = "";
              }
            }}
            onPointerCancel={() => {
              const drag = toastSwipe.current;
              if (!drag) return;
              toastSwipe.current = null;
              drag.el.style.transform = "";
              drag.el.style.opacity = "";
            }}
          >
            <span role={toast.type === "error" ? "alert" : "status"}>{toast.message}</span>
            {onDismissToast && (
              <ToastClose type="button" aria-label="Dismiss notification" onClick={onDismissToast}>
                <Icon name="close" size={18} />
              </ToastClose>
            )}
          </ToastChip>
        </ToastStack>
      )}
    </AppShell>
  );
  return <OverlayHistory.Provider value={visits.registerDialog}>{shell}</OverlayHistory.Provider>;
}

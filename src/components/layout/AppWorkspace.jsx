import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Button } from "../../design-system/components/Controls";
import { DASHBOARD_TABS } from "../../constants/navigation";
import { OverlayHistory } from "../../design-system/components/OverlayHistory";
import { createWorkspaceHistory } from "../../features/navigation/workspaceHistory";
import { useTheme } from "../../design-system/theme/ThemeProvider";
import Sidebar from "./Sidebar";
import TopNavbar from "./TopNavbar";
import BottomTabbar from "./BottomTabbar";
import PageContainer from "./PageContainer";
import PixelAuraBackground from "./PixelAuraBackground";
import { AppShell, SkipLink, ToastStack, ToastChip } from "./AppShellStyles";

export default function AppWorkspace({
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
  user,
}) {
  const themeCtx = useTheme();
  const [localBackdrop, setLocalBackdrop] = useState("pixel-live");
  const [localBlur, setLocalBlur] = useState(false);
  const backdrop = themeCtx?.backdrop ?? localBackdrop;
  const setBackdrop = themeCtx?.setBackdrop ?? setLocalBackdrop;
  const privacyBlur = themeCtx?.privacyBlur ?? localBlur;
  const setPrivacyBlur = themeCtx?.setPrivacyBlur ?? setLocalBlur;

  const [privateView, setPrivateView] = useState(() => {
    try { return localStorage.getItem("wealthtracker.privacy") === "hidden"; } catch { return false; }
  });
  const [temporary, setTemporary] = useState(false);
  function changePrivacy(hidden) {
    setPrivateView(hidden);
    try {
      localStorage.setItem("wealthtracker.privacy", hidden ? "hidden" : "visible");
      setTemporary(false);
    } catch { setTemporary(true); }
  }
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
          user={user}
        />
      )}

      <PageContainer
        scroll={scroll}
        isMobile={isMobile}
        topBar={(
          <TopNavbar
            privacy={{ privateView, changePrivacy, temporary }}
            backdrop={backdrop}
            onBackdropChange={setBackdrop}
            privacyBlur={privacyBlur}
            onTogglePrivacyBlur={() => setPrivacyBlur(!privacyBlur)}
            isMobile={isMobile}
            headerScrolled={headerScrolled}
            onDashboardClick={() => setActiveNav("dashboard")}
            onSignOut={handleSignOut}
          />
        )}
        syncMessage={syncMessage}
        activeSectionItems={activeSectionItems}
        activeNav={activeNav}
        onTabSelect={setActiveNav}
        onScroll={handleMainScroll}
        bottomBar={(
          <BottomTabbar
            navigationRef={navigationRef}
            isMobile={isMobile}
            sections={navSections}
            activeSection={activeSection}
            onSelectSection={navigateToSection}
          />
        )}
      >
        {privateView && <section className="wt-finance-panel">
          <h2>Financial details hidden</h2>
          <p>Anyone using this screen can reveal the current page.</p>
          <Button onClick={() => changePrivacy(false)}>Show financial details</Button>
        </section>}
        <div style={{ display: privateView ? "none" : "contents" }}>{renderedPage}</div>
      </PageContainer>

      {!privateView && toast && (
        <ToastStack>
          <ToastChip role={toast.type === "error" ? "alert" : "status"} $type={toast.type}>{toast.message}</ToastChip>
        </ToastStack>
      )}
    </AppShell>
  );
  return <OverlayHistory.Provider value={visits.registerDialog}>{shell}</OverlayHistory.Provider>;
}

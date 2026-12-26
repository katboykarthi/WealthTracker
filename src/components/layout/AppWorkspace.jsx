import { useLayoutEffect, useRef, useState } from "react";
import { OverlayHistory } from "../../design-system/components/OverlayHistory";
import { createWorkspaceHistory } from "../../features/navigation/workspaceHistory";
import Sidebar from "./Sidebar";
import TopNavbar from "./TopNavbar";
import BottomTabbar from "./BottomTabbar";
import PageContainer from "./PageContainer";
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
}) {
  const scroll = useRef(null);
  const [visits] = useState(createWorkspaceHistory);
  useLayoutEffect(() => visits.start(window, scroll.current, setActiveNav), [visits, setActiveNav]);
  useLayoutEffect(() => visits.show(activeNav, dashboardTab), [visits, activeNav, dashboardTab]);

  const shell = (
    <AppShell className="wt-workspace" $isMobile={isMobile}>
      <SkipLink href="#section-content" onClick={event => {
        event.preventDefault();
        const content = scroll.current.querySelector("#section-content");
        content.focus({ preventScroll: true });
        content.scrollIntoView({ block: "start" });
      }}>Skip to content</SkipLink>
      {!isMobile && (
        <Sidebar
          sections={navSections}
          activeSection={activeSection}
          onNavigateSection={navigateToSection}
        />
      )}

      <PageContainer
        scroll={scroll}
        isMobile={isMobile}
        topBar={(
          <TopNavbar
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
            isMobile={isMobile}
            sections={navSections}
            activeSection={activeSection}
            onSelectSection={navigateToSection}
          />
        )}
      >
        {renderedPage}
      </PageContainer>

      {toast && (
        <ToastStack>
          <ToastChip role={toast.type === "error" ? "alert" : "status"} $type={toast.type}>{toast.message}</ToastChip>
        </ToastStack>
      )}
    </AppShell>
  );
  return <OverlayHistory.Provider value={visits.registerDialog}>{shell}</OverlayHistory.Provider>;
}

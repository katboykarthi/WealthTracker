import Sidebar from "./Sidebar";
import TopNavbar from "./TopNavbar";
import BottomTabbar from "./BottomTabbar";
import PageContainer from "./PageContainer";
import { AppShell, ToastStack, ToastChip } from "./AppShellStyles";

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
  handleMainScroll,
  navSections,
  renderedPage,
  toast,
}) {
  return (
    <AppShell className="wt-workspace" $isMobile={isMobile}>
      {!isMobile && (
        <Sidebar
          sections={navSections}
          activeSection={activeSection}
          onNavigateSection={navigateToSection}
        />
      )}

      <PageContainer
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
          <ToastChip role="status" $type={toast.type}>{toast.message}</ToastChip>
        </ToastStack>
      )}
    </AppShell>
  );
}

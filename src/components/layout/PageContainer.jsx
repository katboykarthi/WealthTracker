import { useLayoutEffect, useRef } from "react";
import styled from "@emotion/styled";
import { TabList } from "../../design-system/components/Tabs";
import SyncNotice from "../../features/sync/SyncNotice";

const Surface = styled.main(({ $isMobile }) => ({ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", position: "relative", paddingTop: $isMobile ? "calc(64px + env(safe-area-inset-top, 0px))" : 0, background: "var(--md-sys-color-background)" }));
const Scroll = styled.div(({ $isMobile }) => ({ flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden", paddingBottom: $isMobile ? 12 : 24, scrollPaddingBlock: 24, "&:focus-visible": { outlineOffset: -3 } }));
const SectionTabs = styled.div({
  alignSelf: "center", maxInlineSize: "calc(100% - 32px)", marginBlockStart: "var(--space-3)",
});

export default function PageContainer({ isMobile, topBar, syncMessage, activeSectionItems, activeNav, onTabSelect, onScroll, bottomBar, children }) {
  const scroll = useRef(null);
  useLayoutEffect(() => { scroll.current.scrollTop = 0; }, [activeNav]);
  const hasTabs = activeSectionItems.length > 1;
  return (
    <Surface $isMobile={isMobile}>
      {topBar}
      {syncMessage && <SyncNotice {...syncMessage} />}
      {hasTabs && (
        <SectionTabs>
          <TabList id="section-view" label="Section pages" tabs={activeSectionItems} active={activeNav} onSelect={onTabSelect} />
        </SectionTabs>
      )}
      <Scroll ref={scroll} $isMobile={isMobile} onScroll={onScroll} id="section-view"
        role={hasTabs ? "tabpanel" : undefined} tabIndex={hasTabs ? 0 : undefined}
        aria-labelledby={hasTabs ? "section-view-" + activeNav : undefined}>
        {children}
      </Scroll>
      {bottomBar}
    </Surface>
  );
}

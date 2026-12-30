import styled from "@emotion/styled";
import { useLayoutEffect, useRef } from "react";
import { TabList } from "../../design-system/components/Tabs";
import SyncNotice from "../../features/sync/SyncNotice";

const Surface = styled.main({
  flex: 1, minInlineSize: 0, minBlockSize: 0, display: "flex", flexDirection: "column",
  position: "relative", zIndex: 1, background: "transparent",
});
const Scroll = styled.div(({ $isMobile }) => ({
  flex: 1, minBlockSize: 0, overflowY: "auto", overflowX: "hidden",
  paddingBlockEnd: $isMobile ? "calc(20px + env(safe-area-inset-bottom, 0px))" : 24,
  scrollPaddingBlock: "calc(var(--pinned, 0px) + 12px) 12px",
  "&:focus-visible, & > #section-content:focus-visible": { outlineOffset: -3 },
}));
const Heading = styled.div({
  display: "flex", flexDirection: "column", background: "transparent",
  "&[data-pinned]": { position: "sticky", insetBlockStart: 0, zIndex: 140 },
});
const SectionTabs = styled.div({
  display: "flex",
  justifyContent: "flex-start",
  inlineSize: "100%",
  maxInlineSize: 1400,
  marginInline: "auto",
  paddingInline: "var(--gutter)",
  paddingBlock: "var(--space-2)",
});
const SectionTabBar = styled.div({
  background: "color-mix(in srgb, var(--wt-glass-bg-elevated) 78%, transparent)",
  backdropFilter: "var(--wt-chip-blur)",
  WebkitBackdropFilter: "var(--wt-chip-blur)",
  borderBlockEnd: "1px solid var(--wt-glass-border)",
});

export default function PageContainer({ isMobile, topBar, syncMessage, activeSectionItems, activeNav, onTabSelect, onScroll, bottomBar, children, scroll }) {
  const hasTabs = activeSectionItems.length > 1;
  const activeTabMatches = hasTabs && activeSectionItems.some(item => item.id === activeNav);
  const heading = useRef(null);
  // A tall notice or enlarged tabs can leave no room for records. Let the
  // heading scroll away then, without remounting an open review or editor.
  useLayoutEffect(() => {
    const region = scroll.current;
    const top = heading.current;
    if (!region || !top) return undefined;
    const measure = () => {
      const height = top.offsetHeight;
      const pin = height <= region.clientHeight / 2;
      top.toggleAttribute("data-pinned", pin);
      region.style.setProperty("--pinned", (pin ? height : 0) + "px");
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(region);
    observer.observe(top);
    return () => observer.disconnect();
  }, [scroll]);
  return (
    <Surface>
      <Scroll ref={scroll} $isMobile={isMobile} onScroll={onScroll} id="section-view">
        <Heading ref={heading}>
          {topBar}
          {syncMessage && <SyncNotice {...syncMessage} />}
          {hasTabs && (
            <SectionTabBar>
              <SectionTabs>
                <TabList id="section-view" panelId="section-content" label="Section pages"
                  tabs={activeSectionItems} active={activeNav} onSelect={onTabSelect} />
              </SectionTabs>
            </SectionTabBar>
          )}
        </Heading>
        <div id="section-content" role={hasTabs ? "tabpanel" : undefined} tabIndex={hasTabs ? 0 : -1}
          aria-labelledby={activeTabMatches ? "section-view-" + activeNav : undefined}>
          {children}
        </div>
      </Scroll>
      {bottomBar}
    </Surface>
  );
}

import styled from "@emotion/styled";
import { useLayoutEffect, useRef } from "react";
import { TabList } from "../../design-system/components/Tabs";
import { animatePageEnter, useGsapMotion } from "../../design-system/motion/gsapMotion";
import SyncNotice from "../../features/sync/SyncNotice";

const Surface = styled.main({
  flex: 1, minInlineSize: 0, minBlockSize: 0, display: "flex", flexDirection: "column",
  position: "relative", zIndex: 1, background: "transparent",
});
const Scroll = styled.div(({ $isMobile }) => ({
  flex: 1, minBlockSize: 0, overflowY: "auto", overflowX: "hidden",
  background: "transparent",
  paddingBlockEnd: $isMobile ? "calc(104px + env(safe-area-inset-bottom, 0px))" : 24,
  scrollPaddingBlock: $isMobile
    ? "calc(var(--pinned, 0px) + 12px) calc(104px + env(safe-area-inset-bottom, 0px))"
    : "calc(var(--pinned, 0px) + 12px) 12px",
  "@media (display-mode: standalone)": $isMobile ? {
    paddingBlockEnd: "calc(110px + env(safe-area-inset-bottom, 0px))",
    scrollPaddingBlockEnd: "calc(110px + env(safe-area-inset-bottom, 0px))",
  } : undefined,
  "&:focus-visible, & > #section-content:focus-visible": { outlineOffset: -3 },
}));
const Heading = styled.div({
  display: "flex", flexDirection: "column", background: "transparent",
  "&[data-pinned]": { position: "sticky", insetBlockStart: 0, zIndex: 140 },
  "&[data-pinned][data-scrolled]": {
    background: "linear-gradient(to bottom, color-mix(in srgb, var(--md-sys-color-surface) 92%, transparent) 0%, color-mix(in srgb, var(--md-sys-color-surface) 78%, transparent) 80%, transparent 100%)",
  },
});
const SectionTabs = styled.div({
  display: "flex",
  justifyContent: "flex-start",
  inlineSize: "100%",
  maxInlineSize: "var(--wt-page-max-width, 1180px)",
  marginInline: "auto",
  paddingInline: "var(--gutter)",
  paddingBlockStart: "var(--space-5)",
  paddingBlockEnd: 0,
  "& > .wt-tabs": {
    backdropFilter: "var(--wt-chip-blur)",
    WebkitBackdropFilter: "var(--wt-chip-blur)",
  },
});
export default function PageContainer({ isMobile, scrolled = false, topBar, syncMessage, activeSectionItems, activeNav, onTabSelect, onTabPrefetch, onScroll, bottomBar, children, scroll }) {
  const hasTabs = activeSectionItems.length > 1;
  const activeTabMatches = hasTabs && activeSectionItems.some(item => item.id === activeNav);
  const heading = useRef(null);
  const contentRef = useRef(null);
  const prevNavRef = useRef({ nav: activeNav, index: activeSectionItems.findIndex(item => item.id === activeNav) });
  const currentIndex = activeSectionItems.findIndex(item => item.id === activeNav);
  const direction = (() => {
    const prev = prevNavRef.current;
    if (prev.nav === activeNav) return 0;
    if (prev.index >= 0 && currentIndex >= 0) return currentIndex > prev.index ? 1 : -1;
    return 0;
  })();

  useLayoutEffect(() => {
    prevNavRef.current = { nav: activeNav, index: currentIndex };
  }, [activeNav, currentIndex]);

  useGsapMotion(gsap => {
    if (!contentRef.current) return;
    animatePageEnter(gsap, [contentRef.current], direction);
  }, [activeNav], contentRef);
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
        <Heading ref={heading} data-scrolled={scrolled ? "true" : undefined}>
          {topBar}
          {syncMessage && <SyncNotice {...syncMessage} />}
          {hasTabs && (
            <SectionTabs className="wt-section-tabs">
              <TabList id="section-view" panelId="section-content" label="Section pages"
                tabs={activeSectionItems} active={activeNav} onSelect={onTabSelect} onPrefetch={onTabPrefetch} />
            </SectionTabs>
          )}
        </Heading>
        <div ref={contentRef} id="section-content" data-has-section-tabs={hasTabs || undefined}
          role={hasTabs ? "tabpanel" : undefined} tabIndex={hasTabs ? 0 : -1}
          aria-labelledby={activeTabMatches ? "section-view-" + activeNav : undefined}>
          {children}
        </div>
      </Scroll>
      {bottomBar}
    </Surface>
  );
}

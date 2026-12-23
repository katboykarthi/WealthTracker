import styled from "@emotion/styled";

const Surface = styled.main(({ $isMobile }) => ({ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", position: "relative", paddingTop: $isMobile ? "calc(64px + env(safe-area-inset-top, 0px))" : 0, background: "var(--md-sys-color-background)" }));
const Scroll = styled.div(({ $isMobile }) => ({ flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden", paddingBottom: $isMobile ? "calc(100px + env(safe-area-inset-bottom, 0px))" : 24, scrollPaddingTop: 24 }));
const Tabs = styled.div(({ $isMobile }) => ({ display: "flex", gap: 4, padding: 4, margin: $isMobile ? "14px 16px 0" : "16px 28px 0", alignSelf: "center", maxWidth: "calc(100% - 32px)", overflowX: "auto", borderRadius: 18, background: "var(--md-sys-color-surface-container)", border: "1px solid var(--md-sys-color-outline-variant)" }));
const Tab = styled.button(({ $active }) => ({ minHeight: 40, padding: "0 16px", border: "none", whiteSpace: "nowrap", borderRadius: 14, background: $active ? "var(--md-sys-color-secondary-container)" : "transparent", color: $active ? "var(--md-sys-color-on-secondary-container)" : "var(--md-sys-color-on-surface-variant)", fontWeight: $active ? 750 : 600, transition: "background var(--motion-short) ease" }));
const Sync = styled.div({ margin: "12px 20px 0", padding: "10px 12px", borderRadius: 14, fontSize: 13, fontWeight: 600 });

export default function PageContainer({ isMobile, topBar, syncMessage, activeSectionItems, activeNav, onTabSelect, onScroll, bottomBar, children }) {
  return <Surface $isMobile={isMobile}>{topBar}{syncMessage && <Sync style={{ background: syncMessage.background, color: syncMessage.color, border: `1px solid ${syncMessage.border}` }}>{syncMessage.text}</Sync>}{activeSectionItems.length > 1 && <Tabs $isMobile={isMobile} role="tablist">{activeSectionItems.map((item) => <Tab key={item.id} type="button" role="tab" aria-selected={activeNav === item.id} $active={activeNav === item.id} onClick={() => onTabSelect(item.id)}>{item.label}</Tab>)}</Tabs>}<Scroll $isMobile={isMobile} onScroll={onScroll}>{children}</Scroll>{bottomBar}</Surface>;
}

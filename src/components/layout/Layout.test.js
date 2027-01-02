import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import AppWorkspace from "./AppWorkspace";
import BottomTabbar from "./BottomTabbar";
import PageContainer from "./PageContainer";
import Sidebar from "./Sidebar";
import TopNavbar from "./TopNavbar";
import { ShellContext } from "../../features/navigation/ShellStatus";

jest.mock("./pixel-aura.css", () => ({}));
jest.mock("../../routes", () => ({ prefetchFrequentRoutes: jest.fn(), prefetchRoute: jest.fn() }));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/tabs.css", () => ({}));
jest.mock("../../design-system/components/modal.css", () => ({}));
jest.mock("../../features/navigation/command-palette.css", () => ({}));
jest.mock("../../features/demo/demo.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);
jest.mock("../../features/settings/appearance/ThemePicker", () => () => null);
jest.mock("../../features/sync/SyncNotice", () => () => null);
jest.mock("../../hooks/useWindowSize", () => ({ useIsMobile: () => false }));

const sections = [
  { section: "Overview", items: [{ id: "dashboard", label: "Dashboard" }] },
  { section: "Wealth", items: [{ id: "assets", label: "Assets" }, { id: "liabilities", label: "Liabilities" }] },
];

let container, root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  container = null;
  root = null;
});

test("AppWorkspace announces error toasts with role=alert and info toasts with role=status", () => {
  const originalState = window.history.state;
  const base = {
    isMobile: false,
    activeSection: "Overview",
    navigateToSection: jest.fn(),
    handleSignOut: jest.fn(),
    headerScrolled: false,
    setActiveNav: jest.fn(),
    syncMessage: null,
    activeSectionItems: sections[0].items,
    activeNav: "dashboard",
    dashboardTab: "overview",
    handleMainScroll: jest.fn(),
    navSections: sections,
    renderedPage: <p>Content</p>,
  };

  try {
    act(() => root.render(<AppWorkspace {...base} toast={{ type: "error", message: "Save failed" }} />));
    const alert = container.querySelector('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert.textContent).toBe("Save failed");

    act(() => root.render(<AppWorkspace {...base} toast={{ type: "success", message: "Saved" }} />));
    const status = container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status.textContent).toBe("Saved");
    expect(container.querySelector('[role="alert"]')).toBeNull();
  } finally {
    window.history.replaceState(originalState, "");
  }
});

test("AppWorkspace toggles CommandPalette on Ctrl+K and ignores it while another dialog is open", () => {
  const originalState = window.history.state;
  const hadShowModal = typeof HTMLDialogElement.prototype.showModal === "function";
  if (!hadShowModal) {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  }
  const base = {
    isMobile: false,
    activeSection: "Overview",
    navigateToSection: jest.fn(),
    handleSignOut: jest.fn(),
    headerScrolled: false,
    setActiveNav: jest.fn(),
    syncMessage: null,
    activeSectionItems: sections[0].items,
    activeNav: "dashboard",
    dashboardTab: "overview",
    handleMainScroll: jest.fn(),
    navSections: sections,
    renderedPage: <p>Content</p>,
  };

  const blocker = document.createElement("dialog");
  blocker.setAttribute("open", "");
  try {
    act(() => root.render(<AppWorkspace {...base} />));
    expect(document.body.querySelector(".wt-cmdk")).toBeNull();

    document.body.appendChild(blocker);
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, cancelable: true }));
    });
    expect(document.body.querySelector(".wt-cmdk")).toBeNull();

    blocker.remove();
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, cancelable: true }));
    });
    expect(document.body.querySelector(".wt-cmdk")).not.toBeNull();

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, cancelable: true }));
    });
    expect(document.body.querySelector(".wt-cmdk")).toBeNull();
  } finally {
    blocker.remove();
    window.history.replaceState(originalState, "");
  }
});

test("PageContainer omits dangling aria-labelledby when activeNav does not match any section tab", () => {
  const scroll = createRef();
  const hadRO = Object.prototype.hasOwnProperty.call(global, "ResizeObserver");
  const originalRO = global.ResizeObserver;
  delete global.ResizeObserver;
  try {
    act(() => {
      root.render(
        <PageContainer scroll={scroll} isMobile={false} activeSectionItems={sections[1].items}
          activeNav="assets" onTabSelect={jest.fn()} onScroll={jest.fn()}>
          <p>Assets view</p>
        </PageContainer>
      );
    });
    const matched = container.querySelector("#section-content");
    expect(matched.getAttribute("role")).toBe("tabpanel");
    expect(matched.getAttribute("aria-labelledby")).toBe("section-view-assets");

    act(() => {
      root.render(
        <PageContainer scroll={scroll} isMobile={false} activeSectionItems={sections[1].items}
          activeNav="unknown" onTabSelect={jest.fn()} onScroll={jest.fn()}>
          <p>Unknown view</p>
        </PageContainer>
      );
    });
    const unmatched = container.querySelector("#section-content");
    expect(unmatched.hasAttribute("aria-labelledby")).toBe(false);
  } finally {
    if (hadRO) global.ResizeObserver = originalRO;
    else delete global.ResizeObserver;
  }
});

test("Sidebar and BottomTabbar mark active destinations and Sidebar toggles aria-expanded", () => {
  const onNavigate = jest.fn();
  const user = { displayName: "Example User", email: "example@test.local" };
  act(() => root.render(<Sidebar sections={sections} activeSection="Wealth" onNavigateSection={onNavigate} user={user} />));
  const toggle = container.querySelector('button[aria-expanded]');
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(container.textContent).toContain("Example User");
  act(() => toggle.click());
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(container.textContent).not.toContain("Example User");
  expect(container.textContent).toContain("EU");
  expect(container.querySelector('[aria-label="Example User · example@test.local"]')).not.toBeNull();
  expect(container.querySelector('button[aria-current="page"]').getAttribute("aria-label")).toBe("Wealth");

  act(() => root.render(<BottomTabbar isMobile={false} sections={sections} activeSection="Wealth" onSelectSection={onNavigate} />));
  expect(container.querySelector("nav")).toBeNull();

  act(() => root.render(<BottomTabbar isMobile sections={sections} activeSection="Wealth" onSelectSection={onNavigate} />));
  expect(container.querySelector('button[aria-current="page"]').textContent).toBe("Wealth");
});

test("AppWorkspace shows Demo banner, Exit demo label, and opens reset confirmation modal", () => {
  const originalState = window.history.state;
  const onResetDemo = jest.fn();
  const onExitDemo = jest.fn();
  const hadShowModal = typeof HTMLDialogElement.prototype.showModal === "function";
  if (!hadShowModal) {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  }
  try {
    act(() => root.render(
      <AppWorkspace
        isDemo
        onResetDemo={onResetDemo}
        onExitDemo={onExitDemo}
        isMobile={false}
        activeSection="Overview"
        navigateToSection={jest.fn()}
        handleSignOut={onExitDemo}
        headerScrolled={false}
        setActiveNav={jest.fn()}
        syncMessage={null}
        activeSectionItems={sections[0].items}
        activeNav="dashboard"
        dashboardTab="overview"
        handleMainScroll={jest.fn()}
        navSections={sections}
        renderedPage={<p>Demo Content</p>}
        user={{ uid: "demo-local", displayName: "Demo Workspace", email: "Local sample data" }}
      />
    ));
    const banner = container.querySelector('[aria-label="Demo mode notice"]');
    expect(banner).not.toBeNull();
    expect(banner.textContent).toContain("Demo mode");
    expect(container.querySelector('button[aria-label="Exit demo"]')).not.toBeNull();

    const resetBtn = [...banner.querySelectorAll("button")].find(b => b.textContent.includes("Reset data"));
    act(() => resetBtn.click());
    expect(document.body.textContent).toContain("Reset demo data?");
    expect(onResetDemo).not.toHaveBeenCalled();
  } finally {
    window.history.replaceState(originalState, "");
  }
});

test("Sidebar renders Install WealthTracker directly above user chip when prompted", () => {
  const onInstall = jest.fn();
  const user = { displayName: "Example User", email: "example@test.local" };
  act(() => root.render(
    <ShellContext.Provider value={{ showInstallPrompt: true, onInstall }}>
      <Sidebar sections={sections} activeSection="Wealth" onNavigateSection={jest.fn()} user={user} />
    </ShellContext.Provider>
  ));
  const installBtn = container.querySelector("button.wt-install-link");
  expect(installBtn).not.toBeNull();
  expect(installBtn.textContent).toBe("Install WealthTracker");
  expect(installBtn.nextElementSibling.textContent).toContain("Example User");
  act(() => installBtn.click());
  expect(onInstall).toHaveBeenCalledTimes(1);
});

test("TopNavbar exposes accessible dashboard brand and sign out buttons without theme strip", () => {
  const onDashboard = jest.fn();
  const onSignOut = jest.fn();
  act(() => root.render(
    <TopNavbar
      isMobile={false}
      headerScrolled={false}
      onDashboardClick={onDashboard}
      onSignOut={onSignOut}
    />
  ));

  act(() => container.querySelector('button[title="Go to Dashboard"]').click());
  act(() => container.querySelector('button[aria-label="Sign out"]').click());
  expect(container.querySelector('[aria-label="Theme switcher"]')).toBeNull();
  expect(onDashboard).toHaveBeenCalledTimes(1);
  expect(onSignOut).toHaveBeenCalledTimes(1);
});

import { act } from "react";
import { createRoot } from "react-dom/client";
import EntryGate from "./EntryGate";

jest.mock("./entry.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);
jest.mock("../settings/appearance/ThemePicker", () => () => null);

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

function renderGate(overrides = {}) {
  const props = {
    authLoading: false,
    isFirebaseConfigured: true,
    handleSignOut: jest.fn(),
    handleGoogleSignIn: jest.fn(),
    signInBusy: false,
    authError: "",
    authUser: null,
    cloudLoading: false,
    cloudHydrated: false,
    onStart: jest.fn(),
    ...overrides,
  };
  act(() => root.render(<EntryGate {...props} />));
  return props;
}

test("keeps auth loading, missing config, sign-in, cloud loading, failure and onboarding distinct", () => {
  renderGate({ authLoading: true });
  expect(container.querySelector('[role="status"]').textContent).toContain("Checking sign-in");
  expect(container.querySelector(".wt-loading")).not.toBeNull();

  renderGate({ isFirebaseConfigured: false });
  expect(container.querySelector('[role="alert"]').textContent).toContain("Firebase settings are missing");

  const signInProps = renderGate({ signInBusy: true, authError: "Popup closed" });
  const signIn = [...container.querySelectorAll("button")].find(button => button.textContent === "Signing in…");
  expect(signIn.disabled).toBe(true);
  expect(signIn.getAttribute("aria-busy")).toBe("true");
  expect(container.querySelector('[role="alert"]').textContent).toBe("Popup closed");

  renderGate({ authUser: { uid: "demo" }, cloudLoading: true, cloudHydrated: false });
  expect(container.querySelector('[role="status"]').textContent).toContain("Opening your tracker");
  expect(container.querySelector(".wt-loading")).not.toBeNull();

  const failedProps = renderGate({ authUser: { uid: "demo" }, cloudLoading: false, cloudHydrated: false, authError: "Network error" });
  expect(container.querySelector('[role="alert"]').textContent).toBe("Network error");
  expect(container.textContent).not.toContain("Get started");
  act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Sign out").click());
  expect(failedProps.handleSignOut).toHaveBeenCalledTimes(1);

  const readyProps = renderGate({ authUser: { uid: "demo" }, cloudHydrated: true });
  expect(container.querySelector(".wt-entry-header .wt-entry-header-actions").textContent).toContain("Sign out");
  expect(container.querySelector(".wt-entry-mini-bento")).not.toBeNull();
  act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Get started").click());
  expect(readyProps.onStart).toHaveBeenCalledTimes(1);
  expect(signInProps.handleGoogleSignIn).not.toHaveBeenCalled();

  const missingProps = renderGate({ isFirebaseConfigured: false, onEnterDemo: jest.fn() });
  expect(container.querySelector('[role="alert"]').textContent).toContain("Firebase settings are missing");
  act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Try interactive demo").click());
  expect(missingProps.onEnterDemo).toHaveBeenCalledTimes(1);

  const demoLanding = renderGate({ authUser: null, onEnterDemo: jest.fn() });
  expect(container.querySelector(".wt-entry-bento")).not.toBeNull();
  expect(container.querySelectorAll(".wt-entry-tile")).toHaveLength(4);
  expect(container.querySelectorAll(".wt-entry-cta button")).toHaveLength(2);
  expect(container.querySelector(".wt-cinemagraph-streams")).not.toBeNull();
  act(() => [...container.querySelectorAll("button")].find(button => button.textContent === "Try interactive demo").click());
  expect(demoLanding.onEnterDemo).toHaveBeenCalledTimes(1);
  expect(demoLanding.handleGoogleSignIn).not.toHaveBeenCalled();
});

import { act, useContext } from "react";
import { createRoot } from "react-dom/client";
import ShellStatus, { ShellContext } from "./ShellStatus";

jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

function Probe() {
  const { showInstallPrompt, onInstall } = useContext(ShellContext);
  if (!showInstallPrompt || !onInstall) return null;
  return (
    <button type="button" className="wt-install-link" onClick={onInstall}>
      Install WealthTracker
    </button>
  );
}

describe("ShellStatus install prompt", () => {
  let container;
  let root;

  beforeEach(() => {
    jest.useFakeTimers();
    global.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    jest.useRealTimers();
  });

  test("exposes showInstallPrompt via ShellContext without floating banner and hides after 10 seconds", () => {
    act(() => root.render(<ShellStatus><Probe /></ShellStatus>));
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = jest.fn();

    act(() => {
      window.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(true);
    expect(container.querySelector("aside")).toBeNull();
    const link = container.querySelector("button.wt-install-link");
    expect(link).not.toBeNull();
    expect(link.textContent).toBe("Install WealthTracker");

    act(() => jest.advanceTimersByTime(9999));
    expect(container.querySelector("button.wt-install-link")).not.toBeNull();

    act(() => jest.advanceTimersByTime(1));
    expect(container.querySelector("button.wt-install-link")).toBeNull();
  });

  test("calls prompt and hides immediately when clicked before timeout", () => {
    act(() => root.render(<ShellStatus><Probe /></ShellStatus>));
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = jest.fn();

    act(() => {
      window.dispatchEvent(event);
    });
    act(() => container.querySelector("button.wt-install-link").click());

    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(container.querySelector("button.wt-install-link")).toBeNull();
  });
});

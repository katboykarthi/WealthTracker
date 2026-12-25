import { createWorkspaceHistory } from "./workspaceHistory";

function workspace() {
  let index = 0;
  const browser = new EventTarget();
  browser.crypto = { getRandomValues: values => values.fill(++index) };
  browser.history = {
    scrollRestoration: "auto",
    replaceState: jest.fn(state => { browser.history.state = state; }),
    pushState: jest.fn(state => { browser.history.state = state; }),
    back: jest.fn(),
  };
  browser.confirm = jest.fn();
  const node = document.createElement("div");
  const visits = createWorkspaceHistory();
  const select = jest.fn((page, tab) => visits.show(page, tab));
  const stop = visits.start(browser, node, select);
  function show(page, tab = "overview") {
    visits.show(page, tab);
    return browser.history.state;
  }
  function pop(state) {
    browser.history.state = state;
    browser.dispatchEvent(new PopStateEvent("popstate", { state }));
  }
  function scroll(top) {
    node.scrollTop = top;
    node.dispatchEvent(new Event("scroll"));
  }
  return { browser, history: browser.history, node, visits, select, show, scroll, pop, stop };
}

test("each visit owns its scroll position and traversal never adds another page", () => {
  const { node, history, select, show, scroll, pop, stop } = workspace();
  const home = show("dashboard");
  scroll(110);
  const holdings = show("dashboard", "holdings");
  expect(node.scrollTop).toBe(110);
  scroll(210);
  const first = show("assets");
  expect(node.scrollTop).toBe(0);
  scroll(75);
  show("expenses");
  const second = show("assets");
  scroll(180);
  show("assets");
  pop(first);
  expect(node.scrollTop).toBe(75);
  pop(holdings);
  expect(select).toHaveBeenLastCalledWith("dashboard", "holdings");
  expect(node.scrollTop).toBe(210);
  pop(home);
  expect(node.scrollTop).toBe(110);
  pop(second);
  expect(node.scrollTop).toBe(180);
  expect(history.pushState).toHaveBeenCalledTimes(4);
  expect(history.replaceState).toHaveBeenCalledTimes(1);
  expect(Object.keys(holdings)).toEqual(["wealthTracker"]);
  expect(history.scrollRestoration).toBe("manual");
  stop();
  expect(history.scrollRestoration).toBe("auto");
});

test("replacing a picker keeps a single dialog step and a new route consumes it", async () => {
  const { show, visits, history, pop, select, stop } = workspace();
  const home = show("dashboard");
  const closePicker = visits.registerDialog(() => ({}));
  closePicker();
  const closeForm = visits.registerDialog(() => ({}));
  await Promise.resolve();
  expect(history.pushState).toHaveBeenCalledTimes(1);
  expect(history.back).not.toHaveBeenCalled();
  closeForm();
  show("assets");
  await Promise.resolve();
  expect(history.replaceState).toHaveBeenCalledTimes(2);
  expect(history.back).not.toHaveBeenCalled();
  pop(home);
  expect(select).toHaveBeenCalledWith("dashboard", "overview");
  stop();
});

test("manual close does not swallow navigation requested before the asynchronous Back finishes", async () => {
  const { show, visits, history, pop, select, stop } = workspace();
  const assets = show("assets");
  const close = visits.registerDialog(() => ({}));
  close();
  await Promise.resolve();
  expect(history.back).toHaveBeenCalledTimes(1);
  show("income");
  expect(history.pushState).toHaveBeenCalledTimes(1);
  pop(assets);
  expect(history.pushState).toHaveBeenCalledTimes(2);
  expect(select).not.toHaveBeenCalled();
  pop(assets);
  expect(select).toHaveBeenCalledWith("assets", "overview");
  stop();
});

test("pending, refused and confirmed Back use the current dialog, without replay on Forward", async () => {
  const { browser, show, visits, history, pop, select, stop } = workspace();
  const base = show("import");
  const dismiss = jest.fn();
  const review = { warning: "Discard selection?" };
  const close = visits.registerDialog(() => review);
  const leaving = new Event("beforeunload", { cancelable: true });
  browser.dispatchEvent(leaving);
  expect(leaving.defaultPrevented).toBe(true);
  pop(base);
  expect(browser.confirm).not.toHaveBeenCalled();
  review.dismiss = dismiss;
  browser.confirm.mockReturnValueOnce(false).mockReturnValueOnce(true);
  pop(base);
  expect(dismiss).not.toHaveBeenCalled();
  const last = history.state;
  pop(base);
  expect(dismiss).toHaveBeenCalledTimes(1);
  close();
  await Promise.resolve();
  pop(last);
  expect(history.back).not.toHaveBeenCalled();
  expect(select).not.toHaveBeenCalled();
  expect(browser.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(true);
  stop();
});

test("a session reset removes handlers and an unknown history key cannot supply a destination", async () => {
  const { visits, history, show, select, pop, stop } = workspace();
  show("income");
  pop({ wealthTracker: "unknown", page: "assets" });
  expect(select).toHaveBeenCalledWith("dashboard", "overview");
  const close = visits.registerDialog(() => ({}));
  close();
  stop();
  await Promise.resolve();
  pop(null);
  expect(history.back).not.toHaveBeenCalled();
  expect(select).toHaveBeenCalledTimes(1);
});

test("if the browser rejects a history write the in-app page still opens and closing stays local", async () => {
  const { visits, history, show, scroll, node, stop } = workspace();
  show("dashboard");
  scroll(42);
  history.pushState.mockImplementation(() => { throw Error("History not available"); });
  show("goals");
  expect(node.scrollTop).toBe(0);
  const close = visits.registerDialog(() => ({}));
  close();
  await Promise.resolve();
  expect(history.back).not.toHaveBeenCalled();
  stop();
});

test.each(["click", "keydown"])("captures scroll before %s replaces the outgoing page", type => {
  const { browser, node, show, pop, stop } = workspace();
  const assets = show("assets");
  node.scrollTop = 180;
  browser.addEventListener(type, () => {
    node.scrollTop = 0;
    show("liabilities");
  }, { once: true });
  browser.dispatchEvent(new Event(type));
  pop(assets);
  expect(node.scrollTop).toBe(180);
  stop();
});

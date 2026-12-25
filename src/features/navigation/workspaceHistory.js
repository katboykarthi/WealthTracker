// One instance per signed-in workspace. Only opaque keys go into the browser.
// Reloading or changing accounts drops the route and scroll information.
export function createWorkspaceHistory() {
  const visits = new Map();
  const dialogs = new Set();
  let browser, region, navigate, current, restoring, overlay, closing, queued;

  function write(method, visit) {
    if (!browser) return;
    try {
      const key = browser.crypto.getRandomValues(new Uint32Array(4)).join("-");
      browser.history[method]({ wealthTracker: key }, "");
      visits.set(key, visit);
      return key;
    } catch {
      // In a restricted embed or after a browser rate limit, keep in-app
      // controls usable without traversing someone else's history entries.
      return null;
    }
  }

  function rememberScroll() {
    if (current && !restoring) current.top = region.scrollTop;
  }

  function position(visit, focus) {
    region.scrollTop = visit.top;
    if (!focus || dialogs.size) return;
    const doc = region.ownerDocument;
    const tab = doc.getElementById(visit.page === "dashboard"
      ? "dashboard-view-" + visit.tab : "section-view-" + visit.page);
    const rect = tab?.getBoundingClientRect();
    const bounds = region.contains(tab) ? region.getBoundingClientRect() : { top: 0, bottom: browser.innerHeight };
    const pinned = region.querySelector?.("[data-pinned]");
    const top = pinned && !pinned.contains(tab) ? pinned.getBoundingClientRect().bottom : bounds.top;
    const visible = rect && rect.top >= top && rect.bottom <= bounds.bottom;
    const target = visible ? tab : doc.querySelector('nav [aria-current="page"]');
    target?.focus({ preventScroll: true });
  }

  function show(page, tab) {
    if (closing) {
      queued = { page, tab };
      return;
    }
    if (restoring && restoring.page === page && restoring.tab === tab) {
      current = restoring;
      restoring = null;
      position(current, true);
      return;
    }
    restoring = null;
    if (current?.page === page && current.tab === tab) return;
    const first = !current;
    const top = current?.page === page ? region.scrollTop : 0;
    current = { page, tab, top };
    // A dialog can itself lead to a page, e.g. Dashboard → Add asset.
    // Replace its temporary entry so Back returns directly to the dashboard.
    write(first || overlay ? "replaceState" : "pushState", current);
    overlay = null;
    position(current, !first && region.ownerDocument.activeElement === region.ownerDocument.body);
    protectDialog();
  }

  function protectDialog() {
    if (current && dialogs.size && !overlay && !closing) overlay = write("pushState", current);
  }

  function registerDialog(read) {
    dialogs.add(read);
    protectDialog();
    return () => {
      dialogs.delete(read);
      // A picker can be replaced by an editor in the same React commit.
      queueMicrotask(() => {
        if (!browser || closing) return;
        if (dialogs.size) return protectDialog();
        if (!overlay) return;
        if (browser.history.state?.wealthTracker === overlay) {
          closing = true;
          browser.history.back();
        }
        overlay = null;
      });
    };
  }

  function pop(event) {
    const target = visits.get(event.state?.wealthTracker);
    if (closing) {
      closing = false;
      if (queued) {
        const next = queued;
        queued = null;
        show(next.page, next.tab);
      }
      protectDialog();
      return;
    }
    if (dialogs.size) {
      const { dismiss, warning } = Array.from(dialogs).pop()();
      overlay = null;
      if (!dismiss || (warning && !browser.confirm(warning))) {
        if (target !== current) write("pushState", current);
        protectDialog();
        return;
      }
      dismiss();
    }
    // Forward to a closed dialog can only show the underlying page. Never
    // replay a form, a confirmation or an action that may already have saved.
    if (target === current) return;
    restoring = target ?? { page: "dashboard", tab: "overview", top: 0 };
    if (!target) write("replaceState", restoring);
    if (restoring.page === current.page && restoring.tab === current.tab) show(restoring.page, restoring.tab);
    else navigate(restoring.page, restoring.tab);
  }

  function warnBeforeLeaving(event) {
    if (![...dialogs].some(read => read().warning)) return;
    event.preventDefault();
    event.returnValue = true;
  }

  function start(win, scroll, select) {
    browser = win;
    region = scroll;
    navigate = select;
    const previous = win.history.scrollRestoration;
    win.history.scrollRestoration = "manual";
    win.addEventListener("popstate", pop);
    win.addEventListener("beforeunload", warnBeforeLeaving);
    // A navigation action can replace the page before the next scroll event.
    win.addEventListener("click", rememberScroll, true);
    win.addEventListener("keydown", rememberScroll, true);
    scroll.addEventListener("scroll", rememberScroll);
    return () => {
      win.removeEventListener("popstate", pop);
      win.removeEventListener("beforeunload", warnBeforeLeaving);
      win.removeEventListener("click", rememberScroll, true);
      win.removeEventListener("keydown", rememberScroll, true);
      scroll.removeEventListener("scroll", rememberScroll);
      win.history.scrollRestoration = previous;
      visits.clear();
      dialogs.clear();
      current = restoring = overlay = queued = browser = null;
      closing = false;
    };
  }

  return { start, show, registerDialog };
}

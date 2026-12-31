import {
  DURATION,
  EASE,
  MS,
  STAGGER,
  animateMenuOpen,
  animateRowEnter,
  animateValidationError,
  cancelMotion,
  loadFlip,
  revealThemeFromPoint,
  runMotion,
  staggerForCount,
} from "./gsapMotion";

describe("motion tokens", () => {
  test("follow the 80/120/200/<=300ms budget with decorative exceptions", () => {
    expect(MS.press).toBe(80);
    expect(MS.hover).toBe(120);
    expect(MS.tab).toBe(200);
    expect(MS.menu).toBe(200);
    expect(MS.dialog).toBeLessThanOrEqual(300);
    expect(MS.page).toBeLessThanOrEqual(300);
    expect(MS.countUp).toBe(600);
    expect(MS.ring).toBe(600);
    expect(MS.goalBurst).toBe(360);
    expect(MS.holdDelete).toBe(1200);
    expect(DURATION.press).toBeCloseTo(0.08);
    expect(EASE.enter).toBe("power2.out");
    expect(EASE.exit).toBe("power2.in");
  });

  test("staggerForCount keeps total group stagger strictly under 400ms", () => {
    expect(staggerForCount(0)).toBe(0);
    expect(staggerForCount(1)).toBe(0);
    expect(staggerForCount(4)).toBeLessThanOrEqual(STAGGER.item);
    expect(staggerForCount(20) * 19).toBeLessThan(0.4);
    expect(staggerForCount(100) * 99).toBeLessThan(0.4);
  });
});

describe("runMotion / cancelMotion", () => {
  test("rapid repeats cancel the previous animation so the latest action wins", async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = () => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() });
    const cleanupFirst = jest.fn();
    let cancelledFirst = false;
    let cancelledSecond = false;
    try {
      const first = runMotion("shared-key", async ({ isCancelled, setCleanup }) => {
        setCleanup(cleanupFirst);
        await Promise.resolve();
        cancelledFirst = isCancelled();
      });
      const second = runMotion("shared-key", async ({ isCancelled }) => {
        await Promise.resolve();
        cancelledSecond = isCancelled();
      });
      await Promise.all([first, second]);
      expect(cleanupFirst).toHaveBeenCalledTimes(1);
      expect(cancelledFirst).toBe(true);
      expect(cancelledSecond).toBe(false);
    } finally {
      cancelMotion("shared-key");
      window.matchMedia = origMatchMedia;
    }
  });
});

describe("loadFlip", () => {
  test("returns null when reduced motion is enabled", async () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = () => ({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() });
    try {
      await expect(loadFlip()).resolves.toBeNull();
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});

describe("revealThemeFromPoint", () => {
  afterEach(() => {
    delete document.startViewTransition;
  });

  test("falls back immediately when View Transitions API is unavailable", () => {
    const apply = jest.fn();
    revealThemeFromPoint({ x: 100, y: 100 }, apply);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  test("falls back immediately when reduced motion is enabled", () => {
    const startViewTransition = jest.fn();
    document.startViewTransition = startViewTransition;
    const origMatchMedia = window.matchMedia;
    window.matchMedia = () => ({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() });
    const apply = jest.fn();
    try {
      revealThemeFromPoint({ x: 50, y: 50 }, apply);
      expect(startViewTransition).not.toHaveBeenCalled();
      expect(apply).toHaveBeenCalledTimes(1);
    } finally {
      window.matchMedia = origMatchMedia;
    }
  });
});

describe("motion helper reduced-motion guards", () => {
  test("are no-ops when element is missing or reduced motion is enabled", async () => {
    await expect(animateMenuOpen(null)).resolves.toBeUndefined();
    await expect(animateValidationError(null)).resolves.toBeUndefined();
    await expect(animateRowEnter(null)).resolves.toBeUndefined();
    const origMatchMedia = window.matchMedia;
    window.matchMedia = () => ({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() });
    const el = document.createElement("div");
    document.body.appendChild(el);
    try {
      await expect(animateMenuOpen(el)).resolves.toBeUndefined();
      await expect(animateValidationError(el)).resolves.toBeUndefined();
      await expect(animateRowEnter(el)).resolves.toBeUndefined();
    } finally {
      el.remove();
      window.matchMedia = origMatchMedia;
    }
  });
});

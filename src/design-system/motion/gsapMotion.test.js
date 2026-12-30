import { animateMenuOpen, revealThemeFromPoint } from "./gsapMotion";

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

describe("animateMenuOpen", () => {
  test("is a no-op when element is missing or reduced motion is enabled", async () => {
    await expect(animateMenuOpen(null)).resolves.toBeUndefined();
    const origMatchMedia = window.matchMedia;
    window.matchMedia = () => ({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() });
    const el = document.createElement("div");
    document.body.appendChild(el);
    try {
      await expect(animateMenuOpen(el)).resolves.toBeUndefined();
    } finally {
      el.remove();
      window.matchMedia = origMatchMedia;
    }
  });
});

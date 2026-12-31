import { act } from "react";
import { createRoot } from "react-dom/client";
import { AnimatedValue } from "./AnimatedValue";

let mockPrivacyBlur = false;
const mockLoadGsap = jest.fn();

jest.mock("../theme/ThemeProvider", () => ({
  useTheme: () => ({ privacyBlur: mockPrivacyBlur }),
}));

jest.mock("../motion/gsapMotion", () => ({
  DURATION: { countUp: 0.6 },
  EASE: { countUp: "power3.out" },
  loadGsap: () => mockLoadGsap(),
}));

describe("AnimatedValue", () => {
  const origMatchMedia = window.matchMedia;
  let container;
  let root;

  beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    mockPrivacyBlur = false;
    mockLoadGsap.mockReset();
    window.matchMedia = () => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    window.matchMedia = origMatchMedia;
  });

  test("renders exact value without invoking GSAP when privacy blur is active", async () => {
    mockPrivacyBlur = true;
    await act(async () => {
      root.render(<AnimatedValue value="₹1,25,000" />);
    });
    expect(container.textContent).toBe("₹1,25,000");
    expect(mockLoadGsap).not.toHaveBeenCalled();
  });

  test("cancels running count-up immediately when privacy blur turns on", async () => {
    const kill = jest.fn();
    let capturedOnUpdate;
    mockLoadGsap.mockResolvedValue({
      to: (_state, opts) => {
        capturedOnUpdate = opts.onUpdate;
        return { kill };
      },
    });
    await act(async () => {
      root.render(<AnimatedValue value="₹1,25,000" />);
      await Promise.resolve();
    });
    expect(mockLoadGsap).toHaveBeenCalledTimes(1);
    act(() => {
      capturedOnUpdate?.();
    });

    mockPrivacyBlur = true;
    await act(async () => {
      root.render(<AnimatedValue value="₹1,25,000" />);
    });
    expect(kill).toHaveBeenCalledTimes(1);
    expect(container.textContent).toBe("₹1,25,000");
  });

  test("renders exact value immediately under reduced motion", async () => {
    window.matchMedia = () => ({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() });
    await act(async () => {
      root.render(<AnimatedValue value="−₹35.5K" />);
    });
    expect(container.textContent).toBe("−₹35.5K");
    expect(mockLoadGsap).not.toHaveBeenCalled();
  });
});

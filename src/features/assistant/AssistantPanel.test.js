import { act } from "react";
import { createRoot } from "react-dom/client";
import AssistantPanel from "./AssistantPanel";

jest.mock("./assistant.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);
jest.mock("../../firebase", () => ({ app: null, isFirebaseConfigured: false }));

let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(global.navigator, "onLine", { value: true, configurable: true });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const render = node => act(() => root.render(node));

describe("AssistantPanel", () => {
  test("requires opt-in, shows free-tier human-review warning, App Check notice, and financial-advice disclaimer", () => {
    render(
      <AssistantPanel
        wealth={{ currency: "INR", totalAssets: 100000, totalLiabilities: 0, netWorth: 100000, assets: [], holdings: [], liabilities: [] }}
        cash={{ currency: "INR", incomes: [], expenses: [] }}
        goals={[]}
        allocation={{ draft: {} }}
      />
    );

    expect(container.textContent).toContain("human reviewers");
    expect(container.textContent).toContain("Not financial, tax, or investment advice.");
    expect(container.textContent).toContain("App Check is not configured");
    expect(container.querySelector('form')).toBeNull();

    const checkbox = container.querySelector('input[type="checkbox"]');
    act(() => checkbox.click());
    expect(container.querySelector('form')).not.toBeNull();
    expect(container.textContent).toContain("gemini-3.5-flash-lite");
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);
  });

  test("disables AI opt-in and requests in Demo Mode while preserving aggregate JSON preview", () => {
    render(
      <AssistantPanel
        isDemo
        wealth={{ currency: "INR", totalAssets: 100000, totalLiabilities: 0, netWorth: 100000, assets: [], holdings: [], liabilities: [] }}
        cash={{ currency: "INR", incomes: [], expenses: [] }}
        goals={[]}
        allocation={{ draft: {} }}
      />
    );

    expect(container.textContent).toContain("AI requests are disabled in Demo Mode");
    expect(container.querySelector('input[type="checkbox"]').disabled).toBe(true);
    expect(container.querySelector(".wt-ai-preview")).not.toBeNull();
    expect(container.querySelector("form")).toBeNull();
  });
});

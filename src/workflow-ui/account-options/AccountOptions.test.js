import { act } from "react";
import { createRoot } from "react-dom/client";
import { AccountOptionsOverlapPanel } from "./AccountOptionsOverlapPanel";
import { P2_CASH_ASSETS, P2_OVERLAP_ACCOUNTS } from "../fixtures/phase2Fixtures";

jest.mock("./account-options.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/finance.css", () => ({}));
jest.mock("../../design-system/components/financial-row.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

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
});

const render = node => act(() => root.render(node));

test("AccountOptionsOverlapPanel shows conflict/counted/excluded states and independent toggle callbacks", () => {
  const onToggle = jest.fn();
  const onMap = jest.fn();
  render(
    <AccountOptionsOverlapPanel
      accounts={P2_OVERLAP_ACCOUNTS}
      cashAssets={P2_CASH_ASSETS}
      onToggleOption={onToggle}
      onMapCashAsset={onMap}
    />
  );
  expect(container.textContent).toContain("Ledger only");
  expect(container.textContent).toContain("Overlap conflict");
  expect(container.textContent).toContain("Counted in net worth");

  const firstSwitch = container.querySelector('input[role="switch"]');
  act(() => firstSwitch.click());
  expect(onToggle).toHaveBeenCalledWith("oa-1", "isDefault", false);

  const select = container.querySelector("select");
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(select, "ca-1");
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(onMap).toHaveBeenCalledWith("oa-1", "ca-1");
});

import { act } from "react";
import { createRoot } from "react-dom/client";
import { CategoryManagerPanel } from "./CategoryManagerPanel";
import { CategorizationRulesPanel } from "./CategorizationRulesPanel";
import { P2_CATEGORIES, P2_RULES, P2_RULE_PREVIEW } from "../fixtures/phase2Fixtures";

jest.mock("./categories-rules.css", () => ({}));
jest.mock("../shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/chips.css", () => ({}));
jest.mock("../../design-system/components/tabs.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
jest.mock("../../design-system/components/finance.css", () => ({}));
jest.mock("../../design-system/components/financial-row.css", () => ({}));
jest.mock("../../design-system/components/modal.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  }
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.querySelectorAll("dialog").forEach(el => el.remove());
  container.remove();
});

const render = node => act(() => root.render(node));

describe("Categories and rules UI", () => {
  test("CategoryManagerPanel switches direction tabs and requires reassignment before deleting used categories", () => {
    const onSelectKind = jest.fn();
    render(
      <CategoryManagerPanel
        activeKind="expense"
        onSelectKind={onSelectKind}
        categories={P2_CATEGORIES}
        reassignDialog={{
          categoryName: "Groceries",
          affectedCount: 14,
          targetCategoryId: "",
          replacementOptions: [{ id: "cat-utilities", name: "Utilities" }],
          onCancel: jest.fn(),
          onConfirm: jest.fn(),
          onChangeTarget: jest.fn(),
        }}
      />
    );
    expect(container.textContent).toContain("Groceries");
    const incomeTab = [...container.querySelectorAll('[role="tab"]')].find(t => t.textContent.includes("Income"));
    act(() => incomeTab.click());
    expect(onSelectKind).toHaveBeenCalledWith("income");

    const dialog = document.body.querySelector("dialog");
    expect(dialog.textContent).toContain("14 existing entries use this category");
    const confirm = [...dialog.querySelectorAll("button")].find(b => b.textContent === "Reassign & delete");
    expect(confirm.disabled).toBe(true);
  });

  test("CategorizationRulesPanel highlights ambiguous matches and guards apply when none selected", () => {
    const onApply = jest.fn();
    render(
      <CategorizationRulesPanel
        rules={P2_RULES}
        categories={P2_CATEGORIES}
        matchPreview={{ ...P2_RULE_PREVIEW, onToggleRow: jest.fn(), onApply, onCancel: jest.fn() }}
      />
    );
    expect(container.textContent).toContain("1 ambiguous");
    expect(container.querySelector('[data-ambiguous="true"]')).not.toBeNull();
    const applyBtn = [...container.querySelectorAll("button")].find(b => b.textContent.startsWith("Apply to "));
    expect(applyBtn.textContent).toBe("Apply to 1 selected");
    act(() => applyBtn.click());
    expect(onApply).toHaveBeenCalledTimes(1);

    // Omitted rows must not crash.
    render(<CategorizationRulesPanel rules={P2_RULES} categories={P2_CATEGORIES} matchPreview={{ ambiguousCount: 0 }} />);
    expect(container.textContent).toContain("No existing entries match this rule.");

    // Blank Enter submission guard.
    const onSaveRule = jest.fn();
    render(<CategorizationRulesPanel rules={P2_RULES} categories={P2_CATEGORIES} draft={{ pattern: "   ", categoryId: "" }} onSaveRule={onSaveRule} />);
    act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(onSaveRule).not.toHaveBeenCalled();
  });
});

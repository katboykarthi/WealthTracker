import { act } from "react";
import { createRoot } from "react-dom/client";
import { AccountSetupForm } from "./AccountSetupForm";

jest.mock("./account-setup.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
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
  container = null;
  root = null;
});

function render(node) {
  act(() => root.render(node));
}

function setValue(element, value) {
  const proto = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const eventName = element instanceof HTMLSelectElement ? "change" : "input";
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value").set.call(element, value);
    element.dispatchEvent(new Event(eventName, { bubbles: true }));
  });
}

function fieldByLabel(text) {
  return [...container.querySelectorAll("label.wt-field")]
    .find(label => label.querySelector("span")?.textContent === text)
    .querySelector("input, select");
}

test("never renders password fields and submits trimmed bank account setup details", () => {
  const onSubmit = jest.fn();
  const onCancel = jest.fn();
  render(<AccountSetupForm onSubmit={onSubmit} onCancel={onCancel} />);

  expect(container.querySelector('input[type="password"]')).toBeNull();
  expect(container.textContent).toContain("Never enter internet banking passwords, PINs or OTPs");

  const currentRadio = container.querySelector('input[type="radio"][value="current"]');
  act(() => currentRadio.click());
  setValue(fieldByLabel("Bank name"), "  Demo Bank  ");
  setValue(fieldByLabel("Account nickname"), "  Business checking  ");
  setValue(fieldByLabel("Currency"), "USD");
  setValue(fieldByLabel("Last four digits (optional)"), " 4821 ");
  setValue(fieldByLabel("Opening balance (USD)"), " 1250.50 ");
  setValue(fieldByLabel("Balance date"), "2026-12-01");

  const form = container.querySelector("form");
  act(() => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(onSubmit).toHaveBeenCalledWith({
    bankName: "Demo Bank",
    nickname: "Business checking",
    accountType: "current",
    currency: "USD",
    openingBalance: "1250.50",
    balanceDate: "2026-12-01",
    lastFour: "4821",
  });

  act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Cancel").click());
  expect(onCancel).toHaveBeenCalledTimes(1);
});

test("supports editing mode, field/form errors and busy submission guard", () => {
  const onSubmit = jest.fn();
  render(
    <AccountSetupForm
      editing
      initial={{
        bankName: "Sample Bank",
        nickname: "Salary",
        accountType: "savings",
        currency: "EUR",
        openingBalance: "500.00",
        balanceDate: "2026-11-30",
        lastFour: "0019",
      }}
      error="Could not save account."
      fieldErrors={{ nickname: "Choose a unique nickname.", lastFour: "Enter four digits." }}
      onSubmit={onSubmit}
    />
  );

  expect(fieldByLabel("Currency").value).toBe("EUR");
  expect(fieldByLabel("Account nickname").getAttribute("aria-invalid")).toBe("true");
  expect(fieldByLabel("Last four digits (optional)").getAttribute("aria-invalid")).toBe("true");
  expect(container.querySelector(".wt-account-setup-error").textContent).toBe("Could not save account.");
  expect([...container.querySelectorAll("button")].some(b => b.textContent === "Save account")).toBe(true);

  render(<AccountSetupForm busy onSubmit={onSubmit} />);
  const submit = container.querySelector('button[type="submit"]');
  expect(submit.disabled).toBe(true);
  expect(submit.getAttribute("aria-busy")).toBe("true");
  act(() => container.querySelector("form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(onSubmit).not.toHaveBeenCalled();
});

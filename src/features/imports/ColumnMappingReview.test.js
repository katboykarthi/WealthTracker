import { act } from "react";
import { createRoot } from "react-dom/client";
import { ColumnMappingReview } from "./ColumnMappingReview";

jest.mock("./mapping-review.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

const fields = [
  { id: "date", label: "Transaction date", required: true },
  { id: "amount", label: "Amount", required: true },
];
const headers = ["Txn Dt", "Value Dt", "Net Amt"];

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

function selectByLabel(labelText) {
  return [...container.querySelectorAll("label.wt-field")]
    .find(label => label.querySelector("span")?.textContent === labelText)
    .querySelector("select");
}

function changeSelect(select, value) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

test("supports manual mapping, conventions, ambiguous highlight and rejecting suggestions", () => {
  const onChangeMapping = jest.fn();
  const onRejectSuggestion = jest.fn();
  const onChangeDateFormat = jest.fn();
  const onChangeSignConvention = jest.fn();

  render(
    <ColumnMappingReview
      headers={headers}
      fields={fields}
      mapping={{ date: "Txn Dt", amount: "Net Amt" }}
      suggestions={{
        date: { header: "Txn Dt", ambiguous: true, reason: "Both Txn Dt and Value Dt contain dates." },
        amount: { header: "Net Amt", ambiguous: false },
      }}
      dateFormat="dmy"
      dateFormats={[{ id: "dmy", label: "DD/MM/YYYY" }, { id: "mdy", label: "MM/DD/YYYY" }]}
      signConvention="signed"
      signConventions={[{ id: "signed", label: "Negative expenses" }, { id: "split", label: "Separate Dr/Cr" }]}
      onChangeMapping={onChangeMapping}
      onRejectSuggestion={onRejectSuggestion}
      onChangeDateFormat={onChangeDateFormat}
      onChangeSignConvention={onChangeSignConvention}
    />
  );

  expect(container.querySelector('[data-ambiguous="true"]').textContent).toContain("Ambiguous suggestion");
  const dateSelect = selectByLabel("Transaction date (required)");
  expect(document.getElementById(dateSelect.getAttribute("aria-describedby")).textContent)
    .toBe("Both Txn Dt and Value Dt contain dates.");

  changeSelect(dateSelect, "Value Dt");
  expect(onChangeMapping).toHaveBeenCalledWith("date", "Value Dt");

  changeSelect(selectByLabel("Date format"), "mdy");
  expect(onChangeDateFormat).toHaveBeenCalledWith("mdy");

  changeSelect(selectByLabel("Debit / credit convention"), "split");
  expect(onChangeSignConvention).toHaveBeenCalledWith("split");

  act(() => container.querySelector('button[aria-label="Reject suggestion for Transaction date"]').click());
  expect(onRejectSuggestion).toHaveBeenCalledWith("date");
});

test("requires explicit consent, treats sample as plain text and keeps manual mapping usable on provider failure", () => {
  const onChangeConsent = jest.fn();
  const onRequestSuggestions = jest.fn();
  const onDeclineAi = jest.fn();
  const untrustedSample = "Date | Note\n2026-12-01 | <script>alert(1)</script>";

  render(
    <ColumnMappingReview
      headers={headers}
      fields={fields}
      mapping={{}}
      aiConsent={{
        provider: "Local Mock",
        redactedSample: untrustedSample,
        consented: false,
        busy: false,
        error: "Provider unreachable.",
      }}
      onChangeConsent={onChangeConsent}
      onRequestSuggestions={onRequestSuggestions}
      onDeclineAi={onDeclineAi}
    />
  );

  const sample = container.querySelector(".wt-mapping-sample");
  expect(sample.getAttribute("role")).toBe("region");
  expect(sample.getAttribute("tabindex")).toBe("0");
  expect(sample.textContent).toBe(untrustedSample);
  expect(sample.querySelector("script")).toBeNull();

  const request = [...container.querySelectorAll("button")].find(b => b.textContent === "Request suggestions");
  expect(request.disabled).toBe(true);
  act(() => request.click());
  expect(onRequestSuggestions).not.toHaveBeenCalled();

  expect(container.querySelector('[role="alert"]').textContent).toContain("Provider unreachable");
  expect(selectByLabel("Transaction date (required)").disabled).toBe(false);

  const checkbox = container.querySelector('input[type="checkbox"]');
  act(() => checkbox.click());
  expect(onChangeConsent).toHaveBeenCalledWith(true);

  act(() => [...container.querySelectorAll("button")].find(b => b.textContent === "Keep local only").click());
  expect(onDeclineAi).toHaveBeenCalledTimes(1);

  render(
    <ColumnMappingReview
      headers={headers}
      fields={fields}
      mapping={{}}
      aiConsent={{
        provider: "Local Mock",
        redactedSample: untrustedSample,
        consented: true,
        busy: false,
      }}
      onRequestSuggestions={onRequestSuggestions}
    />
  );
  const enabledRequest = [...container.querySelectorAll("button")].find(b => b.textContent === "Request suggestions");
  expect(enabledRequest.disabled).toBe(false);
  act(() => enabledRequest.click());
  expect(onRequestSuggestions).toHaveBeenCalledTimes(1);
});

test("disables consent and request when preview/provider missing or busy", () => {
  render(
    <ColumnMappingReview headers={headers} fields={fields} mapping={{}}
      aiConsent={{ provider: "", redactedSample: "", consented: true, busy: false }} />
  );
  expect(container.querySelector('input[type="checkbox"]').disabled).toBe(true);
  expect([...container.querySelectorAll("button")].find(b => b.textContent === "Request suggestions").disabled).toBe(true);

  render(
    <ColumnMappingReview headers={headers} fields={fields} mapping={{}}
      aiConsent={{ provider: "Local Mock", redactedSample: "Date | Amount", consented: true, busy: true }}
      onDeclineAi={jest.fn()} />
  );
  expect(container.querySelector('input[type="checkbox"]').disabled).toBe(true);
  const busyBtn = [...container.querySelectorAll("button")].find(b => b.textContent === "Requesting…");
  expect(busyBtn.disabled).toBe(true);
  expect(busyBtn.getAttribute("aria-busy")).toBe("true");
});

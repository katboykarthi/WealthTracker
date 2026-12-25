import { act } from "react";
import { createRoot } from "react-dom/client";
import { UploadPreview } from "./UploadPreview";
import { ReconciliationSummary } from "./ReconciliationSummary";

jest.mock("./upload-preview.css", () => ({}));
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

describe("UploadPreview", () => {
  test("renders metadata, report type, worksheet picker and row counts", () => {
    const onSelectWorksheet = jest.fn();
    render(
      <UploadPreview
        institution="Angel One"
        accountLabel="Primary demat"
        fileType="XLSX"
        worksheet="Holdings"
        worksheets={["Holdings", "Trades"]}
        onSelectWorksheet={onSelectWorksheet}
        reportType="holdings_snapshot"
        dateRange="01 Dec 2026 – 24 Dec 2026"
        counts={{ accepted: 12, skipped: 1, duplicate: 2, unresolved: 3 }}
      />
    );

    expect(container.querySelector(".wt-status-pill").textContent).toBe("Holdings snapshot");
    expect(container.querySelector(".wt-upload-meta").textContent).toContain("Angel One");
    expect(container.querySelector(".wt-upload-meta").textContent).toContain("Primary demat");
    expect(container.querySelector(".wt-upload-meta").textContent).toContain("XLSX");
    expect(container.querySelector(".wt-upload-counts").textContent).toContain("12");
    expect(container.querySelector(".wt-upload-counts").textContent).toContain("3");

    const select = container.querySelector("select");
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(select, "Trades");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onSelectWorksheet).toHaveBeenCalledWith("Trades");
  });

  test("handles loading, unrecognized layout, read-only worksheet fallback, empty rows and PDF error distinctly", () => {
    render(
      <UploadPreview status="loading" reportType="bank_statement"
        worksheet="Holdings" worksheets={["Holdings", "Trades"]} onSelectWorksheet={jest.fn()}
        counts={{ accepted: 4, skipped: 0, duplicate: 0, unresolved: 0 }} />
    );
    expect(container.querySelector('[role="status"]').textContent).toBe("Reading file…");
    expect(container.querySelector("select").disabled).toBe(true);
    expect(container.querySelector(".wt-upload-counts")).toBeNull();

    render(<UploadPreview worksheet="Holdings" worksheets={["Holdings", "Trades"]} />);
    expect(container.querySelector("select")).toBeNull();
    expect(container.querySelector(".wt-upload-meta").textContent).toContain("Holdings");

    render(<UploadPreview status="empty" reportType="unknown" notice="Use a spreadsheet export for scanned PDFs." />);
    expect(container.querySelector(".wt-status-pill").textContent).toBe("Unrecognized layout");
    expect(container.querySelector('[role="status"]').textContent).toContain("No readable rows");
    expect(container.textContent).toContain("scanned PDFs");

    render(<UploadPreview status="error" counts={{ accepted: 9, skipped: 0, duplicate: 0, unresolved: 0 }} />);
    expect(container.querySelector(".wt-status-pill").textContent).toBe("Unable to read file");
    expect(container.querySelector(".wt-upload-counts")).toBeNull();
    expect(container.querySelector('[role="alert"]').textContent).toContain("could not be read");

    render(<UploadPreview status="loading" error="Encrypted PDF files cannot be read locally." />);
    expect(container.querySelector(".wt-status-pill").textContent).toBe("Unable to read file");
    expect(container.querySelector('[role="alert"]').textContent).toContain("Encrypted PDF");
  });
});

describe("ReconciliationSummary", () => {
  test("distinguishes match, mismatch without auto-adjustment, and incomplete states", () => {
    render(
      <ReconciliationSummary
        state="match"
        openingLabel="₹50,000.00"
        movementsLabel="+₹4,650.00"
        calculatedLabel="₹54,650.00"
        statementLabel="₹54,650.00"
        differenceLabel="₹0.00"
      />
    );
    expect(container.querySelector(".wt-status-pill").textContent).toBe("Balances match");
    expect(container.querySelector(".wt-recon-diff").getAttribute("data-state")).toBe("match");
    expect([...container.querySelectorAll(".money")].every(el => el.getAttribute("dir") === "ltr")).toBe(true);
    expect(container.textContent).not.toContain("No automatic adjustment");

    render(
      <ReconciliationSummary
        state="mismatch"
        openingLabel="₹50,000.00"
        movementsLabel="-₹1,850.00"
        calculatedLabel="₹48,150.00"
        statementLabel="₹50,000.00"
        differenceLabel="-₹1,850.00"
        warnings={["Possible duplicate debit on 12 Dec 2026."]}
      />
    );
    expect(container.querySelector(".wt-status-pill").textContent).toBe("Difference found");
    expect(container.querySelector(".wt-recon-diff strong").textContent).toBe("-₹1,850.00");
    expect(container.textContent).toContain("No automatic adjustment will be created");
    expect(container.textContent).toContain("Possible duplicate debit");

    render(<ReconciliationSummary state="other" />);
    expect(container.querySelector(".wt-status-pill").textContent).toBe("Incomplete check");
    expect(container.querySelector(".wt-recon-diff strong").textContent).toBe("—");
  });
});

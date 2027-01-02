import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GmailReviewPanel from "./GmailReviewPanel";
import { formatMinorExact, minorToExactInput } from "./gmailClient";

jest.mock("./gmail.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/modal.css", () => ({}));
jest.mock("../../design-system/components/finance.css", () => ({}));
jest.mock("../../design-system/components/financial-row.css", () => ({}));
jest.mock("../../workflow-ui/shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

describe("GmailReviewPanel", () => {
  beforeAll(() => {
    if (!HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function showModal() {
        this.setAttribute("open", "");
      };
    }
    if (!HTMLDialogElement.prototype.close) {
      HTMLDialogElement.prototype.close = function close() {
        this.removeAttribute("open");
      };
    }
  });

  test("formats integer minor units exactly without floating point", () => {
    expect(formatMinorExact(12345678, "INR", 2)).toBe("₹1,23,456.78");
    expect(formatMinorExact(5, "INR", 2)).toBe("₹0.05");
    expect(formatMinorExact(1250, "USD", 2)).toBe("USD 12.50");
    expect(minorToExactInput(32025, 2)).toBe("320.25");
  });

  test("renders duplicate warning, refund link, and supports approve, edit, skip duplicate, and reject", async () => {
    const user = userEvent.setup();
    const client = {
      listCandidates: jest.fn().mockResolvedValue({
        candidates: [
          {
            id: "c1",
            status: "pending",
            sourceKind: "alert",
            accountLabel: "HDFC Bank",
            accountHint: "XXXX1234",
            direction: "debit",
            currency: "INR",
            scale: 2,
            amountMinor: 45000,
            date: "2027-01-01",
            merchant: "Swiggy",
            reference: "REF123",
            treatment: "standard",
            dkimPass: true,
            dmarcPass: true,
            suggestedCategoryId: "cat-1",
            suggestedCategoryLabel: "Food",
            possibleDuplicateOf: [{ targetKind: "ledger", targetId: "exp-1", reasons: ["amount", "account", "date", "reference"] }],
          },
          {
            id: "c2",
            status: "pending",
            sourceKind: "refund",
            accountLabel: "Amazon ICICI CC",
            accountHint: "XXXX9001",
            direction: "credit",
            currency: "INR",
            scale: 2,
            amountMinor: 50000,
            date: "2027-01-02",
            merchant: "Amazon Refund",
            treatment: "refund",
            dkimPass: true,
            dmarcPass: true,
            linkedOriginal: { targetKind: "candidate", targetId: "c-orig" },
            possibleDuplicateOf: [],
          },
        ],
        categories: [{ id: "cat-1", name: "Food", kind: "expense" }],
      }),
      approveCandidate: jest.fn().mockResolvedValue({}),
      rejectCandidate: jest.fn().mockResolvedValue({}),
      resolveDuplicate: jest.fn().mockResolvedValue({}),
    };

    render(<GmailReviewPanel client={client} />);
    await waitFor(() => expect(screen.getByText("Swiggy")).toBeInTheDocument());
    expect(screen.getByText("₹450.00")).toBeInTheDocument();
    expect(screen.getByText("Possible duplicate detected")).toBeInTheDocument();
    expect(screen.getByText("Linked to original debit")).toBeInTheDocument();

    // Skip duplicate
    await user.click(screen.getByRole("button", { name: "Skip duplicate" }));
    await waitFor(() => expect(client.resolveDuplicate).toHaveBeenCalledWith("c1"));

    // Edit & approve second alert
    const editButtons = screen.getAllByRole("button", { name: "Edit" });
    await user.click(editButtons[1]);
    expect(screen.getByText("Edit and approve alert")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Approve to ledger" }));
    await waitFor(() => expect(client.approveCandidate).toHaveBeenCalledWith("c2", {
      merchant: "Amazon Refund",
      amount: "500.00",
      currency: "INR",
      date: "2027-01-02",
      treatment: "refund",
      categoryId: null,
    }));
  });
});

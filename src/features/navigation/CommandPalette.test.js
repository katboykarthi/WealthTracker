import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandPalette } from "./CommandPalette";
import { OverlayHistory } from "../../design-system/components/OverlayHistory";

jest.mock("./command-palette.css", () => ({}));
jest.mock("../../design-system/components/modal.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

const navSections = [
  { section: "Overview", items: [{ id: "dashboard", label: "Dashboard" }] },
  { section: "Wealth", items: [{ id: "assets", label: "Assets" }, { id: "liabilities", label: "Liabilities" }] },
  { section: "Money", items: [{ id: "accounts", label: "Accounts" }] },
];

beforeEach(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  }
});

function renderPalette(props = {}) {
  return render(
    <OverlayHistory.Provider value={() => () => {}}>
      <CommandPalette
        open
        onClose={jest.fn()}
        navSections={navSections}
        activeNav="dashboard"
        onSelectPage={jest.fn()}
        onPrefetchPage={jest.fn()}
        {...props}
      />
    </OverlayHistory.Provider>
  );
}

describe("CommandPalette", () => {
  test("filters pages by keyword and navigates with ArrowDown + Enter", async () => {
    const user = userEvent.setup();
    const onSelectPage = jest.fn();
    const onClose = jest.fn();
    const onPrefetchPage = jest.fn();

    renderPalette({ onSelectPage, onClose, onPrefetchPage });

    const input = screen.getByRole("combobox", { name: "Jump to page or action" });
    expect(input).toHaveFocus();
    expect(screen.getByRole("option", { name: /Dashboard/ })).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{ArrowDown}{Enter}");
    expect(onPrefetchPage).toHaveBeenCalledWith("assets");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSelectPage).toHaveBeenCalledWith("assets");
  });

  test("filters using domain keywords and shows empty state when no match exists", async () => {
    const user = userEvent.setup();
    const onSelectPage = jest.fn();
    renderPalette({ onSelectPage });

    const input = screen.getByRole("combobox", { name: "Jump to page or action" });
    await user.type(input, "emi");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option", { name: /Liabilities/ })).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, "zzzz-no-match");
    expect(screen.getByText("No matching pages or actions.")).toBeInTheDocument();
  });

  test("invokes privacy blur and private view actions safely", async () => {
    const user = userEvent.setup();
    const onTogglePrivacyBlur = jest.fn();
    const onTogglePrivateView = jest.fn();
    const onClose = jest.fn();

    renderPalette({
      privacyBlur: false,
      onTogglePrivacyBlur,
      privateView: true,
      onTogglePrivateView,
      onClose,
    });

    await user.click(screen.getByRole("option", { name: /Blur currency amounts/ }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onTogglePrivacyBlur).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("option", { name: /Show financial details/ }));
    expect(onTogglePrivateView).toHaveBeenCalledTimes(1);
  });

  test("renders nothing when closed", () => {
    renderPalette({ open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

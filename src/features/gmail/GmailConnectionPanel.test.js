import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import GmailConnectionPanel from "./GmailConnectionPanel";
import { validateGmailEndpoint } from "./gmailClient";

jest.mock("./gmail.css", () => ({}));
jest.mock("../../design-system/components/checkbox.css", () => ({}));
jest.mock("../../design-system/components/controls.css", () => ({}));
jest.mock("../../design-system/components/modal.css", () => ({}));
jest.mock("../../design-system/components/finance.css", () => ({}));
jest.mock("../../design-system/components/financial-row.css", () => ({}));
jest.mock("../../workflow-ui/shared/workflow-ui.css", () => ({}));
jest.mock("../../design-system/Icon", () => () => null);

describe("GmailConnectionPanel", () => {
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

  beforeEach(() => {
    window.localStorage.clear();
  });

  test("validates HTTPS and localhost endpoints only", () => {
    expect(validateGmailEndpoint("https://sync.example.com/")).toBe("https://sync.example.com");
    expect(validateGmailEndpoint("http://localhost:8787")).toBe("http://localhost:8787");
    expect(validateGmailEndpoint("http://insecure.example.com")).toBeNull();
    expect(validateGmailEndpoint("https://user:pass@sync.example.com")).toBeNull();
    expect(validateGmailEndpoint("https://sync.example.com?token=1")).toBeNull();
  });

  test("stays disabled in Demo Mode with zero network calls", () => {
    const clientFactory = jest.fn();
    render(<GmailConnectionPanel isDemo clientFactory={clientFactory} />);
    expect(screen.getByText("Unavailable in Demo Mode")).toBeInTheDocument();
    expect(clientFactory).not.toHaveBeenCalled();
  });

  test("shows reconnect prompt on needs_reconnect and requires confirmation to disconnect", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem("wealthtracker.gmail.endpoint.v1", "http://localhost:8787");

    const mockClient = {
      getStatus: jest.fn().mockResolvedValue({
        status: "needs_reconnect",
        initialBackfillDays: 90,
        lastSyncAt: "2027-01-01T10:00:00.000Z",
        lastSuccessAt: "2026-12-31T10:00:00.000Z",
        schedule: { enabled: true, frequencyMinutes: 360, nextRunAt: "2027-01-01T16:00:00.000Z" },
        syncHistory: [
          {
            id: "run-1",
            mode: "history_expired_rescan",
            status: "succeeded",
            startedAt: "2026-12-31T10:00:00.000Z",
            messagesScanned: 4,
            duplicatesSkipped: 2,
            errorsCount: 0,
          },
        ],
      }),
      startOAuth: jest.fn(),
      syncNow: jest.fn(),
      updateSchedule: jest.fn(),
      disconnect: jest.fn().mockResolvedValue({ status: "disconnected", purgedDocs: 5, purgedLedgerRows: 3 }),
    };

    const onAfterDisconnect = jest.fn();
    render(
      <GmailConnectionPanel
        authUser={{ uid: "u1", getIdToken: async () => "fake-token" }}
        clientFactory={() => mockClient}
        onAfterDisconnect={onAfterDisconnect}
      />
    );

    await waitFor(() => expect(screen.getByText("Reconnect required")).toBeInTheDocument());
    expect(screen.getByText("History expired · rescan")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Disconnect" }));
    const confirmBtn = screen.getByRole("button", { name: "Disconnect and delete" });
    expect(confirmBtn).toBeDisabled();

    await user.click(screen.getByRole("checkbox"));
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);

    await waitFor(() => expect(mockClient.disconnect).toHaveBeenCalledTimes(1));
    expect(onAfterDisconnect).toHaveBeenCalledWith({ status: "disconnected", purgedDocs: 5, purgedLedgerRows: 3 });
  });
});

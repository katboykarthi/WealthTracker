import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { HoldToDeleteButton } from "./HoldToDeleteButton";

jest.mock("./controls.css", () => ({}));
jest.mock("../motion/motion.css", () => ({}));
jest.mock("../Icon", () => () => null);

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("HoldToDeleteButton", () => {
  test("cancels pending hold deletion when focus blurs", () => {
    const onConfirm = jest.fn();
    render(<HoldToDeleteButton onConfirm={onConfirm}>Hold 1.2s</HoldToDeleteButton>);
    const button = screen.getByRole("button", { name: "Hold 1.2s" });

    fireEvent.pointerDown(button, { button: 0 });
    expect(button).toHaveAttribute("data-holding", "true");

    act(() => jest.advanceTimersByTime(600));
    fireEvent.blur(button);
    expect(button).toHaveAttribute("data-holding", "false");

    act(() => jest.advanceTimersByTime(1000));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test("confirms after holding 1.2s or via keyboard activation", () => {
    const onConfirm = jest.fn();
    render(<HoldToDeleteButton onConfirm={onConfirm}>Hold 1.2s</HoldToDeleteButton>);
    const button = screen.getByRole("button", { name: "Hold 1.2s" });

    fireEvent.pointerDown(button, { button: 0 });
    act(() => jest.advanceTimersByTime(1200));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(button, { detail: 0 });
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });
});

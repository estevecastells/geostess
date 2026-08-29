import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OfflineStatus } from "./OfflineStatus";

const { registerSWMock, updateSWMock, callbacks } = vi.hoisted(() => ({
  registerSWMock: vi.fn(),
  updateSWMock: vi.fn(),
  callbacks: { current: null as null | Record<string, (...args: unknown[]) => unknown> },
}));

vi.mock("virtual:pwa-register", () => ({
  registerSW: (options: Record<string, (...args: unknown[]) => unknown>) => {
    callbacks.current = options;
    registerSWMock(options);
    return updateSWMock;
  },
}));

function setOnline(value: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value });
}

describe("OfflineStatus", () => {
  beforeEach(() => {
    setOnline(true);
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { controller: null, ready: Promise.resolve({}) },
    });
  });

  it("registers the service worker and reports readiness", async () => {
    render(<OfflineStatus />);
    expect(screen.getByRole("status")).toHaveTextContent("Preparing offline play");
    expect(registerSWMock).toHaveBeenCalledWith(expect.objectContaining({ immediate: true }));

    await act(async () => {
      callbacks.current?.onOfflineReady();
    });
    expect(screen.getByRole("status")).toHaveTextContent("Offline play ready");
  });

  it("switches immediately to the offline-ready label", () => {
    render(<OfflineStatus />);
    setOnline(false);
    act(() => window.dispatchEvent(new Event("offline")));
    expect(screen.getByRole("status")).toHaveTextContent("Offline · Ready to play");

    setOnline(true);
    act(() => window.dispatchEvent(new Event("online")));
    expect(screen.getByRole("status")).toHaveTextContent("Preparing offline play");
  });

  it("activates an available update and recognizes an existing controller", async () => {
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { controller: {}, ready: Promise.resolve({}) },
    });
    render(<OfflineStatus />);
    expect(screen.getByRole("status")).toHaveTextContent("Offline play ready");

    await act(async () => {
      callbacks.current?.onNeedRefresh();
    });
    expect(updateSWMock).toHaveBeenCalledWith(true);
  });

  it("marks offline support ready after registration resolves", async () => {
    render(<OfflineStatus />);
    await act(async () => {
      await callbacks.current?.onRegisteredSW("/sw.js", {});
    });
    expect(screen.getByRole("status")).toHaveTextContent("Offline play ready");
  });

  it("dismisses the online badge after four seconds but keeps the offline badge", () => {
    vi.useFakeTimers();
    const first = render(<OfflineStatus />);
    act(() => vi.advanceTimersByTime(4000));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    first.unmount();
    setOnline(false);
    render(<OfflineStatus />);
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole("status")).toBeInTheDocument();
    vi.useRealTimers();
  });
});

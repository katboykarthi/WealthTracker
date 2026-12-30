import {
  DEFAULT_AI_MODEL,
  __resetAppCheckForTests,
  askAssistant,
  ensureAppCheck,
  getConfiguredModel,
  isValidModelId,
  mapAssistantError,
} from "./assistantClient";

jest.mock("../../firebase", () => ({
  app: { name: "mock-app" },
  isFirebaseConfigured: true,
}));

describe("assistantClient", () => {
  beforeEach(() => {
    __resetAppCheckForTests();
    Object.defineProperty(global.navigator, "onLine", { value: true, configurable: true });
  });

  test("defaults to gemini-3.5-flash-lite and validates custom model IDs", () => {
    expect(DEFAULT_AI_MODEL).toBe("gemini-3.5-flash-lite");
    expect(getConfiguredModel({})).toBe("gemini-3.5-flash-lite");
    expect(getConfiguredModel({ REACT_APP_FIREBASE_AI_MODEL: "gemini-3.1-flash-lite" })).toBe("gemini-3.1-flash-lite");
    expect(getConfiguredModel({ REACT_APP_FIREBASE_AI_MODEL: "BAD MODEL!" })).toBe("gemini-3.5-flash-lite");
    expect(isValidModelId("gemini-3.5-flash-lite")).toBe(true);
    expect(isValidModelId("bad model/id")).toBe(false);
  });

  test("refuses to initialize AI without App Check site key", async () => {
    await expect(ensureAppCheck({})).rejects.toMatchObject({ code: "app-check-missing" });
    await expect(
      askAssistant({ summary: { scope: "aggregate_only_no_pii" }, question: "Explain", env: {} })
    ).rejects.toMatchObject({ code: "app-check-missing" });
  });

  test("blocks requests when offline and maps quota/app-check/API errors cleanly", async () => {
    Object.defineProperty(global.navigator, "onLine", { value: false, configurable: true });
    await expect(
      askAssistant({
        summary: { scope: "aggregate_only_no_pii" },
        question: "Explain",
        env: { REACT_APP_FIREBASE_APPCHECK_SITE_KEY: "test-site-key" },
      })
    ).rejects.toMatchObject({ code: "offline" });
    expect(mapAssistantError(new Error("fail"))).toMatch(/offline/i);

    Object.defineProperty(global.navigator, "onLine", { value: true, configurable: true });
    expect(mapAssistantError({ code: "resource-exhausted" })).toMatch(/quota/i);
    expect(mapAssistantError({ customErrorData: { status: 429 } })).toMatch(/quota/i);
    expect(mapAssistantError({ code: "app-check/error" })).toMatch(/App Check/i);
    expect(mapAssistantError({ code: "failed-precondition" })).toMatch(/not enabled/i);
  });
});

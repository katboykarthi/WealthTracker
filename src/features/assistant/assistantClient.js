import { app, isFirebaseConfigured } from "../../firebase";

export const DEFAULT_AI_MODEL = "gemini-3.5-flash-lite";
export const PRESET_AI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
];

const MODEL_ID_PATTERN = /^[a-z0-9][a-z0-9.-]{2,63}$/;
const SYSTEM_INSTRUCTION = [
  "You are a read-only personal finance explainer for WealthTracker.",
  "All calculations are already done by app code and provided as rounded aggregate totals and percentages.",
  "Explain patterns clearly and concisely in plain English. Never invent numbers, account names, or transactions.",
  "Never ask the user for account numbers, passwords, PAN, Aadhaar, email addresses, or personal identifiers.",
  "Never claim to execute trades, update records, or give personalized financial, tax, or investment advice.",
  "Remind the user briefly when discussing allocation or debt that explanations are educational only.",
].join(" ");

let appCheckInstance = null;

export function getConfiguredModel(env = process.env) {
  const raw = String(env.REACT_APP_FIREBASE_AI_MODEL || "").trim();
  return MODEL_ID_PATTERN.test(raw) ? raw : DEFAULT_AI_MODEL;
}

export function isValidModelId(model) {
  return typeof model === "string" && MODEL_ID_PATTERN.test(model.trim());
}

export function getAppCheckConfig(env = process.env) {
  const siteKey = String(env.REACT_APP_FIREBASE_APPCHECK_SITE_KEY || "").trim();
  const provider = String(env.REACT_APP_FIREBASE_APPCHECK_PROVIDER || "v3").trim().toLowerCase() === "enterprise"
    ? "enterprise" : "v3";
  return { siteKey, provider, configured: Boolean(siteKey) };
}

export function mapAssistantError(error) {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();
  const status = Number(error?.customErrorData?.status || error?.status || 0);

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "You are offline. Reconnect to ask the AI assistant.";
  }
  if (code.includes("resource-exhausted") || status === 429 || message.includes("quota") || message.includes("rate limit")) {
    return "AI quota or rate limit reached. Please wait and try again later.";
  }
  if (code.includes("app-check") || message.includes("app check") || status === 401 || status === 403) {
    return "App Check verification failed or is not enforced for this origin. Check Firebase Console → App Check.";
  }
  if (code.includes("failed-precondition") || message.includes("not enabled") || message.includes("api has not been used")) {
    return "Firebase AI Logic is not enabled for this project yet. Enable the Gemini Developer API in Firebase Console.";
  }
  if (code.includes("not-found") || status === 404 || message.includes("model")) {
    return "The selected Gemini model is unavailable. Try gemini-3.5-flash-lite or another configured model.";
  }
  if (code.includes("abort") || message.includes("timeout")) {
    return "The AI request timed out. Please try again.";
  }
  return "The AI assistant could not respond right now. No financial data was modified.";
}

export async function ensureAppCheck(env = process.env) {
  const { siteKey, provider, configured } = getAppCheckConfig(env);
  if (!isFirebaseConfigured || !app) {
    throw Object.assign(Error("Firebase is not configured."), { code: "ai-unconfigured" });
  }
  if (!configured) {
    throw Object.assign(
      Error("App Check site key is missing. Set REACT_APP_FIREBASE_APPCHECK_SITE_KEY before enabling AI."),
      { code: "app-check-missing" }
    );
  }
  if (appCheckInstance) return appCheckInstance;
  const appCheckSdk = await import("firebase/app-check");
  const attestation = provider === "enterprise"
    ? new appCheckSdk.ReCaptchaEnterpriseProvider(siteKey)
    : new appCheckSdk.ReCaptchaV3Provider(siteKey);
  appCheckInstance = appCheckSdk.initializeAppCheck(app, {
    provider: attestation,
    isTokenAutoRefreshEnabled: true,
  });
  return appCheckInstance;
}

export async function askAssistant({ summary, question, model, env = process.env }) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw Object.assign(Error("Offline"), { code: "offline" });
  }
  const selectedModel = String(model || getConfiguredModel(env)).trim();
  if (!isValidModelId(selectedModel)) {
    throw Object.assign(Error("Invalid model ID."), { code: "invalid-model" });
  }
  const safeQuestion = String(question || "").trim().slice(0, 400);
  if (!safeQuestion) {
    throw Object.assign(Error("Enter a question first."), { code: "empty-question" });
  }

  // Enforce App Check before initializing or calling Firebase AI Logic.
  await ensureAppCheck(env);

  const { getAI, getGenerativeModel, GoogleAIBackend } = await import("firebase/ai");
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const generativeModel = getGenerativeModel(ai, {
    model: selectedModel,
    systemInstruction: SYSTEM_INSTRUCTION,
  });

  const prompt = [
    "Pre-calculated rounded aggregate snapshot (JSON, no personal identifiers):",
    JSON.stringify(summary),
    "",
    "User question:",
    safeQuestion,
  ].join("\n");

  const result = await generativeModel.generateContent(prompt);
  const text = result?.response?.text?.();
  if (typeof text !== "string" || !text.trim()) {
    throw Object.assign(Error("Empty response from AI model."), { code: "empty-response" });
  }
  return { text: text.trim(), model: selectedModel };
}

export function __resetAppCheckForTests() {
  appCheckInstance = null;
}

import ThemePicker from "../settings/appearance/ThemePicker";
import { Wrapped2026 } from "./Wrapped2026";
import { SAMPLE_WRAPPED_2026 } from "./sampleWrappedData";
import "./wrapped.css";

// Development-only preview ready to mount at #wrapped-2026 once coordinated with Codex in src/main.jsx.
export default function Wrapped2026Preview() {
  return (
    <main className="wt-wrapped-preview-page">
      <header className="wt-wrapped-preview-head">
        <h1>2026 Wrapped preview (synthetic data)</h1>
        <ThemePicker />
      </header>
      <Wrapped2026 summary={SAMPLE_WRAPPED_2026} year={2026} />
    </main>
  );
}

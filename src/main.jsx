import { createRoot } from "react-dom/client";
import App from "./App";
import ShellStatus from "./features/navigation/ShellStatus";
import { ThemeProvider } from "./design-system/theme/ThemeProvider";
import "./styles/variables.css";
import "./styles/globals.css";

export function mountApp(container = document.getElementById("root")) {
  if (!container) return;
  const root = createRoot(container);
  root.render(<ThemeProvider><ShellStatus><App /></ShellStatus></ThemeProvider>);
}

export default mountApp;

import { createRoot } from "react-dom/client";
import App from "./App";
import ShellStatus from "./features/navigation/ShellStatus";
import { ThemeProvider } from "./design-system/theme/ThemeProvider";
import "./styles/variables.css";
import "./styles/globals.css";

export function mountApp(container = document.getElementById("root")) {
  if (!container) return;
  const root = createRoot(container);
  if (process.env.NODE_ENV === "development" && window.location.hash === "#wrapped-2026") {
    import("./features/wrapped/Wrapped2026Preview").then(({ default: Preview }) => {
      root.render(<ThemeProvider><Preview /></ThemeProvider>);
    });
    return;
  }
  if (process.env.NODE_ENV === "development" && window.location.hash === "#account-review") {
    import("./features/accounts/AccountPreview").then(({ default: AccountPreview }) => {
      root.render(<ThemeProvider><AccountPreview /></ThemeProvider>);
    });
    return;
  }
  if (process.env.NODE_ENV === "development" && window.location.hash === "#design-system") {
    import("./design-system/Showcase").then(({ default: Showcase }) => {
      root.render(<ThemeProvider><Showcase /></ThemeProvider>);
    });
    return;
  }
  root.render(<ThemeProvider><ShellStatus><App /></ShellStatus></ThemeProvider>);
}

export default mountApp;

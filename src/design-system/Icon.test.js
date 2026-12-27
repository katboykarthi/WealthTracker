import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";

const iconSource = fs.readFileSync(path.join(__dirname, "Icon.jsx"), "utf8");
for (const match of iconSource.matchAll(/from "(@material-symbols\/svg-400\/rounded\/[^"]+\.svg)"/g)) {
  const spec = match[1];
  jest.doMock(spec, () => `data:image/svg+xml,${path.basename(spec)}`);
}
const Icon = require("./Icon").default;

let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

test("Icon renders known symbols and falls back safely to help for unknown or missing names", () => {
  act(() => root.render(<Icon name="wallet" size={20} />));
  const known = container.querySelector("span");
  expect(known.getAttribute("aria-hidden")).toBe("true");
  expect(known.style.width).toBe("20px");
  expect(known.style.mask).toContain("account_balance_wallet.svg");
  expect(known.style.forcedColorAdjust).toBe("none");

  expect(() => act(() => root.render(<Icon name="nonexistent-icon" />))).not.toThrow();
  expect(container.querySelector("span").style.mask).toContain("help.svg");

  expect(() => act(() => root.render(<Icon name={undefined} />))).not.toThrow();
  expect(container.querySelector("span").style.mask).toContain("help.svg");
});

test.each(["constructor", "__proto__", "toString", null, {}])(
  "Icon uses help for invalid filled symbol %p",
  name => {
    act(() => root.render(<Icon name={name} filled />));
    expect(container.querySelector("span").style.mask).toContain("help.svg");
  }
);

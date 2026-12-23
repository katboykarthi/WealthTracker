import overview from "@material-symbols/svg-400/rounded/dashboard.svg";
import overviewFilled from "@material-symbols/svg-400/rounded/dashboard-fill.svg";
import wealth from "@material-symbols/svg-400/rounded/account_balance.svg";
import wealthFilled from "@material-symbols/svg-400/rounded/account_balance-fill.svg";
import money from "@material-symbols/svg-400/rounded/swap_horiz.svg";
import moneyFilled from "@material-symbols/svg-400/rounded/swap_horiz-fill.svg";
import plan from "@material-symbols/svg-400/rounded/track_changes.svg";
import planFilled from "@material-symbols/svg-400/rounded/track_changes-fill.svg";
import tools from "@material-symbols/svg-400/rounded/build.svg";
import toolsFilled from "@material-symbols/svg-400/rounded/build-fill.svg";
import palette from "@material-symbols/svg-400/rounded/palette.svg";
import menu from "@material-symbols/svg-400/rounded/menu.svg";
import logout from "@material-symbols/svg-400/rounded/logout.svg";

const symbols = { overview, wealth, money, plan, tools, palette, menu, logout };
const filledSymbols = {
  overview: overviewFilled,
  wealth: wealthFilled,
  money: moneyFilled,
  plan: planFilled,
  tools: toolsFilled,
};

// Icons inherit color. The surrounding control supplies the accessible name.
export default function Icon({ name, filled = false, size = 24 }) {
  const src = (filled && filledSymbols[name]) || symbols[name];
  const mask = `url("${src.replace(/"/g, "%22")}") center / contain no-repeat`;
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block", flexShrink: 0, width: size, height: size,
        backgroundColor: "currentColor", mask, WebkitMask: mask, verticalAlign: "middle",
      }}
    />
  );
}

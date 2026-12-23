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

import close from "@material-symbols/svg-400/rounded/close.svg";
import check from "@material-symbols/svg-400/rounded/check.svg";
import system from "@material-symbols/svg-400/rounded/brightness_auto.svg";
import light from "@material-symbols/svg-400/rounded/light_mode.svg";
import dark from "@material-symbols/svg-400/rounded/dark_mode.svg";
import amoled from "@material-symbols/svg-400/rounded/contrast.svg";
import image from "@material-symbols/svg-400/rounded/image.svg";
import type from "@material-symbols/svg-400/rounded/format_size.svg";
import reset from "@material-symbols/svg-400/rounded/restart_alt.svg";
import income from "@material-symbols/svg-400/rounded/south_west.svg";
import expense from "@material-symbols/svg-400/rounded/north_east.svg";
import up from "@material-symbols/svg-400/rounded/trending_up.svg";
import down from "@material-symbols/svg-400/rounded/trending_down.svg";
import add from "@material-symbols/svg-400/rounded/add.svg";
import snapshot from "@material-symbols/svg-400/rounded/photo_camera.svg";
import wallet from "@material-symbols/svg-400/rounded/account_balance_wallet.svg";
import card from "@material-symbols/svg-400/rounded/credit_card.svg";
import savings from "@material-symbols/svg-400/rounded/savings.svg";
import timeline from "@material-symbols/svg-400/rounded/timeline.svg";
import target from "@material-symbols/svg-400/rounded/flag.svg";

import upload from "@material-symbols/svg-400/rounded/upload_file.svg";
import history from "@material-symbols/svg-400/rounded/history.svg";

const symbols = {
  overview, wealth, money, plan, tools, palette, menu, logout, close, check,
  system, light, dark, amoled, image, type, reset, income, expense, up, down, add, snapshot,
  wallet, card, savings, timeline, target, upload, history,
};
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

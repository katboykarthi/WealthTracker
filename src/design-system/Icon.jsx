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
import expand from "@material-symbols/svg-400/rounded/arrow_drop_down.svg";
import filter from "@material-symbols/svg-400/rounded/filter_list.svg";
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

import edit from "@material-symbols/svg-400/rounded/edit.svg";
import remove from "@material-symbols/svg-400/rounded/delete.svg";
import search from "@material-symbols/svg-400/rounded/search.svg";
import calendar from "@material-symbols/svg-400/rounded/calendar_month.svg";
import home from "@material-symbols/svg-400/rounded/home.svg";
import metal from "@material-symbols/svg-400/rounded/diamond.svg";
import bonds from "@material-symbols/svg-400/rounded/contract.svg";
import coin from "@material-symbols/svg-400/rounded/currency_bitcoin.svg";
import shield from "@material-symbols/svg-400/rounded/shield.svg";
import box from "@material-symbols/svg-400/rounded/inventory_2.svg";
import warning from "@material-symbols/svg-400/rounded/warning.svg";
import error from "@material-symbols/svg-400/rounded/error.svg";
import info from "@material-symbols/svg-400/rounded/info.svg";
import offline from "@material-symbols/svg-400/rounded/cloud_off.svg";
import sync from "@material-symbols/svg-400/rounded/sync.svg";
import undo from "@material-symbols/svg-400/rounded/undo.svg";
import archive from "@material-symbols/svg-400/rounded/archive.svg";
import unarchive from "@material-symbols/svg-400/rounded/unarchive.svg";
import link from "@material-symbols/svg-400/rounded/link.svg";
import unlink from "@material-symbols/svg-400/rounded/link_off.svg";
import download from "@material-symbols/svg-400/rounded/download.svg";
import restore from "@material-symbols/svg-400/rounded/settings_backup_restore.svg";
import checkCircle from "@material-symbols/svg-400/rounded/check_circle.svg";
import cancel from "@material-symbols/svg-400/rounded/cancel.svg";
import pending from "@material-symbols/svg-400/rounded/schedule.svg";
import category from "@material-symbols/svg-400/rounded/category.svg";
import payments from "@material-symbols/svg-400/rounded/payments.svg";
import receipt from "@material-symbols/svg-400/rounded/receipt_long.svg";
import more from "@material-symbols/svg-400/rounded/more_vert.svg";
import arrowForward from "@material-symbols/svg-400/rounded/arrow_forward.svg";
import description from "@material-symbols/svg-400/rounded/description.svg";
import lock from "@material-symbols/svg-400/rounded/lock.svg";
import verified from "@material-symbols/svg-400/rounded/verified_user.svg";
import compare from "@material-symbols/svg-400/rounded/compare_arrows.svg";
import help from "@material-symbols/svg-400/rounded/help.svg";
import visibility from "@material-symbols/svg-400/rounded/visibility.svg";
import visibilityOff from "@material-symbols/svg-400/rounded/visibility_off.svg";
import refresh from "@material-symbols/svg-400/rounded/refresh.svg";
import pixelLive from "@material-symbols/svg-400/rounded/gradient.svg";
import marketGrid from "@material-symbols/svg-400/rounded/grid_view.svg";
import matte from "@material-symbols/svg-400/rounded/layers.svg";

const symbols = {
  edit, remove, search, calendar, home, metal, bonds, coin, shield, box,
  overview, wealth, money, plan, tools, palette, menu, expand, filter, logout, close, check,
  system, light, dark, amoled, image, type, reset, income, expense, up, down, add, snapshot,
  wallet, card, savings, timeline, target, upload, history,
  warning, error, info, offline, sync, undo, archive, unarchive, link, unlink, download, restore,
  checkCircle, cancel, pending, category, payments, receipt, more, arrowForward, description,
  lock, verified, compare, help, visibility, visibilityOff, refresh, pixelLive, marketGrid, matte,
};
const filledSymbols = {
  overview: overviewFilled,
  wealth: wealthFilled,
  money: moneyFilled,
  plan: planFilled,
  tools: toolsFilled,
};

// Keep the mask painted while inheriting the control's high-contrast foreground.
const maskAdjustment = typeof CSS !== "undefined" && CSS.supports?.("forced-color-adjust", "preserve-parent-color")
  ? "preserve-parent-color" : "none";

// Icons inherit color. The surrounding control supplies the accessible name.
export default function Icon({ name, filled = false, size = 24 }) {
  const symbol = typeof name === "string" && ((filled && filledSymbols[name]) || symbols[name]);
  const src = typeof symbol === "string" ? symbol : help;
  const mask = `url("${src.replace(/"/g, "%22")}") center / contain no-repeat`;
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block", flexShrink: 0, width: size, height: size,
        backgroundColor: "currentColor", mask, WebkitMask: mask, verticalAlign: "middle",
        forcedColorAdjust: maskAdjustment,
      }}
    />
  );
}

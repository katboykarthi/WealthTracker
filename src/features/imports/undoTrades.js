import { linkCandidates } from "../goals/progress";
import { withTradeCash } from "../accounts/tradeCash";
import { removeBrokerBatch } from "../wealth/trades";

export function undoTrades(assets, goals, book, batchId, operation) {
  const changes = new Map();
  for (const stock of assets) {
    if (!stock.trades?.some(row => row.broker?.batchId === batchId)) continue;
    const after = removeBrokerBatch(stock, batchId);
    if (!after && goals.some(goal => linkCandidates(goal, assets).includes(stock))) {
      throw Error("Unlink " + stock.name + " from its goal before removing the holding.");
    }
    changes.set(stock, after);
  }
  if (!changes.size) throw Error("This import is no longer available.");
  return withTradeCash({ undoTrades: batchId, reverseTrades: operation, changes, additions: [],
    reviewedAssets: assets, reviewedGoals: goals }, book, {});
}

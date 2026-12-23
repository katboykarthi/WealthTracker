import { useCallback } from "react";
import { useWealth } from "../features/wealth/useWealth";
import { linkedAsset } from "../features/goals/progress";
import { ASSET_TYPES } from "../constants";

export function useTrackerActions({
  assets,
  liabilities,
  currency = "INR",
  setAssets,
  setLiabilities,
  setIncomes,
  setExpenses,
  setGoals,
  setSnapshots,
  setActiveNav,
  setAssetComposerRequest,
  pushToast,
}) {
  const wealth = useWealth(assets, liabilities, currency);
  const addAsset = useCallback((asset) => {
    setAssets((prev) => [...prev, asset]);
  }, [setAssets]);

  const updateAsset = useCallback((updatedAsset) => {
    setAssets((prev) => prev.map((asset) => (asset.id === updatedAsset.id ? updatedAsset : asset)));
    pushToast("Asset updated successfully", "success");
  }, [setAssets, pushToast]);

  const deleteAsset = useCallback((id) => {
    setAssets((prev) => prev.filter((asset) => asset.id !== id));
    setGoals(previous => {
      let changed = false;
      const next = previous.map(goal => {
        if (linkedAsset(goal, assets)?.id !== id) return goal;
        changed = true;
        return { ...goal, linkedAssetDeleted: true };
      });
      return changed ? next : previous;
    });
  }, [assets, setAssets, setGoals]);

  const addLiability = useCallback((liability) => {
    setLiabilities((prev) => [...prev, liability]);
  }, [setLiabilities]);

  const updateLiability = useCallback((updatedLiability) => {
    setLiabilities((prev) => prev.map((liability) => (liability.id === updatedLiability.id ? updatedLiability : liability)));
    pushToast("Liability updated successfully", "success");
  }, [setLiabilities, pushToast]);

  const deleteLiability = useCallback((id) => {
    setLiabilities((prev) => prev.filter((liability) => liability.id !== id));
  }, [setLiabilities]);

  const addIncome = useCallback((income) => {
    setIncomes((prev) => [...prev, income]);
  }, [setIncomes]);

  const updateIncome = useCallback((updatedIncome) => {
    setIncomes((prev) => prev.map((income) => (income.id === updatedIncome.id ? updatedIncome : income)));
    pushToast("Income updated successfully", "success");
  }, [setIncomes, pushToast]);

  const deleteIncome = useCallback((id) => {
    setIncomes((prev) => prev.filter((income) => income.id !== id));
  }, [setIncomes]);

  const addExpense = useCallback((expense) => {
    setExpenses((prev) => [...prev, expense]);
  }, [setExpenses]);

  const updateExpense = useCallback((updatedExpense) => {
    setExpenses((prev) => prev.map((expense) => (expense.id === updatedExpense.id ? updatedExpense : expense)));
    pushToast("Expense updated successfully", "success");
  }, [setExpenses, pushToast]);

  const deleteExpense = useCallback((id) => {
    setExpenses((prev) => prev.filter((expense) => expense.id !== id));
  }, [setExpenses]);

  const importStatement = useCallback(({ incomeEntries, expenseEntries }) => {
    if (incomeEntries.length) setIncomes(prev => [...prev, ...incomeEntries]);
    if (expenseEntries.length) setExpenses(prev => [...prev, ...expenseEntries]);
  }, [setIncomes, setExpenses]);

  const undoStatement = useCallback(batchId => {
    if (!batchId) return;
    const removeBatch = rows => {
      const remaining = rows.filter(row => row.statement?.batchId !== batchId);
      return remaining.length === rows.length ? rows : remaining;
    };
    setIncomes(removeBatch);
    setExpenses(removeBatch);
  }, [setIncomes, setExpenses]);

  const importAssetHoldings = useCallback(({ changes, additions }) => {
    setAssets(previous => [...previous.map(asset => changes.get(asset) ?? asset), ...additions]);
  }, [setAssets]);

  const takeSnapshot = useCallback((navigateToNetWorth = false) => {
    if (wealth.netWorth === null) {
      pushToast("Check asset and liability amounts before taking a snapshot.", "error");
      return;
    }
    const now = new Date();
    const today = now.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" });
    setSnapshots((prev) => [
      ...prev,
      {
        id: `snapshot-${now.getTime()}`,
        timestamp: now.toISOString(),
        date: today,
        value: wealth.netWorth,
        currency: wealth.currency,
        excluded: wealth.excluded,
        estimatedCount: wealth.estimatedCount,
        reviewCount: wealth.reviewCount,
      },
    ]);
    if (navigateToNetWorth) {
      setActiveNav("networth");
    }
    pushToast("Snapshot saved.", "success");
  }, [wealth, setSnapshots, setActiveNav, pushToast]);

  const openAssetComposer = useCallback((typeId = "stocks") => {
    const resolvedTypeId = ASSET_TYPES.some((type) => type.id === typeId) ? typeId : "stocks";
    setAssetComposerRequest({ token: Date.now(), typeId: resolvedTypeId });
    setActiveNav("assets");
  }, [setAssetComposerRequest, setActiveNav]);

  return {
    wealth,
    addAsset,
    updateAsset,
    deleteAsset,
    addLiability,
    updateLiability,
    deleteLiability,
    addIncome,
    updateIncome,
    deleteIncome,
    addExpense,
    updateExpense,
    deleteExpense,
    importStatement,
    undoStatement,
    importAssetHoldings,
    takeSnapshot,
    openAssetComposer,
  };
}

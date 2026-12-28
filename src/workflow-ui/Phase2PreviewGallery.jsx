import { useState } from "react";
import ThemePicker from "../features/settings/appearance/ThemePicker";
import {
  AccountOptionsOverlapPanel,
  BulkSelectionActionBar,
  CategorizationRulesPanel,
  CategoryBudgetPanel,
  CategoryManagerPanel,
  DepositAndSipPanel,
  HealthAndGoalAssumptionsPanel,
  HistoricalSnapshotBackfillForm,
  HoldingsGroupPanel,
  LoanPaymentMatchPanel,
  QuickActionsBar,
  RecurringSchedulePanel,
  SpendingDrilldownPanel,
  UnifiedActivityPanel,
} from "./index";
import {
  P2_ACTIVITY_ROWS,
  P2_BUDGET_DRILLDOWN,
  P2_BUDGET_OVERALL,
  P2_CASH_ASSETS,
  P2_CATEGORIES,
  P2_CATEGORY_BUDGETS,
  P2_DEBTS,
  P2_DEPOSITS,
  P2_GOALS,
  P2_HEALTH,
  P2_HOLDING_GROUPS,
  P2_OVERLAP_ACCOUNTS,
  P2_RECEIVABLES,
  P2_RECURRING,
  P2_RULES,
  P2_RULE_PREVIEW,
  P2_SIP_PLAN,
} from "./fixtures/phase2Fixtures";
import "./preview.css";

// Development/QA-only gallery using 100% synthetic data. Zero Firebase, math or network calls.
export default function Phase2PreviewGallery() {
  const [catKind, setCatKind] = useState("expense");
  const [catDraft, setCatDraft] = useState("");
  const [ruleDraft, setRuleDraft] = useState({ pattern: "Fresh Market", direction: "expense", categoryId: "cat-groceries" });
  const [showDrilldown, setShowDrilldown] = useState(true);
  const [backfillDraft, setBackfillDraft] = useState({ date: "2025-12-31", currency: "INR", assets: "1450000.00", liabilities: "", liabilitiesUnknown: true, source: "Annual statement PDF" });
  const [activityFilters, setActivityFilters] = useState({ query: "", kind: "all", period: "2026-12" });

  return (
    <main className="wt-p1-gallery">
      <header className="wt-p1-header">
        <div>
          <h1>WealthTracker V2 — Phase 2 (P1) UI Preview</h1>
          <span className="wt-caption">Synthetic fixtures only. Zero network requests or persistence.</span>
        </div>
        <ThemePicker />
      </header>

      <section className="wt-p1-section" id="p2-activity">
        <h2>01, 05 &amp; 11. Quick Actions, Unified Activity &amp; Spending Drill-down</h2>
        <QuickActionsBar
          returnLabel="Returns to Overview after saving"
          actions={[
            { id: "expense", label: "Log expense", icon: "expense" },
            { id: "income", label: "Log income", icon: "income" },
            { id: "transfer", label: "Transfer", icon: "compare" },
            { id: "import", label: "Import statement", icon: "upload" },
            { id: "link_unassigned", label: "Link unassigned", icon: "link", badge: 3 },
          ]}
          onAction={() => {}}
        />
        <UnifiedActivityPanel
          rows={P2_ACTIVITY_ROWS}
          totalRecords={3}
          filters={activityFilters}
          periods={[{ id: "2026-12", label: "December 2026" }]}
          accounts={P2_OVERLAP_ACCOUNTS}
          categories={P2_CATEGORIES}
          activeChips={[{ id: "chip-dec", label: "December 2026" }]}
          totals={{ incomeLabel: "₹65,000.00", expenseLabel: "₹2,030.00", netLabel: "₹62,970.00", excludedTransfersLabel: "₹42,500.00" }}
          onChangeFilter={(k, v) => setActivityFilters(prev => ({ ...prev, [k]: v }))}
          onRemoveChip={() => {}}
          onClearFilters={() => setActivityFilters({ query: "", kind: "all", period: "2026-12" })}
          onExport={() => {}}
          onSelectRow={() => {}}
        />
        <SpendingDrilldownPanel
          periodLabel="December 2026"
          currency="INR"
          summary={{ totalLabel: "₹20,370.00", recurringLabel: "₹3,820.00", oneOffLabel: "₹16,550.00", refundsLabel: "₹350.00" }}
          categories={P2_CATEGORY_BUDGETS.slice(0, 3).map(c => ({ categoryId: c.categoryId, categoryName: c.categoryName, count: c.entryCount, percent: c.percent, amountLabel: c.spentLabel }))}
          selectedCategory={{
            categoryId: "cat-groceries",
            categoryName: "Groceries",
            totalLabel: "₹12,450.00",
            rows: P2_BUDGET_DRILLDOWN.entries.map(e => ({ ...e, recurrenceLabel: "One-off" })),
          }}
          majorExpenses={[{ id: "me-1", name: "Fresh Market Co.", date: "2026-12-22", categoryName: "Groceries", amountLabel: "₹1,850.00" }]}
          onSelectCategory={() => {}}
          onClearSelection={() => {}}
        />
      </section>

      <section className="wt-p1-section" id="p2-categories">
        <h2>07 &amp; 08. Categories &amp; Categorization Rules</h2>
        <CategoryManagerPanel
          activeKind={catKind}
          onSelectKind={setCatKind}
          categories={P2_CATEGORIES}
          draftName={catDraft}
          onChangeDraftName={setCatDraft}
          onCreateCategory={() => setCatDraft("")}
          onRenameCategory={() => {}}
          onArchiveToggle={() => {}}
          onRequestDelete={() => {}}
        />
        <CategorizationRulesPanel
          rules={P2_RULES}
          categories={P2_CATEGORIES}
          draft={ruleDraft}
          onChangeDraft={(k, v) => setRuleDraft(prev => ({ ...prev, [k]: v }))}
          onSaveRule={() => {}}
          onToggleRule={() => {}}
          onDeleteRule={() => {}}
          onPreviewMatches={() => {}}
          matchPreview={{ ...P2_RULE_PREVIEW, onToggleRow: () => {}, onApply: () => {}, onCancel: () => {} }}
        />
      </section>

      <section className="wt-p1-section" id="p2-budgets">
        <h2>09 &amp; 10. Category Budgets &amp; Recurring Schedules</h2>
        <CategoryBudgetPanel
          monthLabel="December 2026"
          currency="INR"
          overall={P2_BUDGET_OVERALL}
          categoryBudgets={P2_CATEGORY_BUDGETS}
          drilldown={showDrilldown ? P2_BUDGET_DRILLDOWN : null}
          onOpenDrilldown={() => setShowDrilldown(true)}
          onCloseDrilldown={() => setShowDrilldown(false)}
          onEditOverallLimit={() => {}}
          onEditCategoryLimit={() => {}}
          onCopyPreviousMonth={() => {}}
        />
        <RecurringSchedulePanel
          items={P2_RECURRING}
          pendingSummaryLabel="₹1,180.00 due"
          onCreateTemplate={() => {}}
          onConfirmPost={() => {}}
          onSkipOccurrence={() => {}}
          onStopTemplate={() => {}}
        />
      </section>

      <section className="wt-p1-section" id="p2-overlap">
        <h2>03. Account Options &amp; Net Worth Overlap</h2>
        <AccountOptionsOverlapPanel
          accounts={P2_OVERLAP_ACCOUNTS}
          cashAssets={P2_CASH_ASSETS}
          onToggleOption={() => {}}
          onMapCashAsset={() => {}}
        />
      </section>

      <section className="wt-p1-section" id="p2-portfolio">
        <h2>16, 17, 21, 22, 24 &amp; 29. Holdings Grouping, Bulk Actions, Deposits &amp; SIP</h2>
        <BulkSelectionActionBar
          selectedCount={2}
          blockedCount={1}
          onClear={() => {}}
          onBulkTag={() => {}}
          onBulkChangeClass={() => {}}
          onBulkDelete={() => {}}
        />
        <HoldingsGroupPanel
          groups={P2_HOLDING_GROUPS}
          onLogDividend={() => {}}
          onInspectLot={() => {}}
        />
        <DepositAndSipPanel
          deposits={P2_DEPOSITS}
          sipPlan={P2_SIP_PLAN}
          onRecordInstalment={() => {}}
          onEditSipPlan={() => {}}
        />
      </section>

      <section className="wt-p1-section" id="p2-debt-history">
        <h2>20, 26, 31, 32 &amp; 33. Loans, Receivables, Backfill, Health &amp; Goals</h2>
        <LoanPaymentMatchPanel
          debts={P2_DEBTS}
          receivables={P2_RECEIVABLES}
          onMatchPayment={() => {}}
          onRecordRepayment={() => {}}
        />
        <HistoricalSnapshotBackfillForm
          draft={backfillDraft}
          netPreviewLabel="₹14,50,000.00 (liabilities unknown)"
          sameDayWarning="A snapshot already exists on 2025-12-31. Both entries will remain visible with their source labels."
          onChangeField={(k, v) => setBackfillDraft(prev => ({ ...prev, [k]: v }))}
          onSubmit={() => {}}
          onCancel={() => {}}
        />
        <HealthAndGoalAssumptionsPanel
          health={P2_HEALTH}
          goals={P2_GOALS}
          onEditGoal={() => {}}
        />
      </section>
    </main>
  );
}

// Phase 1 UI presentation-only component exports (no persistence, math or network calls).
export { StatusPill } from "./shared/StatusPill";
export { StateNotice } from "./shared/StateNotice";
export { LoadingSkeleton, StateView } from "./shared/StateView";
export { MoneyValue, WorkflowDialogActions } from "./shared/MoneyValue";
export { ACCOUNT_TYPE_META, getAccountTypeMeta, formatAccountMeta } from "./shared/accountTypes";

export { AccountSelector } from "./accounts-preview/AccountSelector";
export { BalancePreviewCard } from "./accounts-preview/BalancePreviewCard";

export { TransactionEntryForm } from "./transactions/TransactionEntryForm";

export { AccountListPanel } from "./accounts/AccountListPanel";
export { AccountEditorForm } from "./accounts/AccountEditorForm";
export { AccountDetailPanel } from "./accounts/AccountDetailPanel";
export { BalanceAdjustmentDialog } from "./accounts/BalanceAdjustmentDialog";

export { TransferForm } from "./transfers/TransferForm";
export { TransferHistoryList } from "./transfers/TransferHistoryList";
export { TransferActionConfirmDialog } from "./transfers/TransferActionConfirmDialog";

export { BankStatementUploadPanel } from "./imports/BankStatementUploadPanel";
export { ImportRowReviewList } from "./imports/ImportRowReviewList";
export { ImportHistoryPanel, ImportUndoConfirmDialog } from "./imports/ImportHistoryPanel";
export { BrokerImportReviewPanel } from "./imports/BrokerImportReviewPanel";

export { AutoPriceConsentCard } from "./pricing-recovery/AutoPriceConsentCard";
export { HoldingQuoteCard } from "./pricing-recovery/HoldingQuoteCard";
export { BackupRestoreReviewPanel } from "./pricing-recovery/BackupRestoreReviewPanel";
export { RecoveryStatusBanner } from "./pricing-recovery/RecoveryStatusBanner";

// Phase 2 (P1 daily use) presentation-only component exports
export { CategoryManagerPanel } from "./categories-rules/CategoryManagerPanel";
export { CategorizationRulesPanel } from "./categories-rules/CategorizationRulesPanel";
export { CategoryBudgetPanel } from "./budgets-recurrence/CategoryBudgetPanel";
export { RecurringSchedulePanel } from "./budgets-recurrence/RecurringSchedulePanel";
export { QuickActionsBar } from "./activity-insights/QuickActionsBar";
export { UnifiedActivityPanel } from "./activity-insights/UnifiedActivityPanel";
export { SpendingDrilldownPanel } from "./activity-insights/SpendingDrilldownPanel";
export { AccountOptionsOverlapPanel } from "./account-options/AccountOptionsOverlapPanel";
export { HoldingsGroupPanel } from "./portfolio-p1/HoldingsGroupPanel";
export { BulkSelectionActionBar } from "./portfolio-p1/BulkSelectionActionBar";
export { DepositAndSipPanel } from "./portfolio-p1/DepositAndSipPanel";
export { LoanPaymentMatchPanel } from "./debt-history-goals/LoanPaymentMatchPanel";
export { LoanExpenseReview } from "./debt-history-goals/LoanExpenseReview";
export { HistoricalSnapshotBackfillForm } from "./debt-history-goals/HistoricalSnapshotBackfillForm";
export { HealthAndGoalAssumptionsPanel } from "./debt-history-goals/HealthAndGoalAssumptionsPanel";

// Phase 3 (portfolio and history review) presentation-only component exports
export { CashOverlapComparison } from "./portfolio-review/CashOverlapComparison";
export { DividendReceiptsPanel } from "./portfolio-review/DividendReceiptsPanel";
export { HistoricalSnapshotReview } from "./portfolio-review/HistoricalSnapshotReview";

// Phase 4 (optional P2 planning & entry tools) presentation-only component exports
export { BatchActivityReviewPanel } from "./planning-tools/BatchActivityReviewPanel";
export { GeographyExposurePanel } from "./planning-tools/GeographyExposurePanel";
export { ScenarioEstimatePanel } from "./planning-tools/ScenarioEstimatePanel";
export { AssetTypeChooserPanel } from "./planning-tools/AssetTypeChooserPanel";

// Phase 5 (optional P2 specialist assets, preferences & help) presentation-only exports
export { LongTermSavingsCard } from "./specialist-assets/LongTermSavingsCard";
export { ValuationBasisPanel } from "./specialist-assets/ValuationBasisPanel";
export { PreferencesAndChannelsPanel } from "./specialist-assets/PreferencesAndChannelsPanel";
export { HelpAndInstallPanel } from "./specialist-assets/HelpAndInstallPanel";

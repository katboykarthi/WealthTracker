import { Button } from "../../design-system/components/Controls";
import { Modal } from "../../design-system/components/Modal";
import { formatBalance } from "../../utils/formatting";

export function valuationNotes({ currency, excluded, estimatedCount, reviewCount }) {
  const notes = [];
  if (excluded) notes.push(currency + " only · " + excluded +
    (excluded === 1 ? " record in another currency excluded." : " records in other currencies excluded."));
  if (estimatedCount) notes.push(estimatedCount + (estimatedCount === 1 ? " estimated deposit." : " estimated deposits."));
  if (reviewCount) notes.push(reviewCount + (reviewCount === 1
    ? " price is over 7 days old or undated." : " prices are over 7 days old or undated."));
  return notes.join(" ");
}

export function ValuationNotes({ wealth }) {
  const notes = valuationNotes(wealth);
  return <>
    {wealth.netWorth === null &&
      <div role="alert">Check missing, invalid or out-of-range asset and liability values before saving a snapshot.</div>}
    {notes && <span className="wt-caption">{notes}</span>}
  </>;
}

export function SnapshotDialog({ wealth, onSave, onDismiss }) {
  return (
    <Modal title="Save net worth snapshot?" onDismiss={onDismiss} actions={<>
      <Button variant="text" onClick={onDismiss}>Cancel</Button>
      <Button disabled={wealth.netWorth === null} onClick={() => { onSave(); onDismiss(); }}>Save snapshot</Button>
    </>}>
      Add {formatBalance(wealth.netWorth, wealth.currency)} to your net worth history for {wealth.day}.
      <ValuationNotes wealth={wealth} />
    </Modal>
  );
}

import { useId } from "react";
import Icon from "../../design-system/Icon";
import { Checkbox } from "../../design-system/components/Checkbox";
import { Button, SelectField } from "../../design-system/components/Controls";
import "./mapping-review.css";

// Presentation only: parsing, redaction, consent enforcement, AI calls and validation stay in Codex-owned modules.
export function ColumnMappingReview({
  headers = [],
  fields = [],
  mapping = {},
  suggestions = null,
  dateFormat = "",
  dateFormats = [],
  onChangeDateFormat,
  signConvention = "",
  signConventions = [],
  onChangeSignConvention,
  onChangeMapping,
  onRejectSuggestion,
  aiConsent = null,
  onChangeConsent,
  onRequestSuggestions,
  onDeclineAi,
}) {
  const mappingHeading = useId();
  const aiHeading = useId();
  const hasPreview = Boolean(aiConsent?.provider?.trim() && aiConsent?.redactedSample?.trim());
  const canRequest = hasPreview && Boolean(aiConsent?.consented) && !aiConsent?.busy;
  const headerOptions = headers.filter(header => typeof header === "string" && header.length > 0);

  return (
    <div className="wt-mapping-review">
      <section className="wt-mapping-section" aria-labelledby={mappingHeading}>
        <h3 id={mappingHeading}>Column mapping</h3>
        <p className="wt-mapping-note">
          Match each field to a column from your file. Local review stays available without external AI.
        </p>
        <div className="wt-mapping-list">
          {fields.map(field => {
            const suggestion = suggestions && Object.hasOwn(suggestions, field.id) ? suggestions[field.id] : null;
            const ambiguous = Boolean(suggestion?.ambiguous);
            const selected = mapping[field.id] ?? "";
            const reasonId = suggestion?.reason ? mappingHeading + "-" + field.id + "-reason" : undefined;
            return (
              <div key={field.id} className="wt-mapping-row" data-ambiguous={ambiguous}>
                <SelectField
                  label={field.label + (field.required ? " (required)" : "")}
                  value={selected}
                  aria-describedby={reasonId}
                  onChange={event => onChangeMapping?.(field.id, event.target.value)}
                >
                  <option value="">Unmapped</option>
                  {headerOptions.map((header, index) => (
                    <option key={header + "-" + index} value={header}>{header}</option>
                  ))}
                </SelectField>
                {suggestion && (
                  <div className="wt-mapping-badge-row">
                    <span className="wt-mapping-badge" data-tone={ambiguous ? "warning" : "info"}>
                      <Icon name={ambiguous ? "history" : "check"} size={14} />
                      <span>{ambiguous ? "Ambiguous suggestion" : "Suggested"}</span>
                    </span>
                    {onRejectSuggestion && (
                      <Button variant="text" aria-label={"Reject suggestion for " + field.label}
                        onClick={() => onRejectSuggestion(field.id)}>
                        Reject
                      </Button>
                    )}
                  </div>
                )}
                {suggestion?.reason && <p id={reasonId} className="wt-mapping-note">{suggestion.reason}</p>}
              </div>
            );
          })}
        </div>
        {(dateFormats.length > 0 || signConventions.length > 0) && (
          <div className="wt-mapping-conventions">
            {dateFormats.length > 0 && (
              <SelectField label="Date format" value={dateFormat}
                onChange={event => onChangeDateFormat?.(event.target.value)}>
                {dateFormats.map(option => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </SelectField>
            )}
            {signConventions.length > 0 && (
              <SelectField label="Debit / credit convention" value={signConvention}
                onChange={event => onChangeSignConvention?.(event.target.value)}>
                {signConventions.map(option => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </SelectField>
            )}
          </div>
        )}
      </section>

      {aiConsent && (
        <section className="wt-mapping-section" aria-labelledby={aiHeading}>
          <h3 id={aiHeading}>Optional AI suggestions</h3>
          <p className="wt-mapping-note">
            Local processing is the default. Raw files, account identifiers, personal details and credentials are excluded before any request.
          </p>
          {aiConsent.provider && (
            <p className="wt-caption">Provider: <strong>{aiConsent.provider}</strong></p>
          )}
          {/* Scrollable preview region must remain keyboard-focusable. */}
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
          <div className="wt-mapping-sample" role="region" tabIndex={0} aria-label="Redacted sample preview">
            {aiConsent.redactedSample || "No redacted sample available."}
          </div>
          <Checkbox
            checked={Boolean(aiConsent.consented)}
            disabled={Boolean(aiConsent.busy) || !hasPreview}
            onChange={checked => onChangeConsent?.(checked)}
          >
            {"Send this redacted sample to " + (aiConsent.provider || "the selected provider") + " for header suggestions."}
          </Checkbox>
          {aiConsent.error && (
            <p className="wt-mapping-note" role="alert">
              {aiConsent.error} You can continue mapping columns manually above.
            </p>
          )}
          <div className="wt-mapping-actions">
            {onDeclineAi && (
              <Button variant="text" disabled={Boolean(aiConsent.busy)} onClick={onDeclineAi}>
                Keep local only
              </Button>
            )}
            <Button
              variant="tonal"
              disabled={!canRequest}
              aria-busy={Boolean(aiConsent.busy)}
              onClick={() => { if (canRequest) onRequestSuggestions?.(); }}
            >
              {aiConsent.busy ? "Requesting…" : "Request suggestions"}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

export default ColumnMappingReview;

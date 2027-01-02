import { domainMatches, matchAllowlistedSender } from "./allowlist.mjs";
import { headerValues } from "./text.mjs";

/**
 * Verifies Gmail's Authentication-Results header for BOTH DKIM and DMARC pass,
 * aligned with the allowlisted sender's domain. Fails closed on missing or ambiguous headers.
 */
export function verifySenderAndAuth(headers, allowlist) {
  const fromHeaders = headerValues(headers, "from");
  if (fromHeaders.length !== 1) {
    return { ok: false, outcome: "rejected_sender", reason: "missing_or_multiple_from" };
  }
  const matched = matchAllowlistedSender(fromHeaders[0], allowlist);
  if (!matched) {
    return { ok: false, outcome: "rejected_sender", reason: "sender_not_allowlisted" };
  }

  const authHeaders = headerValues(headers, "authentication-results");
  if (!authHeaders.length) {
    return { ok: false, outcome: "rejected_auth", reason: "missing_auth_results" };
  }

  // Only inspect Gmail's authoritative Authentication-Results header(s).
  // Split semicolon-separated clauses and require aligned dkim=pass AND dmarc=pass.
  let dkimPass = false;
  let dmarcPass = false;
  let dkimFailed = false;
  let dmarcFailed = false;

  for (const rawHeader of authHeaders) {
    const clauses = rawHeader.toLowerCase().split(";");
    for (const clause of clauses) {
      const trimmed = clause.trim();
      const dkimMatch = /^dkim=(pass|fail|softfail|neutral|none|temperror|permerror)\b/.exec(trimmed);
      if (dkimMatch) {
        if (dkimMatch[1] === "pass") {
          const dMatch = /\bheader\.d=([a-z0-9.-]+)/.exec(trimmed);
          if (dMatch && matched.allowedDomains.some(allowed => domainMatches(dMatch[1], allowed))) {
            dkimPass = true;
          }
        } else if (dkimMatch[1] !== "neutral") {
          dkimFailed = true;
        }
      }
      const dmarcMatch = /^dmarc=(pass|fail|bestguesspass|none|temperror|permerror)\b/.exec(trimmed);
      if (dmarcMatch) {
        if (dmarcMatch[1] === "pass") {
          const fromMatch = /\bheader\.from=([a-z0-9.-]+)/.exec(trimmed);
          if (!fromMatch || matched.allowedDomains.some(allowed => domainMatches(fromMatch[1], allowed))) {
            dmarcPass = true;
          }
        } else {
          dmarcFailed = true;
        }
      }
    }
  }

  if (!dkimPass || dkimFailed || !dmarcPass || dmarcFailed) {
    return {
      ok: false,
      outcome: "rejected_auth",
      reason: !dkimPass || dkimFailed ? "dkim_not_passed" : "dmarc_not_passed",
      dkimPass,
      dmarcPass,
    };
  }

  return {
    ok: true,
    bankId: matched.bankId,
    senderDomain: matched.domain,
    dkimPass: true,
    dmarcPass: true,
  };
}

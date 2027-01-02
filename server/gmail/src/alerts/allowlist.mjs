/**
 * Strict allowlist of official alert sender domains and exact addresses
 * for the user's banks and cards.
 */
export const SENDER_ALLOWLIST = Object.freeze([
  {
    bankId: "hdfc",
    domains: Object.freeze(["hdfcbank.net", "hdfcbank.com", "hdfcbank.bank.in"]),
    addresses: Object.freeze([
      "alerts@hdfcbank.net",
      "alerts@hdfcbank.com",
      "alerts@hdfcbank.bank.in",
      "emailstatements.cards@hdfcbank.net",
      "emailstatements.cards@hdfcbank.bank.in",
    ]),
  },
  {
    bankId: "icici",
    domains: Object.freeze(["icicibank.com", "icicibank.co.in"]),
    addresses: Object.freeze([
      "credit_cards@icicibank.com",
      "alerts@icicibank.com",
      "estatements@icicibank.com",
      "alerts@icicibank.co.in",
    ]),
  },
]);

export function domainMatches(candidateDomain, allowedDomain) {
  const cand = String(candidateDomain || "").trim().toLowerCase();
  const allow = String(allowedDomain || "").trim().toLowerCase();
  if (!cand || !allow) return false;
  return cand === allow || cand.endsWith(`.${allow}`);
}

/**
 * Extracts the exact single email address from a From header.
 * Rejects multiple mailboxes or ambiguous malformed headers to prevent spoofing.
 */
export function extractSenderEmail(fromHeader) {
  const raw = String(fromHeader || "").trim();
  if (!raw || raw.length > 320) return null;
  const angleMatches = [...raw.matchAll(/<([^<>]+)>/g)];
  if (angleMatches.length > 1) return null;
  const candidate = (angleMatches.length === 1 ? angleMatches[0][1] : raw).trim().toLowerCase();
  if (candidate.includes(",") || candidate.includes(";")) return null;
  const emailMatch = /^([a-z0-9._%+-]+)@([a-z0-9.-]+\.[a-z]{2,})$/.exec(candidate);
  if (!emailMatch) return null;
  return { email: candidate, domain: emailMatch[2] };
}

export function matchAllowlistedSender(fromHeader, allowlist = SENDER_ALLOWLIST) {
  const sender = extractSenderEmail(fromHeader);
  if (!sender) return null;
  for (const entry of allowlist) {
    if (entry.addresses.includes(sender.email)) {
      return { bankId: entry.bankId, email: sender.email, domain: sender.domain, allowedDomains: entry.domains };
    }
  }
  return null;
}

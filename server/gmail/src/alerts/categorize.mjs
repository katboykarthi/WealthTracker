const BUILTIN_MERCHANT_RULES = Object.freeze([
  { label: "Food & Dining", direction: "expense", keywords: ["swiggy", "zomato", "starbucks", "mcdonald", "dominos", "kfc", "burger king", "blinkit", "zepto", "instamart", "bigbasket"] },
  { label: "Transport", direction: "expense", keywords: ["uber", "ola", "rapido", "irctc", "indigo", "makemytrip", "fuel", "petrol", "indian oil", "hpcl", "bpcl", "fastag"] },
  { label: "Shopping", direction: "expense", keywords: ["amazon", "flipkart", "myntra", "ajio", "meesho", "croma", "reliance digital", "apple"] },
  { label: "Utilities & Bills", direction: "expense", keywords: ["airtel", "jio", "vodafone", "bescom", "electricity", "broadband", "tata power", "gas bill", "water bill", "recharge"] },
  { label: "Subscriptions", direction: "expense", keywords: ["netflix", "spotify", "youtube", "prime video", "icloud", "google one", "adobe", "openai"] },
  { label: "Health", direction: "expense", keywords: ["apollo", "pharmeasy", "1mg", "medplus", "hospital", "clinic", "diagnostic"] },
  { label: "Salary", direction: "income", keywords: ["salary", "payroll"] },
  { label: "Interest", direction: "income", keywords: ["interest", "int pd", "sbint"] },
  { label: "Dividend", direction: "income", keywords: ["dividend", "div "] },
]);

/**
 * Deterministically categorizes a merchant using the user's saved moneyPlan.rules
 * first (matching direction and highest priority), then a static keyword fallback.
 * Transfers are never categorized.
 */
export function categorizeMerchant({ merchant, direction, treatment }, moneyPlan = null) {
  if (treatment === "transfer") {
    return { suggestedCategoryId: null, suggestedCategoryLabel: null, categorySource: "none" };
  }
  const dir = direction === "credit" && treatment !== "refund" ? "income" : "expense";
  const text = String(merchant || "").toLowerCase();

  if (text && moneyPlan && Array.isArray(moneyPlan.rules) && Array.isArray(moneyPlan.categories)) {
    const activeCats = new Map(
      moneyPlan.categories.filter(c => c && !c.archived && c.kind === dir).map(c => [c.id, c])
    );
    const ordered = [...moneyPlan.rules]
      .filter(r => r && r.enabled && r.direction === dir && activeCats.has(r.categoryId))
      .sort((a, b) => (b.priority || 0) - (a.priority || 0));

    for (const rule of ordered) {
      const pattern = String(rule.pattern || "").trim().toLowerCase();
      if (pattern && text.includes(pattern)) {
        const cat = activeCats.get(rule.categoryId);
        return {
          suggestedCategoryId: rule.categoryId,
          suggestedCategoryLabel: cat.name,
          categorySource: "rule",
        };
      }
    }
  }

  for (const entry of BUILTIN_MERCHANT_RULES) {
    if (entry.direction !== dir) continue;
    if (entry.keywords.some(kw => text.includes(kw))) {
      // Map to an existing user category by normalized name if available.
      const matchingUserCat = Array.isArray(moneyPlan?.categories)
        ? moneyPlan.categories.find(c => c && !c.archived && c.kind === dir && String(c.name).toLowerCase() === entry.label.toLowerCase())
        : null;
      return {
        suggestedCategoryId: matchingUserCat?.id || null,
        suggestedCategoryLabel: matchingUserCat?.name || entry.label,
        categorySource: "builtin",
      };
    }
  }

  return { suggestedCategoryId: null, suggestedCategoryLabel: null, categorySource: "none" };
}

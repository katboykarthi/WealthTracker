import { useEffect, useMemo, useState } from "react";
import { localDay } from "./calendar";
import { valueWealth } from "./valuation";

// Refresh daily estimates even when the same tab stays open overnight.
export function useWealth(assets, liabilities, currency, prices) {
  const [day, setDay] = useState(localDay);
  useEffect(() => {
    let timer;
    function refresh() {
      const now = new Date();
      setDay(localDay(now));
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      clearTimeout(timer);
      timer = setTimeout(refresh, tomorrow - now + 50);
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      clearTimeout(timer);
    };
  }, []);
  return useMemo(() => valueWealth(assets, liabilities, currency, day, prices), [assets, liabilities, currency, day, prices]);
}

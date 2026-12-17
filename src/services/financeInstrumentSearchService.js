const cache = new Map();
const cacheTtlMs = 60_000;

export async function searchFinanceInstruments(query) {
  const normalizedQuery = String(query || "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (normalizedQuery.length < 2) return [];

  const cacheKey = normalizedQuery.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < cacheTtlMs) return cached.results;

  const url = new URL("https://query1.finance.yahoo.com/v1/finance/search");
  url.search = new URLSearchParams({
    q: normalizedQuery,
    quotesCount: "12",
    newsCount: "0",
    listsCount: "0",
    enableFuzzyQuery: "true",
  }).toString();

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/136 Safari/537.36",
    },
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error(`Instrument search failed: ${response.status}`);

  const payload = await response.json();
  const seen = new Set();
  const results = (payload?.quotes || [])
    .filter((quote) => ["EQUITY", "ETF", "MUTUALFUND"].includes(String(quote.quoteType || "").toUpperCase()))
    .map((quote) => {
      const rawSymbol = String(quote.symbol || "").trim().toUpperCase();
      const suffix = rawSymbol.match(/\.(NS|BO)$/)?.[1];
      const exchange = suffix === "NS" ? "NSE" : suffix === "BO" ? "BSE" : normalizeIndianExchange(quote.exchange, quote.exchDisp);
      if (!rawSymbol || !exchange) return null;
      const symbol = rawSymbol.replace(/\.(NS|BO)$/, "");
      const key = `${symbol}:${exchange}`;
      if (seen.has(key)) return null;
      seen.add(key);
      return {
        symbol,
        exchange,
        name: String(quote.shortname || quote.longname || symbol).trim(),
        type: String(quote.quoteType || "EQUITY").toUpperCase(),
      };
    })
    .filter(Boolean)
    .slice(0, 10);

  cache.set(cacheKey, { results, cachedAt: Date.now() });
  return results;
}

function normalizeIndianExchange(exchange, exchangeDisplay) {
  const value = `${exchange || ""} ${exchangeDisplay || ""}`.toUpperCase();
  if (/\bNSE\b|\bNSI\b|NATIONAL STOCK EXCHANGE/.test(value)) return "NSE";
  if (/\bBSE\b|\bBOM\b|BOMBAY STOCK EXCHANGE/.test(value)) return "BSE";
  return "";
}

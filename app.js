const PRIMARY_API =
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies";
const FALLBACK_API = "https://latest.currency-api.pages.dev/v1/currencies";
const BACKUP_API = "https://open.er-api.com/v6/latest";

const FALLBACK_FLAG_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#f3e8f0"/><text x="32" y="40" text-anchor="middle" font-size="26" font-family="Arial,sans-serif" fill="#af4d98">¤</text></svg>'
  );

const dropdowns = document.querySelectorAll(".dropdown select");
const form = document.querySelector("form");
const swapBtn = document.querySelector(".swap-btn");
const fromCurr = document.querySelector(".from select");
const toCurr = document.querySelector(".to select");
const msg = document.querySelector(".msg");
const amountInput = document.querySelector(".amount input");

const rateCache = new Map();

for (const select of dropdowns) {
  for (const currCode in countryList) {
    const newOption = document.createElement("option");
    newOption.innerText = currCode;
    newOption.value = currCode;
    if (select.name === "from" && currCode === "USD") {
      newOption.selected = true;
    } else if (select.name === "to" && currCode === "INR") {
      newOption.selected = true;
    }
    select.append(newOption);
  }

  select.addEventListener("change", (evt) => {
    updateFlag(evt.target);
    updateExchangeRate();
  });
}

const formatConverted = (value) => {
  if (!Number.isFinite(value)) return "0";
  const maxDigits = value > 0 && value < 1 ? 4 : 2;
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDigits,
  });
};

const fetchRatesForBase = async (baseCode) => {
  const lowerBase = baseCode.toLowerCase();
  if (rateCache.has(lowerBase)) {
    return rateCache.get(lowerBase);
  }

  for (const baseUrl of [PRIMARY_API, FALLBACK_API]) {
    try {
      const response = await fetch(`${baseUrl}/${lowerBase}.json`);
      if (!response.ok) continue;
      const data = await response.json();
      if (data && data[lowerBase]) {
        rateCache.set(lowerBase, data[lowerBase]);
        return data[lowerBase];
      }
    } catch {
      // Try next fallback endpoint
    }
  }

  const backupResp = await fetch(`${BACKUP_API}/${baseCode.toUpperCase()}`);
  if (!backupResp.ok) {
    throw new Error(`Exchange rate service unavailable (${backupResp.status})`);
  }
  const backupData = await backupResp.json();
  if (backupData && backupData.rates) {
    const normalized = {};
    for (const [k, v] of Object.entries(backupData.rates)) {
      normalized[k.toLowerCase()] = v;
    }
    rateCache.set(lowerBase, normalized);
    return normalized;
  }

  throw new Error("Unable to parse exchange rate response.");
};

const updateExchangeRate = async () => {
  let amtVal = Number(amountInput.value.trim());
  if (!Number.isFinite(amtVal) || amtVal <= 0) {
    amtVal = 1;
    amountInput.value = "1";
  }

  const fromCode = fromCurr.value;
  const toCode = toCurr.value;
  msg.classList.remove("error");
  msg.innerText = "Fetching latest rate...";

  try {
    const rate =
      fromCode.toLowerCase() === toCode.toLowerCase()
        ? 1
        : (await fetchRatesForBase(fromCode))[toCode.toLowerCase()];
    if (typeof rate !== "number" || !Number.isFinite(rate)) {
      throw new Error(`Exchange rate not available for ${fromCode} to ${toCode}.`);
    }

    const finalAmount = amtVal * rate;
    msg.innerText = `${amtVal} ${fromCode} = ${formatConverted(finalAmount)} ${toCode}`;
  } catch (err) {
    msg.classList.add("error");
    msg.innerText =
      err instanceof Error ? err.message : "Failed to fetch exchange rate. Try again.";
  }
};

const updateFlag = (element) => {
  const currCode = element.value;
  const countryCode = countryList[currCode];
  const img = element.parentElement.querySelector("img");
  img.onerror = () => {
    img.onerror = null;
    img.src = FALLBACK_FLAG_SVG;
  };
  img.src = countryCode
    ? `https://flagsapi.com/${countryCode}/flat/64.png`
    : FALLBACK_FLAG_SVG;
};

swapBtn?.addEventListener("click", () => {
  const prevFrom = fromCurr.value;
  fromCurr.value = toCurr.value;
  toCurr.value = prevFrom;
  updateFlag(fromCurr);
  updateFlag(toCurr);
  updateExchangeRate();
});

form?.addEventListener("submit", (evt) => {
  evt.preventDefault();
  updateExchangeRate();
});

window.addEventListener("load", () => {
  updateFlag(fromCurr);
  updateFlag(toCurr);
  updateExchangeRate();
});
export const conditions = {
  boxed: "Tested, open box.",
  unboxed: "Tested, no box.",
  sealed: "New in box (sealed).",
} as const;

export type Condition = keyof typeof conditions;
export const accessories = [
  { key: "cord", label: "Power cord", text: "power cord" },
  { key: "remote", label: "Remote", text: "remote" },
  { key: "legs", label: "Legs / stand", text: "legs" },
] as const;
export type Included = Record<(typeof accessories)[number]["key"], boolean>;

export function joinItems(items: string[]) {
  if (items.length <= 1) return items[0] || "";
  return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
}

export function describeCondition(condition: Condition, included: Included) {
  const present = accessories.filter(item => included[item.key]).map(item => item.text);
  const missing = accessories.filter(item => !included[item.key]).map(item => item.text);
  return [
    conditions[condition],
    present.length ? "Contains " + joinItems(present) + "." : "",
    missing.length ? "Missing " + joinItems(missing) + "." : "",
  ].filter(Boolean).join(" ");
}

export function retailCents(value: string): number | null {
  const normalized = value.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [dollars, cents = ""] = normalized.split(".");
  const amount = Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function formatPostPrice(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2, maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function buildPost(model: string, condition: Condition, included: Included, cents: number) {
  return [
    "Model: " + model.trim(),
    "Condition: " + describeCondition(condition, included),
    "Retail: " + formatPostPrice(cents),
  ].join("\n");
}

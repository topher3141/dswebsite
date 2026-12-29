// Recognize screen-size conventions used by Square item titles, including
// "65in", 65", 65”, 65-inch and 65 Class. The first size is the listed class
// size (e.g. 24" Class (23.5" Diag) is 24").
export function sizeFromTitle(title: string): number | null {
  const matches = title.matchAll(/\b(\d{1,3}(?:\.\d+)?)\s*(?:["“”″]|(?:[-‐‑–—]\s*)?(?:inches|inch|in)\b|class\b)/gi);
  for (const match of matches) {
    const size = Number(match[1]);
    if (Number.isFinite(size) && size >= 5 && size <= 200) return size;
  }
  return null;
}

// Keep canonical names for known TV and electronics manufacturers instead
// of creating separate entries for upper-case and mixed-case titles.
// Choose the earliest manufacturer in the title, not a later platform
// mention ("VIZIO ... Roku Smart TV", for example).
const brandNames = [
  "Amazon", "Acer", "Apple", "ASUS", "Bose", "Dell", "Element", "Emerson",
  "Google", "Haier", "Hisense", "HP", "Insignia", "JBL", "JVC", "Lenovo",
  "LG", "Microsoft", "MSI", "Motorola", "Nintendo", "Onn", "Panasonic",
  "Philips", "Polaroid", "RCA", "Roku", "Samsung", "Sceptre", "Sharp",
  "Sony", "TCL", "Toshiba", "Vizio", "Westinghouse", "Xiaomi",
] as const;

const brandPattern = new RegExp("\\b(" + brandNames.join("|") + ")\\b", "i");
const canonicalBrands = new Map(brandNames.map(brand => [brand.toLowerCase(), brand]));
export function brandFromTitle(title: string): string | null {
  const match = title.match(brandPattern);
  return match ? canonicalBrands.get(match[1].toLowerCase()) ?? null : null;
}

export const ELECTRONICS_FILTER = "electronics";

export function catalogFacets(title: string, categories?: string[]) {
  const isElectronics = (categories || []).some(category => category.trim().toLowerCase() === "electronics");
  // Electronics category takes precedence even if a product belongs to both
  // Square categories. It should never create TV-size or brand options.
  return {
    isElectronics,
    size: isElectronics ? null : sizeFromTitle(title),
    brand: isElectronics ? null : brandFromTitle(title),
  };
}

export function matchesCatalogFacets(facets: ReturnType<typeof catalogFacets>, size: string, brand: string) {
  if (brand === ELECTRONICS_FILTER) return facets.isElectronics;
  return (!size || facets.size === Number(size)) && (!brand || facets.brand === brand);
}

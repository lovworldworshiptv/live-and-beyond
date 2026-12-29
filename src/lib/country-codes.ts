/** ISO country codes with English names, as the server-side country checks use codes. */
const EXCLUDED = new Set(["EU","EZ","UN","QO","XA","XB","ZZ","AC","CP","DG","EA","IC","TA","CQ"]);
function countryOptions() {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const out: { code: string; name: string }[] = [];
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    if (EXCLUDED.has(code)) continue;
    try { const name = names.of(code); if (name && name !== code) out.push({ code, name }); } catch { /* skip */ }
  }
  return out.sort((x, y) => x.name.localeCompare(y.name));
}
export const COUNTRY_OPTIONS = countryOptions();
export const countryName = (code: string) => COUNTRY_OPTIONS.find(c => c.code === code)?.name ?? code;

// Data helpers for the country view (#/countries). No DOM code, so it can be
// tested in Node. Every number shown comes from app/data/say_do.json; these
// functions only order and format it, they never compute a new estimate.

export const SEXES = ["woman", "man"];
export const SEX_LABEL = { man: "Men", woman: "Women" };

// 0.6355 -> "63.6". toPrecision(12) drops float noise first (0.6355 * 100 is
// 63.5499…), so a stored 4-decimal share rounds half up as written.
export function pct(share) {
  const percent = Number((share * 100).toPrecision(12));
  return (Math.round(percent * 10) / 10).toFixed(1);
}

// -> "58.4–68.4"
export function ciText(group) {
  return `${pct(group.ci_low)}–${pct(group.ci_high)}`;
}

// Sorted by men's share: countries whose men's group is ranked come first, in
// the JSON's own rank order (1 = highest share). Countries whose men's group is
// too small to rank follow, by men's share, highest first.
export function orderCountries(countries) {
  const byShare = (a, b) => b.man.share - a.man.share || a.name.localeCompare(b.name);
  return {
    ranked: countries.filter((c) => !c.man.small_group).sort((a, b) => a.man.rank - b.man.rank),
    small: countries.filter((c) => c.man.small_group).sort(byShare),
  };
}

// "Men under 50", "Women under 50", "Both under 50", or null.
export function smallNote(country, minGroup) {
  const m = country.man.small_group;
  const w = country.woman.small_group;
  if (m && w) return `Both under ${minGroup}`;
  if (m) return `Men under ${minGroup}`;
  if (w) return `Women under ${minGroup}`;
  return null;
}

// Tooltip and screen-reader text for one group.
export function groupText(country, sex, minGroup) {
  const g = country[sex];
  const small = g.small_group ? `, fewer than ${minGroup} respondents` : "";
  return `${country.name}, ${SEX_LABEL[sex].toLowerCase()}: ${pct(g.share)}% ` +
    `(95% CI ${ciText(g)}%), n = ${g.n}${small}`;
}

// "Pick a country": every country once, by name.
export function pickList(countries) {
  return [...countries].sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => ({ code: c.code, name: c.name }));
}

const VERDICT_WORD = {
  clear_majority: "Clear majority share",
  clear_minority: "Clear minority share",
  unclear: "Unclear",
};

// The JSON's own verdict as a word. Small groups have none (definitions.md):
// they say "under 50" instead.
export function verdictWord(group, minGroup) {
  if (group.small_group) return `Under ${minGroup}: no verdict`;
  return VERDICT_WORD[group.verdict];
}

// One line of text per group for the picked-country card.
export function resultText(country, sex, minGroup) {
  const g = country[sex];
  return `${SEX_LABEL[sex]}: ${pct(g.share)}% (95% CI ${ciText(g)}%), n = ${g.n}. ` +
    `${verdictWord(g, minGroup)}.`;
}

// Content for the Methods and limits page (#/methods): a one-screen summary.
// The full methods stay in definitions.md, README.md and results/; this page
// links there. No DOM code, so it can be tested in Node. Every number here is
// copied from the repo file named in the item's `sources`; methods.test.js
// fails if a number is not found there, and checks the sample flow against the
// TOTAL row of results/sample_flow.csv.

export const REPO = "https://github.com/sairishitha-2787/The-Hunt-And-The-Harvest/blob/main/";
export const FULL_METHODS = "definitions.md";

export const COMMIT_URL = "https://github.com/sairishitha-2787/The-Hunt-And-The-Harvest/commit/";

const src = (path, where) => ({ path, where });
const commit = (hash) => ({ commit: hash }); // a git commit, linked on GitHub
const DEF = src("definitions.md");
const README = src("README.md");
const FLOW = src("results/sample_flow.csv");

// First and last columns of results/sample_flow.csv (TOTAL row).
export const SAMPLE_FLOW = [
  { column: "all_respondents", n: 45762 },
  { column: "supporters", n: 16300 },
];

export const SECTIONS = [
  {
    id: "basics",
    title: "The data",
    items: [
      { lead: "Data.",
        text: "ISSP 2022 survey, 32 countries.",
        sources: [DEF] },
      { lead: "Sample.",
        flow: true, // text built from SAMPLE_FLOW: "45,762 respondents → 16,300 …"
        text: "supporters living with a partner.",
        sources: [FLOW] },
      { lead: "Definition.",
        text: "A supporter rejects “a man’s job is to earn money; a woman’s job is to look " +
          "after the home and family”, and their household is shared if at least 50% of the couple’s " +
          "tasks are done equally or mostly by the man.",
        sources: [DEF] },
    ],
  },
  {
    id: "limits",
    title: "Limits",
    items: [
      { text: "Men and women describe different households: a gap in reports, not proof " +
          "partners disagree.",
        sources: [README] },
      { text: "Eight countries supply no weights, and intervals are probably somewhat too narrow.",
        sources: [DEF] },
      { text: "Partner’s sex is not recorded, so different-sex couples are assumed.",
        sources: [README] },
    ],
  },
  {
    id: "corrections",
    title: "Corrections made along the way",
    items: [
      { text: "The plan assumed most people say they support women working; by the main " +
          "supporter item (v6) that does not hold in about a third of countries, which is " +
          "reported as a finding.",
        sources: [src("definitions.md", "Supporter")] },
      { text: "The first small-groups list left out two women’s groups (Philippines, " +
          "Slovakia); caught and fixed Nov 9.",
        sources: [commit("3362fc8"), src("definitions.md", "Small groups")] },
    ],
  },
];

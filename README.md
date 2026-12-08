# The Hunt and the Harvest

[![tests](https://github.com/sairishitha-2787/The-Hunt-And-The-Harvest/actions/workflows/tests.yml/badge.svg)](https://github.com/sairishitha-2787/The-Hunt-And-The-Harvest/actions/workflows/tests.yml)

*Harvest the work. Hunt the gap.*

**Live site: <https://the-hunt-and-the-harvest.pages.dev>**

Among people who say they support women working, how many live in households where the housework is actually shared? I asked this of the ISSP 2022 survey (32 countries) with a definition fixed before any result.

**The short answer:** the hypothesis that truly shared households are a minority among supporters holds for **women's reports** (a clear majority in only 6 of 30 countries; a clear minority in 8; unclear in 16) but **not for men's** (a clear majority in 22 of 28). Men and women in the survey are different households, so this is a gap in what people report, not proof that partners disagree. Men's reports are more favourable than women's under every alternative definition I tried; the verdicts themselves reverse under stricter definitions, as shown below.

A small private tool for two people to talk through who does what comes with the site. It is a side feature, not part of the analysis, and it has not been tested with other users.

## Question and definitions

A *supporter* disagrees that "a man's job is to earn money; a woman's job is to look after the home and family" (`v6`). A household is *shared* if at least half the tasks the couple does are done equally or mostly by the man. The clear majority / clear minority / unclear verdict per country and sex: **clear majority** if the whole 95% confidence interval is above 50%, **clear minority** if it is entirely below, otherwise **unclear**. Groups with fewer than 50 respondents get no verdict. Full definitions, fixed before any result; later additions are dated in the changelog, and the couple's-hours result is marked as not pre-registered.

Sample: 45,762 respondents → 27,392 living with a partner → 26,897 with who-does-what known → **16,300 supporters** ([sample_flow.csv](results/sample_flow.csv)). Fieldwork ran 2021–2025 (India 2024); Great Britain is not in the file.

## Findings

1. **The say–do gap shows up in women's reports, not men's.** By men's reports, a clear majority of male supporters live in a shared household in 22 of 28 countries. By women's reports, a clear majority of female supporters do so in only 6 of 30; it is a clear minority in 8 and unclear in 16 ([say_do_by_country.json](results/say_do_by_country.json)).
2. **Men and women describe the split differently, most of all for caring for the sick and for planning.** Averaged over 32 countries, women say the woman cares for sick family members more often than men do: 54% against 38%, a 16-point gap. For planning family activities, the one "invisible work" task, it is 47% against 33%, a 14-point gap. For meals and laundry the gap is 9 points ([perception_gap.json](results/perception_gap.json)).
3. **Exploratory: when the man does most of the paid work, sharing is less likely.** Supporters in couples where the man works clearly more paid hours have about half the odds of a shared household, compared with couples with roughly equal paid hours: OR 0.48 (95% CI 0.44–0.53). This was defined after an earlier result pointed to it, so it is exploratory, and it is an association, not a cause ([logit_odds_ratios_couple_hours.csv](results/logit_odds_ratios_couple_hours.csv)).
4. **Younger, degree-educated supporters without children at home share more often.** Each extra 10 years of age: OR 0.78 (0.75–0.81). A degree compared with lower secondary education or less: OR 1.44 (1.25–1.66). A child under 18 at home: OR 0.64 (0.58–0.70). These come from the pre-registered model with multiple imputation ([logit_odds_ratios.csv](results/logit_odds_ratios.csv)).
5. **India, Germany and the Netherlands look alike in raw shares but not once couples are compared like with like.**
   - Shared household, men: India 74% (64–82), Germany 64% (58–68), Netherlands 70% (64–75).
   - Shared household, women: India 48% (37–59), Germany 48% (43–53), Netherlands 46% (40–51). India's women's estimate rests on only 96 respondents, and India's fieldwork was in 2024.
   - Against the average country, holding couple's paid hours, sex, age, education and children constant: India OR 1.73 (1.27–2.36), Germany 1.02 (0.87–1.19), Netherlands 1.19 (1.01–1.41).

![Share of supporters in a shared household, by country, men and women ranked separately](results/figures/say_do_ranked.png)

![Perception gap: men's and women's reports of who does each task](results/figures/perception_gap.png)

### How robust is the verdict?

Verdict counts (clear majority / clear minority / unclear), small groups left out, under the main definition and five alternatives ([sensitivity_summary.csv](results/sensitivity_summary.csv), [hypothesis_verdict.md](results/hypothesis_verdict.md)):

| Variant | Men | Women |
|---|---|---|
| **Main definition** (at least half the tasks) | 22 / 1 / 5 | 6 / 8 / 16 |
| Task threshold 40% | 25 / 1 / 2 | 9 / 4 / 17 |
| Task threshold 60% | 9 / 5 / 14 | 0 / 28 / 2 |
| Hours-based (woman does 40–60% of couple's housework hours) | 8 / 6 / 14 | 1 / 21 / 8 |
| Supporter by `v20` instead of `v6` | 23 / 0 / 7 | 8 / 6 / 18 |
| Supporter by `v10` instead of `v6` | 21 / 3 / 8 | 5 / 21 / 6 |

- **Holds under every variant:** men's reports are more favourable than women's; Denmark, Finland, Greece, India, Iceland, Norway, Spain and Sweden are clear majorities in men's reports every time; Japanese women are a clear minority every time.
- **Fragile:** "most male supporters share" holds at 40–50% thresholds, not at 60% or by hours. Clear-majority and clear-minority reversals appear only under stricter outcomes (60%: women in Iceland, Norway, Poland and Sweden; hours: men in Slovenia and Taiwan, women in Finland and Norway). Changing the supporter item causes none.
- The hours band (40–60%, both ends inclusive) was fixed before any hours-based result was computed.

## Method

- **Weights and intervals.** Survey weights are rescaled to mean 1 within each country. Eight countries supply no weights (CH, IS, IT, JP, NO, SE, SI, TH), so their intervals are probably somewhat too narrow. Shares carry 95% Wilson intervals computed on the effective sample size.
- **Model.** Weighted logistic regression on the 16,300 supporters (outcome: shared household), country as effect-coded terms, with multiple imputation (m = 20, outcome in the imputation model) and Rubin's rules, instead of dropping the 14% of rows with missing values. A leakage guard keeps the outcome's components out of the predictors.
- **Cross-check with boosting.** Gradient boosting with 5-fold cross-validation, imputation inside the folds: AUC 0.703 ± 0.008 against 0.682 ± 0.010 for the logistic model (boosting won every fold), with calibration slopes of 0.97 and 0.96. SHAP showed paid hours matter through a sex interaction that the linear model had cancelled out; finding 3 came from that and is labelled exploratory.

## Corrections made along the way

- **An expectation the data did not support.** I expected couples to share housework whatever each partner's paid hours. It does not hold: when the man works clearly more paid hours, the odds of a shared household are about half (OR 0.48, 95% CI 0.44–0.53). The analysis measures paid hours, not pay. This was found after an earlier result pointed to it, so it is exploratory.
- **A list that was wrong.** The first small-groups list left out two women's groups (Philippines, Slovakia). Caught and fixed on Nov 9 (commit `3362fc8`).
- **A plan assumption that did not hold.** The plan assumed most people say they support women working. By the main supporter item (`v6`) that does not hold in about a third of countries, so it is reported as a finding.

## The site

A plain HTML/CSS/JS app with ES modules, no framework and no build step, deployed on Cloudflare Pages.

- **Landing:** a short scroll story of the analysis: the 54% / 38% gap, who was counted, the verdict bars, and a way to find your country.
- **Country view:** men's and women's reports per country with 95% intervals; groups under 50 are greyed and labelled, never hidden; the same numbers in a table.
- **Methods and limits:** one short page, with every number tied to a file it cites and checked by a test.
- **Household tool** (`#/tool`): two people answer ten questions on one phone, take turns, then see where their answers differ and get conversation starters and a fair-split planner. It compares the two partners with each other and not with the survey, because the survey's men and women are different households from different years. It has not been tested with other users.

**Privacy by design.** No backend and no database. Answers exist only in the page's memory and are cleared on refresh and when you leave the tool. Nothing is written to cookies or storage. A Content-Security-Policy allows the app's own origin only, so no request can go elsewhere. Fonts and country flags are self-hosted. You can check all of this in your browser's developer tools.

## Quality checks

Every measurement below, with method, tool, viewport and date: [docs/app-quality-checks.md](docs/app-quality-checks.md).

- **Tests:** 119 JavaScript tests and 93 Python tests, run on every push by GitHub Actions. Numbers shown in the app come from the results files through a tested export step; no figure is typed into a page.
- **Accessibility:** text and background colour pairs are checked in CI by `app/contrast.test.js` against WCAG AA (4.5:1 for text); the lowest text pair is 9.46:1 (`--accent` on `--bg`, colour values only; see [docs/app-quality-checks.md](docs/app-quality-checks.md)). No text under 14px on any page at 390, 800 and 1536px. Keyboard: skip link, visible focus rings, sliders and the country picker work with arrow keys, Home and End. Reduced-motion settings turn off the scroll animations and the drum tilt.
- **Known accessibility exceptions:** the 32 dots in the landing's country chart are 32×24px on phones and touch screens and 26×24px with a mouse at 900px and wider (24px is the WCAG 2.2 minimum), reachable by one Tab stop and arrow keys, with the country picker as an alternative; citation links inside sentences on the Methods page are about 17px tall, which the standard exempts.
- **Browsers:** checked in Chrome, and in Firefox and WebKit (the Safari engine) with Playwright, including a phone profile and reduced motion; one failure was found, a split in the landing's background star on phone widths, and it was fixed. **Not tested on a physical iPhone.**
- **Layout and speed:** layout shift 0 on normal loads, and with the data files delayed by 5 s while the reader is at the top or at "What we found". It is not 0 if the data arrives after the reader has scrolled far down (0.04 desktop, 0.18 phone in that artificial test). The three data files total 5.9 KB gzipped; background images are WebP, about 30% smaller than the JPEGs (phone 456 → 320 KB, desktop 960 → 673 KB); the 32 flags total 128.7 KB (37.2 KB gzipped).

## Limitations

- **Different households.** Each respondent answers alone, so men's and women's answers come from different households. The gap is between their reports; it is not proof that partners disagree.
- **Hours band.** The hours-based check counts a household as shared if the woman does 40–60% of the couple's housework hours. This band was fixed before any hours-based result was computed.
- **Exploratory result.** The couple's-paid-hours result (finding 3) was not pre-registered.
- **Denmark's paid hours are mostly imputed.** 515 of 822 Danish supporters did not report their own paid hours.
- **Different-sex couples assumed.** Partner's sex is not in the data, so same-sex couples are misclassified rather than excluded.
- **Intervals assume simple random sampling within each country**, and eight countries have no weights, so they are probably somewhat too narrow.
- **The household tool** has not been tested with other users, and it does not replace advice about any particular household.
- **Generator scripts.** The scripts in `scripts/art/` made the background art; they have not been re-run end to end, so I don't claim they reproduce it byte for byte.

## Data

ISSP Research Group (2025). *International Social Survey Programme: Family and Changing Gender Roles V - ISSP 2022.* GESIS Data Archive, Cologne. ZA10000 Data file Version 2.0.0, https://doi.org/10.4232/5.ZA10000.2.0.0

The data can't be redistributed. To reproduce: register at GESIS, download the Stata file (`ZA10000_v2-0-0.dta`), put it in `data/raw/`, then run:

```
python scripts/build_sample.py data/raw/ZA10000_v2-0-0.dta
```

Sample sizes per country: [results/sample_flow.csv](results/sample_flow.csv). Variable list: [variables.md](variables.md). Definitions: [definitions.md](definitions.md).

## Run the tests

```
pip install -e ".[dev]"
pytest
node --test "app/**/*.test.js"
```

## Run the app locally

The app in `app/` is plain HTML/CSS/JS with ES modules, which browsers won't run from a double-clicked file. Serve the folder instead:

```
python -m http.server -d app
```

then open http://localhost:8000. Answers in the household tool stay in the page; refreshing clears them. To refresh the app's figures after re-running the analysis: `python scripts/export_app_data.py`.

## Prior work

- ISSP Research Group, Family and Changing Gender Roles modules (1988–2022).
- International Labour Organization (2018), *Care Work and Care Jobs for the Future of Decent Work.*
- Bursztyn et al., *How Are Gender Norms Perceived?*

Nothing here is advice about any particular household. Findings are associations, not causes.

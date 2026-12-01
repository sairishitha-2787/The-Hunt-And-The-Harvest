# Definitions

*The Harvest and the Hunt. Fixed on Oct 23, 2026, before any say–do result was computed. Variable names are confirmed against ISSP 2022 v2.0.0; see `variables.md` for the full list and `src/harvest_hunt/config.py` for the codes.*

This file says exactly who is counted and what each label means, so every number in the project can be checked. Changing anything here after results exist must be recorded in the changelog at the bottom, with the reason.

## Data

- **ISSP 2022 "Family and Changing Gender Roles V"**, study ZA10000, data file **v2.0.0**, doi:10.4232/5.ZA10000.2.0.0. ISSP Research Group (2025), GESIS Data Archive, Cologne.
- 32 countries, 45,762 respondents. Great Britain is not in the integrated file (published separately as ZA8980).
- **Interviews took place from 2021 to 2025**, not only in 2022 (`DATEYR`): Philippines 2021; India 2024; Spain 2025. Results describe each country at its own fieldwork date.
- The data may not be redistributed. The repo contains code and aggregate results only.

## Sample

Respondents who:

1. **live with a partner** (`PARTLIV` = 1, "have partner; live in same household"). The household-task questions only apply to them. People with a partner living elsewhere (`PARTLIV` = 2) are excluded;
2. have sex recorded as male or female (`SEX`).

**Partner's sex is not in the file**, so "who does it" is translated into "the woman" or "the man" by assuming a different-sex couple. Same-sex couples, a small share in most countries, are therefore misclassified rather than excluded. This is a stated limitation.

Sample sizes per country after each step are in `results/sample_flow.csv`. Totals: 45,762 respondents → 27,392 partnered → 26,897 with a known shared/not-shared status → 16,300 supporters with a known status.

## Who does each task

Q18a–f ask who does each task (`v39`–`v44`): 1 always me, 2 usually me, 3 about equal or both together, 4 usually my spouse/partner, 5 always my spouse/partner, 6 done by a third person. Codes -4, -8 and -9 (not applicable, can't choose, no answer) are missing.

Using the respondent's sex, each answer becomes **woman**, **man**, **equal**, or **third person**. Example: a man answering "usually my partner" → the woman does it.

| Item | Task |
|---|---|
| `v39` | Doing the laundry |
| `v40` | Planning social/family activities (the one "invisible work" item) |
| `v41` | Caring for sick family members |
| `v42` | Shopping for groceries |
| `v43` | Household cleaning |
| `v44` | Preparing meals |

## Shared household

A household is **shared** if, among the tasks the couple does, **at least 50%** are done about equally or mostly by the man.

- Tasks done by a third person are left out of the share: they say nothing about how the couple splits the rest. In practice this rarely changes anything: a third person does on average 7% of tasks in South Africa, 3% in India, and less elsewhere.
- Fewer than **3** usable task answers → shared is left missing, not guessed.
- Session 3 reports results at 40% and 60% as well, plus an **hours-based check**: the woman's share of the couple's weekly household-work hours, from the respondent's own hours (`v34`) and the hours they report for their partner (`v36`), both capped at 95.

## Supporter

A respondent is a **supporter** if they **disagree or strongly disagree** (codes 4–5) with Q1f (`v6`): *"A man's job is to earn money; a woman's job is to look after the home and family."* "Neither agree nor disagree" (3) counts as not a supporter; "can't choose" and "no answer" (-8, -9) are missing.

**Why this item:**
- Rejecting it means rejecting the gendered split of paid and unpaid work *in words*. Checking whether the respondent's own home splits the housework is then the cleanest say–do test.
- It is a long-standing ISSP gender-attitude item, which keeps the definition usable for the 1988–2022 trend in v1.1 (to be confirmed in the cumulation file).
- The item originally planned ("both the man and the woman should contribute to household income") is not in ISSP 2022.

**Sensitivity checks (Session 3):**
- `v20` = 3: mother and father should provide for the family financially *equally*. Supporters by this item range from 18% (India) to 85% (Spain).
- `v10` = 1 or 2: a woman should work full- or part-time when the youngest child is at school. This is a very low bar, met by 70% (Philippines) to 100% of respondents, and is closest to the "free to work outside the home" framing in Bursztyn et al.

For comparison, supporters by the main item (`v6`) range from 9% (Philippines) to 90% (Norway); India 23%. The plan's premise that "most people say they support women working" holds for the low-bar item but **not** for `v6` in about a third of countries. That is itself a finding to report.

## Groups (supporters only)

| Label | Meaning |
|---|---|
| **True egalitarian** | Supporter **and** shared household |
| **Unshared supporter** | Supporter whose household does **not** meet the shared threshold |

The plan's working name was "say-only supporter." The data label is neutral because it describes the household, not the respondent's sincerity: a woman who rejects the gendered split but whose husband doesn't share the work is not saying one thing and doing another. Results are reported **separately for men and women**, and the say–do gap is led by men's answers.

**Small groups:** where a country has fewer than **50** supporters of one sex, that sex's estimate is shown with its (wide) interval but is flagged and left out of rankings. This applies to six groups:
- Men: Bulgaria (36), the Philippines (38), Hungary (42), Slovakia (47).
- Women: the Philippines (40), Slovakia (47).

## Weights

- Weight variable: **`WEIGHT_COM`** (combination of all design and post-stratification weights). All values are positive.
- Eight countries supply no weights; their weight is 1 for everyone: **Switzerland, Iceland, Italy, Japan, Norway, Sweden, Slovenia, Thailand**. Their estimates are unweighted.
- Weights are rescaled to average 1 within each country, which doesn't change any within-country share.
- Confidence intervals: ISSP does not publish sampling clusters or strata, so CIs assume simple random sampling within each country, adjusted for weighting through the effective sample size. They are probably somewhat too narrow; this is stated wherever they appear.

## Model variables (Session 3)

| Name | Variable | Note |
|---|---|---|
| Age | `AGE` | |
| Education | `EDULEVEL` | ISCED simplified, 0–8 |
| In paid work (self, partner) | `WORK`, `SPWORK` | 1 = currently in paid work |
| Paid work hours (self, partner) | `WRKHRS`, `SPWRKHRS` | Not in paid work → **0 hours**, not missing |
| Any child at home | `HHTODD`, `HHCHILDR`, `HOMPOP`, `HHADULT` | 1 if any child under 18 lives in the household; see below |
| Own share judged fair | `v45` | Q19, 1 much more than fair … 5 much less |

**Any child at home.** The two children items decide when they can (either above 0 → 1; both 0 → 0). Otherwise household size minus adults decides (above 0 → 1; 0 → 0; negative → missing). Where all four items exist, the two rules agree for 99.4% of partnered respondents. The fallback is needed because:
- **NL** did not ask about children below school age (`HHTODD` = -1 for everyone);
- **AU** never uses 0 on either children item: -9 means "no answer *and* no children", so true zeros and real non-answers share one code. -9 is therefore kept as missing, not recoded to 0, and household composition fills it where known.

**Model features exclude** household-work hours (`v34`, `v36`), the task items (`v39`–`v44`), everything derived from them, and the fairness item (`v45`): they define or follow from the outcome. A test enforces this.

**Missing features** are multiply imputed (`IterativeImputer`, posterior draws, m = 20; the imputation model includes the outcome, sex, country and all features, not the weights) and estimates pooled with Rubin's rules. Complete-case results are reported alongside as a sensitivity check.

**There is no "who earns more" item**, so the plan's "woman's income share" is replaced by the couple's relative paid-work hours. Income variables are country-specific bands and are not used.

**Countries** are effect-coded (sum to zero): each country's odds ratio compares it with the average country (unweighted average of country effects), not with one reference country. Other coefficients are unchanged by this choice.

**Robustness:** the MI model is refitted once with the respondent's share of the couple's paid-work hours (own / (own + partner); 0.5 if both are 0) in place of the two absolute hour variables (`results/logit_odds_ratios_hours_share.csv`).

## Exploratory (added after 3b, not pre-registered)

*Written Nov 10, 2026, before fitting. Prompted by the Session 3b SHAP result: own and partner paid hours pointed in opposite directions for men and women, so the own/partner coding cancelled them out. Every result below is exploratory and must be labelled so.*

**Couple's paid hours** (replaces own and partner paid hours in the logistic model). From the **woman's share of the couple's weekly paid-work hours**: the woman's hours (the respondent's own if a woman, the partner's if a man) divided by both together, using `WRKHRS` and `SPWRKHRS` with 0 for anyone not in paid work.

| Level | Rule |
|---|---|
| **Roughly equal** (reference) | 0.4 ≤ woman's share ≤ 0.6 |
| Man works more | woman's share < 0.4 (includes a man as sole earner) |
| Woman works more | woman's share > 0.6 (includes a woman as sole earner) |
| Neither works for pay | both have 0 paid hours |

- **Sensitivity:** the same with cut-offs 0.45 and 0.55.
- Built after imputation, from the imputed hours, in each of the 20 imputed datasets.
- Other features: sex, age, education, any child at home, effect-coded country.
- **Own and partner work status are left out of the main version** (decided Nov 10, 2026, after the first fit). The couple's-hours variable already carries them: "neither works for pay" is exactly both work statuses at 0, and the other levels mix them. With them in, "neither" was unstable. Its CI (0.59–1.10) was much wider than the other levels', and it changed direction between cut-offs (0.81 → 1.09) although its members are the same in both. The version with work status is kept for comparison (columns ending `_ws`).
- Results: `results/logit_odds_ratios_couple_hours.csv`.

## Limitations of the model

- **Denmark's paid hours are mostly imputed.** 515 of 822 Danish supporters have no answer on their own paid-work hours. Under complete-case Denmark loses 69% of its rows; under MI its hours come largely from the imputation model, so Denmark's estimates lean on that model more than any other country's.
- **The sex odds ratio reflects who reports, not only behaviour.** Men describe their own share of the housework and women describe their partner's, and the two come from different households. Session 2's perception gap shows men and women describe the split differently, so part of the gap between men and women supporters is a reporting difference. It should not be read as women being less egalitarian, or as men's households being more equal.

## Household tool (Session 4)

The tool in `app/` asks two partners, separately, who does each of the 6 ISSP tasks (same wording and order as above) plus 4 invisible-work items that are not in ISSP: remembering birthdays and buying gifts, noticing when supplies are running out, booking appointments, keeping track of schedules. Every item uses the ISSP response scale.

**Positions.** Each answer is placed on one shared scale, from partner A's side:

| Position | Meaning | A's answer | B's answer |
|---|---|---|---|
| 0 | Always A | Always me | Always my partner |
| 1 | Usually A | Usually me | Usually my partner |
| 2 | About equal | About equal or both together | About equal or both together |
| 3 | Usually B | Usually my partner | Usually me |
| 4 | Always B | Always my partner | Always me |
| none | Third person | Done by a third person | Done by a third person |

**Agreement**, from the difference between the two positions:

| Difference | Label |
|---|---|
| 0 | agree |
| 1 | slightly different |
| 2 or more | disagree |

**Third person.** Both partners say a third person does it → **agree**. Only one says so → **disagree**, since one partner says the couple doesn't do the task at all.

**No survey comparison.** The tool compares the two partners in one household with each other only. It does not set their answers against the survey: setup asks for the two names and nothing else, and the reveal says it compares two people in one household, not a household with the survey. The survey figures are shown on the landing page and the Country view.

**Planner** (`app/planner.js`). After the reveal, each task gets an assignment and an optional number of hours a week for the whole task.

- **Starting assignment.** Taken from the answers only where both partners gave the same position: 0–1 → A, 2 → shared, 3–4 → B, both third person → someone else. Every other task starts as shared. No hours are filled in.
- **Splitting hours.** A or B → all hours to that partner. Shared or taking turns (alternate) → 50/50. Someone else → 0 for both. A task with no hours entered counts 0.
- **Hours.** A number from 0 to 168. A comma decimal is accepted ("2,5" = 2.5). Anything else is invalid and is flagged, not counted.
- **Modes.** Household: compares household hours only. Total: compares paid + household hours, and needs paid hours entered for both partners (0 is a valid entry). If either is missing, total mode is unavailable; a missing value is never treated as 0.
- **Gap.** A's hours minus B's; each partner's share of the couple's total (no share when the total is 0).
- **Suggestions.** Moves of a single task to A, B or shared that make the absolute gap smaller. At most one per task (its best move), sorted by how much they shrink the gap, at most 3. On a tie within a task, shared wins; ties between tasks keep task order. Tasks done by someone else, or with no hours, are never suggested. No suggestions in total mode without paid hours for both.

## What this does not measure

- **Couples.** Each respondent reports alone. Men's and women's answers come from different households, so any comparison between them is at the country level only.
- **Time per task.** The task items measure who usually does each task, not how long it takes. The hours items cover this only in total.
- **Childcare.** It is not among the task items.
- **Causes.** Every result is an association.

## Changelog

- Oct 23, 2026: definitions fixed before analysis.
- Nov 9, 2026: children in the model become one item, "any child at home", because `HHTODD` was never asked in NL (738 supporters would otherwise drop). Built from the children items, with household size minus adults as fallback.
- Nov 9, 2026: AU children items: -9 is **not** recoded to 0, since the codebook label is "no answer and no children" (both meanings in one code). Among AU supporters, 311 have -9 on both items; household composition sets 270 to no child and 5 to a child; 36 stay missing. A further 112 AU supporters with one item above 0 and the other -9 are now known to have a child.
- Nov 9, 2026: complete-case would drop 21.3% of supporters (14.3% after the two fixes above), so model features are multiply imputed, with complete-case as a sensitivity check.
- Nov 9, 2026: countries effect-coded (vs the average country) instead of dummy-coded against Austria, which lost 44% of its rows under complete-case and so distorted every country comparison there.
- Nov 9, 2026: small-groups list completed with Philippine women (n=40) and Slovak women (n=47). The rule (fewer than 50 → flagged, not ranked) is unchanged; the list had named only the men's groups.
- Nov 10, 2026: exploratory "couple's paid hours" variable defined (cut-offs 0.4/0.6, sensitivity 0.45/0.55) before fitting; see "Exploratory". Not pre-registered.
- Nov 10, 2026: exploratory couple's-hours model: own and partner work status dropped from the main version, because "neither works for pay" was unstable with them in (see "Exploratory"). The version with them is reported alongside.
- Nov 10, 2026: hours-based check fixed as shared if the woman does 40–60% of the couple's housework hours (both ends inclusive). The band was set in the Session 3c instructions before any hours-based result was computed.
- Nov 18, 2026: "Household tool" section added (positions, agreement rule, third-person rule, country figures). Changes no analysis result.
- Nov 23, 2026: planner rules added to "Household tool" (starting assignment, 50/50 split for shared and alternate, "someone else" counts 0 and is never suggested, household vs total mode, hours 0–168 with comma decimals, at most 3 suggestions, one per task, ties prefer shared). Changes no analysis result.
- Nov 29, 2026: country view (`app/data/say_do.json`) labels each ranked group by the existing rule in `harvest_hunt.sensitivity`: clear majority if the whole 95% CI is above 50%, clear minority if the whole CI is below 50% (`ci_high` < 0.5), unclear if the CI includes 50%. Small groups (n < 50) get no verdict and are not counted. The labels are read off the copied CIs; no estimate is recomputed. Changes no analysis result.
- Dec 1, 2026: country comparison removed from the household tool. The reveal no longer shows a country's figures per task or whether each answer counts as "the woman does it", and setup no longer asks for a country or which partner is the woman. The tool compares the two partners only. Changes no analysis result.

"""Export aggregate figures for the app in app/.

Usage (after scripts/say_do_gap.py has made results/perception_gap.json and
results/say_do_by_country.json):
    python scripts/export_app_data.py

Reads only those two results files (aggregate results). Never reads data/.

Writes (aggregate only, safe to commit):
    app/data/country_tasks.json   for the household tool
    app/data/say_do.json          for the country view (#/countries)

country_tasks.json
------------------

For each country and each of the 6 ISSP tasks: the weighted % of partnered men
and of partnered women saying the woman always or usually does it (third-person
answers excluded), plus the unweighted n per group. Rows flagged small_group in
Session 2 (fewer than MIN_GROUP respondents of one sex) get null percentages;
their n is kept so the app can say why.

Also writes a "summary" block: for sick care, the unweighted mean over countries
of the men's and women's percentages (the README's "54% against 38%"), so the
app loads these figures instead of hard-coding them.

say_do.json
-----------
results/say_do_by_country.json regrouped by country. Nothing is recomputed:
every share, CI bound, n, n_eff, small_group flag, clear_majority flag and rank
is copied as it is. Two things are added, both read off the copied values:
  - verdict per group, by the rule in harvest_hunt.sensitivity: clear_majority
    (whole CI above 50%, taken from the clear_majority flag), clear_minority
    (ci_high below 0.5), unclear (otherwise), null for small groups;
  - counts per sex of those verdicts (the page's headline numbers).
"""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "results" / "perception_gap.json"
OUT = ROOT / "app" / "data" / "country_tasks.json"
SAY_DO_RESULTS = ROOT / "results" / "say_do_by_country.json"
SAY_DO_OUT = ROOT / "app" / "data" / "say_do.json"

# Same order as definitions.md (v39-v44).
TASK_ORDER = ["laundry", "plan_activities", "care_sick", "groceries", "cleaning", "meals"]

COUNTRY_NAMES = {
    "AT": "Austria", "AU": "Australia", "BG": "Bulgaria", "CH": "Switzerland",
    "CZ": "Czechia", "DE": "Germany", "DK": "Denmark", "ES": "Spain",
    "FI": "Finland", "FR": "France", "GR": "Greece", "HR": "Croatia",
    "HU": "Hungary", "IL": "Israel", "IN": "India", "IS": "Iceland",
    "IT": "Italy", "JP": "Japan", "LT": "Lithuania", "NL": "Netherlands",
    "NO": "Norway", "NZ": "New Zealand", "PH": "Philippines", "PL": "Poland",
    "RU": "Russia", "SE": "Sweden", "SI": "Slovenia", "SK": "Slovakia",
    "TH": "Thailand", "TW": "Taiwan", "US": "United States", "ZA": "South Africa",
}


def pct(share: float) -> float:
    """Share (0-1) -> percent with one decimal."""
    return round(share * 100, 1)


SUMMARY_TASK = "care_sick"


def build_summary(countries: dict, task: str = SUMMARY_TASK) -> dict:
    """Unweighted mean over countries of men's and women's % for one task.

    Countries whose figures are suppressed (null) are left out of both means.
    """
    rows = [c["tasks"][task] for c in countries.values()
            if c["tasks"][task]["men_pct"] is not None]
    if not rows:
        raise ValueError(f"No unsuppressed countries for {task!r}")
    men = sum(r["men_pct"] for r in rows) / len(rows)
    women = sum(r["women_pct"] for r in rows) / len(rows)
    return {
        "task": task,
        "n_countries": len(rows),
        "men_pct_mean": round(men, 1),
        "women_pct_mean": round(women, 1),
        "note": "Unweighted mean over countries; each country counts once.",
    }


def build_country_tasks(results: dict) -> dict:
    """Turn perception_gap.json into the app's per-country lookup."""
    min_group = results["min_group"]
    countries: dict[str, dict] = {}
    for r in results["rows"]:
        code = r["country"]
        if code not in COUNTRY_NAMES:
            raise KeyError(f"No display name for country code {code!r}")
        if r["task"] not in TASK_ORDER:
            raise KeyError(f"Unknown task {r['task']!r}")
        # Session 2's rule, unchanged: flagged if either sex has fewer than min_group.
        small = bool(r["small_group"]) or min(r["men_n"], r["women_n"]) < min_group
        entry = countries.setdefault(code, {"name": COUNTRY_NAMES[code], "tasks": {}})
        entry["tasks"][r["task"]] = {
            "men_pct": None if small else pct(r["men_say_woman"]),
            "women_pct": None if small else pct(r["women_say_woman"]),
            "men_n": int(r["men_n"]),
            "women_n": int(r["women_n"]),
        }
    for code, entry in countries.items():
        missing = set(TASK_ORDER) - set(entry["tasks"])
        if missing:
            raise ValueError(f"{code} is missing tasks: {sorted(missing)}")
        entry["tasks"] = {t: entry["tasks"][t] for t in TASK_ORDER}
    return {
        "description": (
            "Per country and ISSP task: weighted % of partnered men and of partnered "
            "women saying the woman always or usually does it (third-person answers "
            "excluded). n is unweighted. Percentages are null where either sex has "
            f"fewer than {min_group} respondents. Men and women come from different "
            "households: a comparison of reports, not of couples."
        ),
        "source": results["data"],
        "computed": results["computed"],
        "min_group": min_group,
        "tasks": TASK_ORDER,
        "summary": build_summary(countries),
        "countries": dict(sorted(countries.items(), key=lambda kv: kv[1]["name"])),
    }


SEXES = ["man", "woman"]
# Fields copied unchanged from each row of say_do_by_country.json.
SAY_DO_FIELDS = ["share", "ci_low", "ci_high", "n", "n_eff", "small_group",
                 "clear_majority", "rank"]
VERDICTS = ["clear_majority", "clear_minority", "unclear"]


def verdict(row: dict) -> str | None:
    """Same rule as harvest_hunt.sensitivity; null for small groups (unranked)."""
    if row["small_group"]:
        return None
    if row["clear_majority"]:
        return "clear_majority"
    if row["ci_high"] < 0.5:
        return "clear_minority"
    return "unclear"


def build_say_do(results: dict) -> dict:
    """Regroup say_do_by_country.json by country for the country view."""
    countries: dict[str, dict] = {}
    for r in results["rows"]:
        code, sex = r["country"], r["sex"]
        if code not in COUNTRY_NAMES:
            raise KeyError(f"No display name for country code {code!r}")
        if sex not in SEXES:
            raise KeyError(f"Unknown sex {sex!r}")
        entry = countries.setdefault(code, {"code": code, "name": COUNTRY_NAMES[code]})
        if sex in entry:
            raise ValueError(f"Duplicate row for {code} {sex}")
        group = {f: r[f] for f in SAY_DO_FIELDS}
        if group["small_group"] and group["rank"] is not None:
            raise ValueError(f"{code} {sex} is a small group but has a rank")
        if not group["small_group"] and group["rank"] is None:
            raise ValueError(f"{code} {sex} is not a small group but has no rank")
        group["verdict"] = verdict(group)
        entry[sex] = group
    for code, entry in countries.items():
        missing = [s for s in SEXES if s not in entry]
        if missing:
            raise ValueError(f"{code} is missing {missing}")

    counts = {}
    for sex in SEXES:
        groups = [c[sex] for c in countries.values()]
        c = {v: sum(g["verdict"] == v for g in groups) for v in VERDICTS}
        c["ranked"] = sum(c.values())
        c["small_group"] = sum(g["small_group"] for g in groups)
        counts[sex] = c

    return {
        "description": results["description"],
        "note": ("Men and women come from different households: a gap in reports, "
                 "not proof that partners disagree."),
        "verdicts": ("clear_majority: whole 95% CI above 50%. clear_minority: whole "
                     "CI below 50%. unclear: the CI includes 50%. Small groups "
                     f"(fewer than {results['min_group']} respondents) have no "
                     "verdict and no rank."),
        "source": results["data"],
        "computed": results["computed"],
        "min_group": results["min_group"],
        "counts": counts,
        "countries": [countries[k] for k in sorted(countries, key=lambda k: COUNTRY_NAMES[k])],
    }


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    results = json.loads(RESULTS.read_text(encoding="utf-8"))
    out = build_country_tasks(results)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    nulls = sum(t["men_pct"] is None for c in out["countries"].values() for t in c["tasks"].values())
    print(f"Wrote {OUT.relative_to(ROOT)}: {len(out['countries'])} countries x "
          f"{len(out['tasks'])} tasks, {nulls} suppressed (n < {out['min_group']}).")

    say_do = build_say_do(json.loads(SAY_DO_RESULTS.read_text(encoding="utf-8")))
    write_json(SAY_DO_OUT, say_do)
    small = sum(say_do["counts"][s]["small_group"] for s in SEXES)
    print(f"Wrote {SAY_DO_OUT.relative_to(ROOT)}: {len(say_do['countries'])} countries x "
          f"{len(SEXES)} sexes, {small} small groups (n < {say_do['min_group']}).")


if __name__ == "__main__":
    main()

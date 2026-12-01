"""The app export: percentages, small-group suppression, task order."""

import importlib.util
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "export_app_data.py"
spec = importlib.util.spec_from_file_location("export_app_data", SCRIPT)
export = importlib.util.module_from_spec(spec)
spec.loader.exec_module(export)


def row(task, men_n=100, women_n=100, small=False, country="AT"):
    return {"country": country, "task": task, "men_say_woman": 0.4567,
            "women_say_woman": 0.71234, "men_n": men_n, "women_n": women_n,
            "small_group": small}


def results(rows):
    return {"data": "ISSP test", "computed": "2026-01-01", "min_group": 50, "rows": rows}


def test_percentages_and_task_order():
    rows = [row(t) for t in reversed(export.TASK_ORDER)]
    out = export.build_country_tasks(results(rows))
    at = out["countries"]["AT"]
    assert at["name"] == "Austria"
    assert list(at["tasks"]) == export.TASK_ORDER
    assert at["tasks"]["laundry"] == {"men_pct": 45.7, "women_pct": 71.2,
                                      "men_n": 100, "women_n": 100}


def test_small_group_is_null_but_keeps_n():
    rows = [row(t) for t in export.TASK_ORDER]
    rows[0] = row("laundry", men_n=49)          # below threshold, even if unflagged
    rows[1] = row("plan_activities", small=True)
    out = export.build_country_tasks(results(rows))
    tasks = out["countries"]["AT"]["tasks"]
    assert tasks["laundry"]["men_pct"] is None and tasks["laundry"]["women_pct"] is None
    assert tasks["laundry"]["men_n"] == 49
    assert tasks["plan_activities"]["men_pct"] is None
    assert tasks["care_sick"]["men_pct"] == 45.7


def test_missing_task_raises():
    with pytest.raises(ValueError):
        export.build_country_tasks(results([row("laundry")]))


def test_summary_is_unweighted_mean_over_unsuppressed_countries():
    rows = []
    for code, men, women in [("AT", 0.30, 0.50), ("DE", 0.40, 0.60)]:
        for t in export.TASK_ORDER:
            r = row(t, country=code)
            r["men_say_woman"], r["women_say_woman"] = men, women
            rows.append(r)
    for t in export.TASK_ORDER:                 # a suppressed country is left out
        rows.append(row(t, country="FR", men_n=10))
    s = export.build_country_tasks(results(rows))["summary"]
    assert s["task"] == "care_sick"
    assert s["n_countries"] == 2
    assert s["men_pct_mean"] == 35.0 and s["women_pct_mean"] == 55.0


def test_committed_app_data_matches_readme_figures():
    """The app's JSON must give the README's 38% (men) and 54% (women), 32 countries."""
    import json
    data = json.loads(export.OUT.read_text(encoding="utf-8"))
    s = data["summary"]
    assert s["n_countries"] == 32
    assert round(s["men_pct_mean"]) == 38 and round(s["women_pct_mean"]) == 54


# --- say_do.json (country view) --------------------------------------------

def sd_row(country, sex, share=0.6, lo=0.55, hi=0.65, n=100, small=False, rank=1,
           clear=True):
    return {"country": country, "sex": sex, "share": share, "ci_low": lo, "ci_high": hi,
            "n": n, "n_eff": n * 0.9, "small_group": small, "majority": share > 0.5,
            "clear_majority": clear, "rank": None if small else rank}


def sd_results(rows):
    return {"description": "test", "data": "ISSP test", "computed": "2026-01-01",
            "min_group": 50, "rows": rows}


def test_say_do_copies_values_unchanged():
    rows = [sd_row("DE", "man", 0.6355, 0.5841, 0.6839, n=402, rank=21),
            sd_row("DE", "woman", 0.4778, 0.427, 0.529, n=411, rank=12, clear=False)]
    out = export.build_say_do(sd_results(rows))
    de = out["countries"][0]
    assert de["code"] == "DE" and de["name"] == "Germany"
    for r in rows:
        for f in export.SAY_DO_FIELDS:
            assert de[r["sex"]][f] == r[f], f


def test_say_do_verdicts_and_counts():
    rows = [sd_row("AT", "man"),                                            # clear majority
            sd_row("AT", "woman", 0.40, 0.35, 0.45, clear=False),           # clear minority
            sd_row("DE", "man", 0.52, 0.45, 0.59, clear=False),             # unclear
            sd_row("DE", "woman", 0.30, 0.20, 0.45, n=40, small=True, clear=False)]
    out = export.build_say_do(sd_results(rows))
    by = {c["code"]: c for c in out["countries"]}
    assert by["AT"]["man"]["verdict"] == "clear_majority"
    assert by["AT"]["woman"]["verdict"] == "clear_minority"
    assert by["DE"]["man"]["verdict"] == "unclear"
    assert by["DE"]["woman"]["verdict"] is None      # small: kept, flagged, no verdict
    assert by["DE"]["woman"]["share"] == 0.30
    assert out["counts"]["man"] == {"clear_majority": 1, "clear_minority": 0, "unclear": 1,
                                    "ranked": 2, "small_group": 0}
    assert out["counts"]["woman"] == {"clear_majority": 0, "clear_minority": 1, "unclear": 0,
                                      "ranked": 1, "small_group": 1}


@pytest.mark.parametrize("rows", [
    [sd_row("AT", "man")],                                                  # woman missing
    [sd_row("AT", "man"), sd_row("AT", "man"), sd_row("AT", "woman")],      # duplicate
    [sd_row("XX", "man"), sd_row("XX", "woman")],                           # unknown code
    [sd_row("AT", "man"), sd_row("AT", "other")],                           # unknown sex
])
def test_say_do_rejects_bad_input(rows):
    with pytest.raises((KeyError, ValueError)):
        export.build_say_do(sd_results(rows))


def test_committed_say_do_matches_results_file():
    """app/data/say_do.json is an exact regrouping of results/say_do_by_country.json."""
    import json
    src = json.loads(export.SAY_DO_RESULTS.read_text(encoding="utf-8"))
    app = json.loads(export.SAY_DO_OUT.read_text(encoding="utf-8"))
    assert app == export.build_say_do(src)       # re-run the export if this fails
    by = {c["code"]: c for c in app["countries"]}
    assert len(by) == 32
    for r in src["rows"]:
        for f in export.SAY_DO_FIELDS:
            assert by[r["country"]][r["sex"]][f] == r[f]
    small = sorted((c, s) for c, e in by.items() for s in export.SEXES if e[s]["small_group"])
    assert small == [("BG", "man"), ("HU", "man"), ("PH", "man"), ("PH", "woman"),
                     ("SK", "man"), ("SK", "woman")]
    # Headline counts in the finish plan (Session 5b).
    assert app["counts"]["man"] == {"clear_majority": 22, "clear_minority": 1, "unclear": 5,
                                    "ranked": 28, "small_group": 4}
    assert app["counts"]["woman"] == {"clear_majority": 6, "clear_minority": 8, "unclear": 16,
                                      "ranked": 30, "small_group": 2}


# --- sample_flow.json (landing story) ---------------------------------------

FLOW_CSV = """,all_respondents,partnered,shared_known,supporter_known,supporters
AT,100,60,58,57,40
DE,200,120,119,118,80
TOTAL,300,180,177,175,120
"""


def test_sample_flow_takes_four_steps_from_total_row():
    out = export.build_sample_flow(FLOW_CSV)
    assert out["steps"] == [{"column": "all_respondents", "n": 300},
                            {"column": "partnered", "n": 180},
                            {"column": "shared_known", "n": 177},
                            {"column": "supporters", "n": 120}]
    assert out["source"] == "results/sample_flow.csv"


@pytest.mark.parametrize("text", [
    "",                                                                      # empty
    FLOW_CSV.replace("TOTAL", "ALL"),                                        # no TOTAL row
    FLOW_CSV + "TOTAL,300,180,177,175,120\n",                                # two TOTAL rows
    FLOW_CSV.replace("shared_known", "shared"),                              # column missing
    FLOW_CSV.replace("TOTAL,300,180,177", "TOTAL,300,180,190"),              # grows
])
def test_sample_flow_rejects_bad_input(text):
    with pytest.raises((KeyError, ValueError)):
        export.build_sample_flow(text)


def test_committed_sample_flow_matches_results_file():
    """app/data/sample_flow.json is the TOTAL row of results/sample_flow.csv."""
    import json
    app = json.loads(export.SAMPLE_FLOW_OUT.read_text(encoding="utf-8"))
    assert app == export.build_sample_flow(export.SAMPLE_FLOW_CSV.read_text(encoding="utf-8"))
    assert [s["n"] for s in app["steps"]] == [45762, 27392, 26897, 16300]

# python3 -I tools/llmemorylane/v2/records.py <epoch all_ai_models.csv> [--write] [--events path/to/events.json]
#   curl -sS -o /tmp/llml-epoch.csv https://epoch.ai/data/all_ai_models.csv
# Each stop's `record`: the largest known neural-network training run published by the stop's date
# (the stop's own run if bigger). Prints differences; --write saves them.
import csv, json, sys, calendar, os
CSV = sys.argv[1]
EVENTS = sys.argv[sys.argv.index("--events") + 1] if "--events" in sys.argv else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../static/llmemorylane/data/events.json")
NON_NEURAL = {"Theseus", "SB-LM", "KN-LM", "SNM-skip", "Conditional Maximum Entropy Model (Gigaworld)", "Pandemonium (morse)"}  # issue 40
LABEL = {"Minerva (540B)": "PaLM / Minerva (540B)", "FLAN 137B": "LaMDA-PT / FLAN 137B"}  # cumulative fine-tunes
PUB_DATE = {"AlphaGo Fan": "2016-01-27"}  # compute first public in the Nature paper
runs = []
for r in csv.DictReader(open(CSV, encoding="utf-8")):
    try: f = float(r["Training compute (FLOP)"])
    except ValueError: continue
    m, d = r["Model"], r["Publication date"].strip()
    if m in NON_NEURAL or not d: continue
    runs.append((PUB_DATE.get(m, d), f, LABEL.get(m, m), r["Confidence"]))
runs.sort()
def record_for(e):
    y, *rest = e["date"].split("-")
    hi = e["date"] if len(rest) == 2 else f"{y}-12-31" if not rest else f"{y}-{rest[0]}-{calendar.monthrange(int(y), int(rest[0]))[1]:02d}"
    best = None
    for d, f, m, c in runs:
        if d > hi: break
        if best is None or f > best[1]: best = (d, f, m, c)
    rec = best and {"model": best[2], "flop": best[1], "date": best[0], "estimate": {"Likely": "epoch-likely", "Speculative": "epoch-speculative"}.get(best[3])}
    if e.get("compute_flop") and (rec is None or e["compute_flop"] > rec["flop"]):
        rec = {"model": e.get("compute_of") or e["title"], "flop": e["compute_flop"], "date": e["date"], "estimate": e.get("estimate") if e.get("estimate") != "leaked" else None}
    return rec
events = json.load(open(EVENTS, encoding="utf-8"))
changed = 0
for e in events:
    new = record_for(e)
    if new != e.get("record"):
        changed += 1
        print(f"{e['id']}: {json.dumps(e.get('record'), ensure_ascii=False)}\n  -> {json.dumps(new, ensure_ascii=False)}")
        e["record"] = new
print(f"{changed} of {len(events)} records differ from {CSV}" + ("" if not changed or "--write" in sys.argv else " (dry run; add --write to save)"))
if changed and "--write" in sys.argv:
    with open(EVENTS, "w", encoding="utf-8") as f:
        json.dump(events, f, ensure_ascii=False, indent=2); f.write("\n")
    print("wrote", EVENTS)

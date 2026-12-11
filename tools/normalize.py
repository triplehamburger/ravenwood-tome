#!/usr/bin/env python3
"""Normalize extracted world JSON into the app's data/worlds/<slug>.json shape.

Input:  data/worlds/_raw/<slug>.json  (raw RSC payload dumps; may be partial)
Output: data/worlds/<slug>.json       {worldSlug, worldName, description, source, quests[]}
        data/worlds.json               index: [{slug,name,arc,kind,quests}]

Run: python3 tools/normalize.py
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "worlds", "_raw")
OUT = os.path.join(ROOT, "data", "worlds")

# Arc assignment mirrors spiraltracker.com's world order.
ARCS = [
    ("Arc I", [("wizardcity", "Wizard City", "main"), ("krokotopia", "Krokotopia", "main"),
               ("marleybone", "Marleybone", "main"), ("mooshu", "MooShu", "main"),
               ("dragonspyre", "Dragonspyre", "main")]),
    ("Arc I Side Worlds", [("aquila", "Aquila", "side"), ("grizzleheim", "Grizzleheim", "side"),
                           ("wintertusk", "Wintertusk", "side"), ("wysteria", "Wysteria", "side")]),
    ("Arc II", [("celestia", "Celestia", "main"), ("zafaria", "Zafaria", "main"),
                ("avalon", "Avalon", "main"), ("azteca", "Azteca", "main"),
                ("khrysalis", "Khrysalis", "main")]),
    ("Arc III", [("polaris", "Polaris", "main"), ("mirage", "Mirage", "main"),
                 ("empyrea", "Empyrea", "main")]),
    ("Arc III Side World", [("catacombs", "Catacombs", "side")]),
    ("Arc IV", [("karamelle", "Karamelle", "main"), ("lemuria", "Lemuria", "main"),
                ("novus", "Novus", "main"), ("wallaru", "Wallaru", "main"),
                ("selenopolis", "Selenopolis", "main")]),
    ("Arc V", [("darkmoor", "Darkmoor", "main"), ("ahmarra", "Ahmarra", "main")]),
]

KEEP_FIELDS = ("id", "name", "area", "steps", "instance", "gold", "xp", "unlocks")


def normalize_quest(q):
    out = {}
    for f in KEEP_FIELDS:
        if f in q:
            out[f] = q[f]
    # strip heavy/irrelevant nested data from nerothon, keep nothing else
    steps = []
    for s in q.get("steps", []):
        step = {"type": s.get("type")}
        if s.get("description"):
            step["description"] = s["description"]
        steps.append(step)
    out["steps"] = steps
    if "id" not in out or "name" not in out:
        return None
    return out


def main():
    if not os.path.isdir(RAW):
        print(f"no raw dir at {RAW}; nothing to do")
        return 1
    index = []
    for arc_name, worlds in ARCS:
        for slug, name, kind in worlds:
            path = os.path.join(RAW, f"{slug}.json")
            if not os.path.exists(path):
                print(f"MISSING {slug} ({name})")
                continue
            data = json.load(open(path))
            quests = [normalize_quest(q) for q in data.get("quests", [])]
            quests = [q for q in quests if q]
            # The source site repeats some quest ids (e.g. Krokotopia "Retribution");
            # dedupe by id, keeping the first occurrence.
            seen = set()
            deduped = []
            for q in quests:
                if q["id"] in seen:
                    continue
                seen.add(q["id"])
                deduped.append(q)
            quests = deduped
            world_file = {
                "worldSlug": slug,
                "worldName": data.get("worldName", name),
                "description": data.get("description"),
                "source": f"https://spiraltracker.com/{slug} (web.archive.org snapshot, retrieved 2026-12-11)",
                "quests": quests,
            }
            with open(os.path.join(OUT, f"{slug}.json"), "w") as f:
                json.dump(world_file, f, indent=1)
            index.append({"slug": slug, "name": name, "arc": arc_name, "kind": kind,
                          "quests": len(quests)})
            print(f"ok {slug}: {len(quests)} quests")
    with open(os.path.join(ROOT, "data", "worlds.json"), "w") as f:
        json.dump(index, f, indent=1)
    print(f"wrote index with {len(index)} worlds")
    return 0


if __name__ == "__main__":
    sys.exit(main())

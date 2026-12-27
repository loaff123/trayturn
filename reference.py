"""Independent exhaustive check. Run python3 -B reference.py with Python 3.10+."""

import copy
import json
import random
import subprocess
from collections import Counter
from itertools import chain, pairwise, permutations, product
from pathlib import Path

SEED = 20261227


def cases():
    rng = random.Random(SEED)
    for size, free, variant in product(range(3, 8), range(1, 7), range(8)):
        codes = [str(n) for n in rng.sample(range(100, 1000), size)]
        groups = []
        # Cover the full sample set before adding random or repeated triples.
        for start in range(0, size, 3):
            group = codes[start:start + 3]
            group += rng.sample([c for c in codes if c not in group], 3 - len(group))
            groups.append(group)
        total = max(free, len(groups)) + variant % 4
        while len(groups) < total:
            if variant >= 4 and len(groups) == total - 1:
                group = groups[0].copy()
                if variant % 2:
                    group.reverse()
            else:
                group = rng.sample(codes, 3)
            groups.append(group)
        rows = [dict(id=f"T{i+1}", codes=g, locked=i >= free)
                for i, g in enumerate(groups)]
        rng.shuffle(rows)
        yield rows


def score(orders):
    # enumerate starts afresh for every order, as does pairwise (no wraparound).
    def collisions(cells):
        return sum(n * (n - 1) // 2 for n in Counter(cells).values())

    return (collisions(chain.from_iterable(map(enumerate, orders))),
            collisions(chain.from_iterable(map(pairwise, orders))))


def exhaustive(rows):
    choices = [[r["codes"]] if r["locked"] else permutations(r["codes"]) for r in rows]
    best = (float("inf"), float("inf"))
    min_q = float("inf")
    ties = 0
    for orders in product(*choices):
        cost = score(orders)
        min_q = min(min_q, cost[1])
        if cost < best:
            best, ties = cost, 1
        elif cost == best:
            ties += 1
    # The minimum Q over all orders can be smaller than Q at minimum P.
    return best, (best[0], min_q), ties


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check(rows, report, reference):
    best, minima, _ = reference
    output = report["trays"]
    require(len(rows) == len(output), "tray count")
    for old, new in zip(rows, output):
        require(new["id"] == old["id"] and old["locked"] is new["locked"], "identity")
        require(sorted(new["codes"]) == sorted(old["codes"]), "membership")
        require(not old["locked"] or new["codes"] == old["codes"], "locked order")
    for key, trays in (("before", rows), ("after", output)):
        cost = report[key]["cost"]
        actual = score([t["codes"] for t in trays])
        require(cost == list(actual) and all(type(x) is int for x in cost), key)
    require(tuple(report["after"]["cost"]) == best, "suboptimal")
    lower = report["lower"]
    require(len(lower) == 2 and all(type(x) is int and 0 <= x <= m
                                    for x, m in zip(lower, minima)), "lower")
    require(report["proven"] is True, "proof")


def negative_controls(rows, report, reference):
    controls = {}
    for error in ("tray count", "identity", "membership", "locked order",
                  "before", "after", "suboptimal", "lower", "proof"):
        bad = copy.deepcopy(report)
        trays = bad["trays"]
        if error == "tray count":
            trays.pop()
        elif error == "identity":
            trays.reverse()
        elif error == "membership":
            trays[0]["codes"][0] = trays[0]["codes"][1]
        elif error == "locked order":
            next(t for t in trays if t["locked"])["codes"].reverse()
        elif error in ("before", "after"):
            bad[error]["cost"][0] += 1
        elif error == "suboptimal":
            bad["trays"] = rows
            bad["after"]["cost"] = bad["before"]["cost"]
        elif error == "lower":
            bad["lower"][1] = reference[1][1] + 1
        elif error == "proof":
            bad["proven"] = False
        try:
            check(rows, bad, reference)
        except ValueError as exc:
            require(str(exc) == error, f"unexpected failure for {error}: {exc}")
            controls[error] = "rejected"
        else:
            raise ValueError(f"accepted corruption: {error}")
    return controls


def main():
    inputs = list(cases())
    result = subprocess.run(["node", "batch.mjs"], input=json.dumps(inputs), text=True,
                            capture_output=True, check=True, cwd=Path(__file__).parent)
    reports = json.loads(result.stdout)
    require(isinstance(reports, list) and len(inputs) == len(reports), "report count")
    stats = Counter()
    controls = None
    for i, (rows, report) in enumerate(zip(inputs, reports)):
        ref = exhaustive(rows)
        try:
            check(rows, report, ref)
        except (KeyError, ValueError, TypeError) as exc:
            raise ValueError(f"case {i}: {exc}, expected {ref}, input {rows}") from exc
        free = sum(not t["locked"] for t in rows)
        locked = free < len(rows)
        stats["cases"] += 1
        stats["orders"] += 6 ** free
        stats["with_locks"] += locked
        stats["with_ties"] += ref[2] > 1
        stats["with_repeated_memberships"] += len({frozenset(t["codes"]) for t in rows}) < len(rows)
        stats["with_conflicting_minima"] += ref[0] != ref[1]
        if controls is None and locked and report["before"]["cost"] != report["after"]["cost"]:
            controls = negative_controls(rows, report, ref)
    require(controls and stats["cases"] >= 240, "coverage")
    print(json.dumps(dict(seed=SEED, **stats, rejected_corruptions=list(controls),
                          exact_matches=stats["cases"]), sort_keys=True))


if __name__ == "__main__":
    main()

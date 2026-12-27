"""Independent full fixed-effects matrix with one indicator per tray."""
from fractions import Fraction
from itertools import combinations
from pathlib import Path
import json
import subprocess
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from reference import cases


def full(rows):
    codes = sorted({x for r in rows for x in r['codes']})
    n, m = len(codes), len(rows)
    width = 2*n + m + 3
    matrix = []
    for t, tray in enumerate(rows):
        for j, item in enumerate(tray['codes']):
            a = [0]*width
            a[t] = a[m+j] = a[m+3+codes.index(item)] = 1
            if j:
                a[m+3+n+codes.index(tray['codes'][j-1])] = 1
            matrix.append(list(map(Fraction, a)))
    pivots = []
    for col in range(width):
        r = len(pivots)
        i = next((k for k in range(r, len(matrix)) if matrix[k][col]), None)
        if i is None:
            continue
        matrix[i], matrix[r] = matrix[r], matrix[i]
        matrix[r] = [x / matrix[r][col] for x in matrix[r]]
        for s, row in enumerate(matrix):
            if s != r and row[col]:
                matrix[s] = [x-row[col]*y for x,y in zip(row, matrix[r])]
        pivots.append(col)
    # A direct contrast is estimable iff it annihilates the entire null space.
    unresolved = set()
    for c in set(range(width))-set(pivots):
        v = [0]*width
        v[c] = 1
        for r, p in enumerate(pivots):
            v[p] = -matrix[r][c]
        for i,j in combinations(range(n), 2):
            if v[m+3+i] != v[m+3+j]:
                unresolved.add((codes[i], codes[j]))
    return len(pivots)-m, 3*m-len(pivots), unresolved


if __name__ == '__main__':
    samples = list(cases()) + [x['rows'] for x in json.loads(Path('evidence/benchmark.json').read_text())['examples']]
    reports = json.loads(subprocess.run(['node','batch.mjs','safe'], input=json.dumps(samples),
                                        capture_output=True, text=True, check=True).stdout)
    checked = saved = 0
    for rows, report in zip(samples, reports, strict=True):
        z, alt = report['balance'], report['alternative']
        checks = [(rows,z['designBefore']), (z['trays'],z['designAfter'])]
        if alt:
            checks.append((alt['trays'],alt['designAfter']))
            saved += 1
        for trays, info in checks:
            rank, df, pairs = full(trays)
            assert rank == info['rankAfterTrayRemoval'] and df == info['residualDF']
            assert sorted(pairs) == sorted(map(tuple,info['unresolved']))
            checked += 1
        assert not z["designBefore"]["residualDF"] or df>0
        assert pairs.issubset(set(map(tuple,z['designBefore']['unresolved'])))
    print(json.dumps(dict(cases=len(reports), matrices=checked, alternatives=saved)))

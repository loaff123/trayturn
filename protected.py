"""Try to disprove protected optimality by checking every strictly better order."""
from itertools import product, permutations
import sys
from pathlib import Path
import json
sys.path.insert(0, str(Path(__file__).resolve().parent))
from rankcheck import full
from reference import score

data = json.loads(Path('evidence/benchmark.json').read_text())
results = []
for example in data['examples']:
    i, rows = example['i'], example['rows']
    answer = data['logs'][i]['recommended']
    if not answer['attempts'] or sum(not row['locked'] for row in rows)>5:
        continue
    assert answer['protectedProven']
    _, df, gaps = full(rows)
    choices = [[r['codes']] if r['locked'] else permutations(r['codes']) for r in rows]
    better = total = 0
    for codes in product(*choices):
        total += 1
        if score(codes) >= tuple(answer['cost']):
            continue
        better += 1
        _, new_df, new_gaps = full([dict(r, codes=x) for r,x in zip(rows,codes)])
        assert (df and not new_df) or new_gaps - gaps, (i, codes)
    results.append([i, total, better, answer['cost']])
assert len(results)>=5
print(json.dumps(results))

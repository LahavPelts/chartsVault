"""Runs every recipe in JavaScript and in Python and checks that both give the same answer.

    python guide/test_recipes.py        (needs Node.js, pandas and numpy)
"""
import json
import subprocess
import sys
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import recipes  # noqa: E402


def load(name):
    return json.loads((HERE.parent / name).read_text(encoding='utf-8')) if name.endswith('.json') else recipes.load(name)


def same(a, b, tolerance):
    a_blank, b_blank = (v is None or (isinstance(v, float) and v != v) for v in (a, b))
    if a_blank or b_blank:
        return a_blank and b_blank
    if isinstance(a, (int, float)):
        return abs(float(a) - float(b)) <= max(tolerance, 1e-6 * abs(float(a)), 1e-6)
    return str(a) == str(b)


def compare(js, py, tolerance):
    """Returns a list of differences. The order of rows only has to match where values are not tied."""
    if isinstance(js, str):
        return [] if js.strip() == py.strip() else ['the text differs']
    py = py.astype(object).where(py.notna(), None).to_dict('records')
    if len(js) != len(py):
        return [f'{len(js)} rows in JavaScript, {len(py)} in Python']
    key = 'team' if tolerance and 'team' in js[0] else None  # simulated: compare team by team
    if key:
        other = {r[key]: r for r in py}
        js = [r for r in js if r[key] in other]
        py = [other[r[key]] for r in js]
    elif 'team' in js[0] and 'event' not in js[0]:  # rows that tie to the last decimal may swap places
        place = {r['team']: i for i, r in enumerate(py)}
        ties = [i for i, r in enumerate(js) if r['team'] != py[i]['team']]
        for i in ties:
            j = place.get(js[i]['team'])
            if j is None or not any(same(js[i][c], py[i][c], tolerance) and same(py[j][c], js[j][c], tolerance) for c in js[0] if isinstance(js[i][c], float)):
                return [f'row {i + 1}: team {js[i]["team"]} / {py[i]["team"]}']
        py = [py[place[r['team']]] for r in js] if ties else py
    out = []
    for i, (a, b) in enumerate(zip(js, py)):
        if set(a) != set(b):
            return [f'columns differ: {sorted(set(a) ^ set(b))}']
        out += [f'row {i + 1} {c}: {a[c]} / {b[c]}' for c in a if not same(a[c], b[c], tolerance)]
    return out


def main():
    run = subprocess.run(['node', str(HERE / 'run.mjs')], capture_output=True, text=True, encoding='utf-8', check=True)
    wrong = 0
    for r in json.loads(run.stdout):
        try:
            answer = getattr(recipes, r['py'])(**{k: load(f) for k, f in r['files'].items()})
            problems = compare(r['answer'], answer, r['approx'])
        except Exception as error:  # show every recipe, not only the first that fails
            problems = [f'{type(error).__name__}: {error}']
        wrong += bool(problems)
        print(('ok   ' if not problems else 'FAIL ') + r['py'] + ''.join(f'\n       {p}' for p in problems[:4]))
    print(f'{wrong} recipes differ' if wrong else 'All recipes give the same answer in both languages')
    return 1 if wrong else 0


if __name__ == '__main__':
    pd.set_option('future.no_silent_downcasting', True)
    sys.exit(main())

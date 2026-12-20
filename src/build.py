"""Build a self-contained page and cross-check a fictional deciding game."""

import json
from itertools import product
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / 'fixtures'
SOURCE = ROOT / 'src'


def unit(number):
    return f'Unit {number:02d}'


def deciding_game():
    """Play two more games. Unit 47 is available again after Game 4."""
    series = json.loads((FIXTURES / 'series-1-1.json').read_text(encoding='utf-8'))
    games = series[:2]
    for start, winner in [(22, 'A'), (32, 'B')]:
        bans = [''] * 10
        if winner == 'B':
            bans[0] = unit(47)
        games.append({'picks': [unit(i) for i in range(start, start + 10)], 'winner': winner, 'bans': bans})
    games.append({'picks': [''] * 10, 'winner': None, 'bans': [''] * 10})
    locked = [name for game in games[:-1] for name in game['picks']]
    if len(set(locked)) != 40 or unit(47) in locked:
        raise ValueError("Unexpected Game 5 history")
    return games


def scenarios(series):
    """Count assignments independently of the browser's role-subset test."""
    locked = {name for game in series[:-1] for name in game['picks']}
    pools = [[1, 42, 43], [12, 42, 43], [22, 44, 45], [32, 46, 48], [41, 47, 49]]
    drills = []
    for backup in [False, True]:
        candidates = [[unit(n) for n in pool] for pool in pools]
        if backup:
            candidates[1].append(unit(50))
        available = [sorted(set(pool) - locked) for pool in candidates]
        assignments = [set(row) for row in product(*available) if len(set(row)) == 5]
        losses = {name: sum(name not in row for row in assignments) for name in sorted(set().union(*available))}
        drills.append({'pools': candidates, 'total': len(assignments), 'remaining': losses})
    return drills


def build():
    series = deciding_game()
    data = {'series': series, 'cases': scenarios(series)}
    page = (ROOT / 'walkthrough' / 'index.html').read_text(encoding='utf-8')
    fragment = (SOURCE / 'lab.html').read_text(encoding='utf-8')
    fragment = fragment.replace('GAME_FIVE_DATA', json.dumps(data, ensure_ascii=True, separators=(',', ':')))
    if page.count('</body>') != 1 or page.count('id="free"') != 1:
        raise ValueError("Walkthrough anchor mismatch")
    page = page.replace('<button id="free">', '<button id="labLaunch">Game 5 practice</button><button id="free">')
    page = page.replace('</body>', fragment + '\n</body>')
    (ROOT / 'index.html').write_bytes(page.encode('utf-8'))
    (FIXTURES / 'game-five.json').write_bytes((json.dumps(data, indent=2) + '\n').encode('utf-8'))


if __name__ == '__main__':
    build()

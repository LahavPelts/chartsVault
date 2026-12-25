"""The data guide in Python. Each recipe is one small function: tables in, a new table out.

The same recipes in JavaScript are in recipes.js, and test_recipes.py checks that both give the same answer.
Needs:  pip install pandas numpy
"""
from pathlib import Path

import numpy as np
import pandas as pd

SEASONS = Path(__file__).resolve().parent.parent / 'seasons'


def load(name):
    """load('2024/scouting_wildstang') reads one CSV file. Empty cells become NaN."""
    year, file = name.split('/')
    return pd.read_csv(SEASONS / year / 'data' / f'{file}.csv')


# ───────────── 1. Look before you chart ─────────────
def describe_columns(scouting):
    numbers = scouting.select_dtypes('number')
    out = pd.DataFrame({
        'blank': scouting.isna().sum(), 'different': scouting.nunique(),
        'lowest': numbers.min(), 'middle': numbers.median(), 'highest': numbers.max(),
    })
    return out.reindex(scouting.columns).rename_axis('column').reset_index()


def blank_or_zero(scouting):
    rows = scouting[(scouting.on_schedule == 1) & (scouting.entry == 1)]
    return rows.groupby('event', sort=False).cubes_exchange.agg(
        reports='size',
        blank=lambda s: s.isna().sum(),
        blanks_skipped='mean',
        blanks_as_zero=lambda s: s.fillna(0).mean(),
    ).reset_index()


def match_days(matches):
    HOURS = 2  # Israel in March is 2 hours ahead of UTC
    rows = matches[(matches.event == '2025iscmp') & (matches.alliance == 'red')]
    local = pd.to_datetime(rows.time + HOURS * 3600, unit='s')
    rows = rows.assign(day=local.dt.strftime('%Y-%m-%d'), clock=local.dt.strftime('%H:%M'))
    return rows.groupby('day').clock.agg(matches='size', first='min', last='max').reset_index()


# ───────────── 2. Clean ─────────────
def repeat_reports(scouting):
    rows = scouting[scouting.team_matches_schedule == 1]
    robots = rows.groupby(['match', 'team'], sort=False).tele_pieces.agg(
        reports='size',
        newest='last',  # the same as rows.drop_duplicates(['match', 'team'], keep='last')
        average='mean',
    ).reset_index()
    return robots[robots.reports > 1]


def wrong_teams(scouting, matches):
    lineup = matches.assign(on_the_field=matches[['team1', 'team2', 'team3']].astype(str).agg(', '.join, axis=1))
    played = robot_rows(matches)[['event', 'match', 'team']].drop_duplicates()
    checked = scouting.merge(played, how='left', indicator='found').merge(
        lineup[['event', 'match', 'alliance', 'on_the_field']], how='left')
    wrong = checked[checked.found == 'left_only'].rename(columns={'team': 'written'})
    return wrong[['match', 'alliance', 'written', 'on_the_field']].fillna({'on_the_field': 'no such match'})


def words_to_numbers(scouting):
    POINTS = {'climbed': 3, 'parked': 1, 'failed_climb': 0, 'no_attempt': 0}
    rows = scouting.assign(points=scouting.endgame.map(POINTS), climbed=scouting.endgame == 'climbed')
    return rows.groupby('event', sort=False).agg(
        robots=('team', 'size'),
        climb_rate=('climbed', 'mean'),  # the average of True and False is a rate
        endgame_points=('points', 'mean'),
    ).reset_index()


def impossible_values(cycles):
    SHORTEST, LONGEST = 2, 135  # teleop lasts 135 seconds
    all_cycles = cycles.cycle_seconds.dropna()
    possible = all_cycles[all_cycles.between(SHORTEST, LONGEST)]
    return pd.DataFrame([
        {'kept': name, 'cycles': len(v), 'average': v.mean(), 'median': v.median(), 'longest': v.max()}
        for name, v in [('every number', all_cycles), ('possible ones', possible)]])


def outliers(scouting):
    seconds = scouting.docking_seconds.dropna()
    q1, q3 = seconds.quantile([0.25, 0.75])
    box = 1.5 * (q3 - q1)
    middle = seconds.median()
    spread = 1.4826 * (seconds - middle).abs().median()
    rows = pd.DataFrame({
        'seconds': seconds,
        'box_rule': (seconds < q1 - box) | (seconds > q3 + box),
        'median_rule': (seconds - middle).abs() > 3.5 * spread,
    })
    return rows[rows.box_rule | rows.median_rule].sort_values('seconds', ascending=False)


# ───────────── 3. Reshape ─────────────
def pick_and_sort(teams):
    event = teams[teams.event == '2025iscmp']
    return event.nlargest(8, 'epa')[['team', 'name', 'epa', 'auto_epa', 'teleop_epa', 'endgame_epa']]


def points_from_counts(scouting):
    WORTH = pd.Series({
        'auto_low': 3, 'auto_mid_cones': 4, 'auto_mid_cubes': 4, 'auto_high_cones': 6, 'auto_high_cubes': 6,
        'tele_low': 2, 'tele_mid_cones': 3, 'tele_mid_cubes': 3, 'tele_high_cones': 5, 'tele_high_cubes': 5,
    })
    points = scouting[WORTH.index].fillna(0) @ WORTH  # every count times its worth, added up
    return scouting.assign(points=points)[['event', 'match', 'team', 'points']]


def wide_to_long(scouting):
    wide = scouting.assign(
        low=scouting.tele_low,
        middle=scouting.tele_mid_cones + scouting.tele_mid_cubes,
        high=scouting.tele_high_cones + scouting.tele_high_cubes,
    ).groupby('event', sort=False)[['low', 'middle', 'high']].mean()
    return wide.stack().rename_axis(['event', 'row']).rename('pieces').reset_index()


def long_to_wide(cycles):
    placed = cycles[cycles.row.isin(['high', 'mid', 'low'])]
    wide = placed.pivot_table(index='row', columns='piece', aggfunc='size', fill_value=0)
    return wide.sort_values('cone', ascending=False).reset_index()


def team_by_match(scouting):
    rows = scouting[scouting.event == '2024new'].sort_values('match_number', kind='stable')
    nth = 'match ' + (rows.groupby('team').cumcount() + 1).astype(str)
    wide = rows.assign(nth=nth).pivot(index='team', columns='nth', values='tele_speaker_made')
    wide['average'] = rows.groupby('team').tele_speaker_made.mean()
    return wide.nlargest(8, 'average').reset_index()


def robot_rows(matches):
    """One row per robot instead of one per alliance."""
    return matches.melt(id_vars=[c for c in matches if c not in ('team1', 'team2', 'team3')],
                        value_vars=['team1', 'team2', 'team3'], var_name='station', value_name='team')


def robots_from_alliances(matches):
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    rows = robot_rows(quals)
    teams = rows.assign(win=rows.result == 'W').groupby('team').agg(
        matches=('match', 'size'), wins=('win', 'sum'), alliance_score=('score', 'mean'))
    return teams.nlargest(8, 'alliance_score').reset_index()


# ───────────── 4. Combine ─────────────
def add_team_info(scouting, teams):
    averages = scouting.groupby(['event', 'team']).tele_speaker_made.mean().rename('speaker').reset_index()
    both = averages.merge(teams, on=['event', 'team'])  # both columns must match: a team can play many events
    return both[both.event == '2024new'].nlargest(8, 'speaker')[['team', 'name', 'country', 'speaker', 'opr']]


def scouted_versus_official(scouting, official):
    made = scouting[['auto_speaker_made', 'auto_amp_made', 'tele_speaker_made', 'tele_amp_made']].sum(axis=1)
    sums = scouting.assign(made=made).groupby(['event', 'match', 'alliance']).made.agg(robots='size', scouted='sum').reset_index()
    both = official.merge(sums[sums.robots == 3], on=['event', 'match', 'alliance'])
    real = both[['auto_speaker_notes', 'auto_amp_notes', 'tele_speaker_notes_plain', 'tele_speaker_notes_amplified', 'tele_amp_notes']].sum(axis=1)
    return both.assign(official=real, error=both.scouted - real)[['event', 'match', 'alliance', 'scouted', 'official', 'error']]


def partners(matches):
    rows = matches[(matches.event == '2025isde1') & (matches.level == 'qm')]
    trio = np.sort(rows[['team1', 'team2', 'team3']], axis=1)
    pairs = pd.concat([pd.DataFrame({'team': trio[:, a], 'partner': trio[:, b], 'score': rows.score.values})
                       for a, b in [(0, 1), (0, 2), (1, 2)]])
    together = pairs.groupby(['team', 'partner']).score.agg(matches='size', average_score='mean').reset_index()
    return together[together.matches > 1].nlargest(10, 'average_score')


def stack_seasons(y2022, y2023, y2025, y2026):
    seasons = {2022: y2022, 2023: y2023, 2025: y2025, 2026: y2026}
    everyone = pd.concat([d.assign(year=year) for year, d in seasons.items()]).rename(columns={'norm_epa': 'rating'})
    teams = everyone.groupby('team').rating.agg(years='size', average='mean')
    best = teams[teams.years == 4].nlargest(5, 'average').index
    return everyone[everyone.team.isin(best)].sort_values(['team', 'year'])[['year', 'team', 'rating']]


# ───────────── 5. Summarise each robot ─────────────
def per_robot(scouting):
    rows = scouting[scouting.event == '2024new']
    robots = rows.groupby('team').tele_speaker_made.agg(matches='size', average='mean', best='max')
    return robots.nlargest(8, 'average').reset_index()


def floor_and_ceiling(scouting):
    notes = scouting[scouting.event == '2024new'].groupby('team').tele_speaker_made
    robots = pd.DataFrame({'floor': notes.quantile(0.1), 'middle': notes.median(), 'ceiling': notes.quantile(0.9), 'spread': notes.std()})
    return robots.nlargest(8, 'floor').reset_index()


def success_rate(scouting):
    tried = scouting[(scouting.event == '2024new') & scouting.endgame.isin(['climbed', 'failed_climb'])]
    robots = (tried.endgame == 'climbed').groupby(tried.team).agg(tries='size', climbs='sum')
    n, p, z = robots.tries, robots.climbs / robots.tries, 1.96
    robots['rate'] = p
    # 95% sure the real rate is above this (Wilson's formula)
    robots['at_least'] = (p + z**2 / (2 * n) - z * np.sqrt(p * (1 - p) / n + z**2 / (4 * n**2))) / (1 + z**2 / n)
    return robots.nlargest(10, 'at_least').reset_index()


def recent_counts_more(scouting):
    HALF_LIFE = 3  # a match played 3 matches ago counts half
    rows = scouting[scouting.event == '2024new'].sort_values('match_number', kind='stable')
    ago = rows.groupby('team').cumcount(ascending=False)
    rows = rows.assign(weight=0.5 ** (ago / HALF_LIFE))
    rows['weighted'] = rows.weight * rows.tele_speaker_made
    robots = rows.groupby('team').agg(average=('tele_speaker_made', 'mean'), weighted=('weighted', 'sum'), weight=('weight', 'sum'))
    robots['recent'] = robots.weighted / robots.weight
    robots['change'] = robots.recent - robots.average
    return robots.nlargest(8, 'change').reset_index()[['team', 'average', 'recent', 'change']]


def rolling_and_trend(scouting):
    rows = scouting[scouting.event == '2024new'].sort_values('match_number', kind='stable')
    robots = rows.groupby('team').tele_speaker_made.agg(
        first_three=lambda s: s.rolling(3).mean().iloc[2],
        last_three=lambda s: s.rolling(3).mean().iloc[-1],
        notes_more_per_match=lambda s: np.polyfit(range(len(s)), s, 1)[0],
    )
    return robots.nlargest(8, 'notes_more_per_match').reset_index()


def share_of_alliance(scouting):
    rows = scouting[scouting.event == '2024new']
    rows = rows.assign(notes=rows.tele_speaker_made + rows.tele_amp_made)
    total = rows.groupby(['match', 'alliance']).notes.transform('sum')  # same length as rows, so it can be divided
    rows['share'] = (rows.notes / total).where(total > 0)
    return rows.groupby('team')[['notes', 'share']].mean().nlargest(8, 'share').reset_index()


# ───────────── 6. Compare fairly ─────────────
SKILLS = ['speaker', 'amp', 'passes', 'climbs']


def skills(scouting):
    rows = scouting[scouting.event == '2024new']
    return rows.assign(climbs=rows.endgame == 'climbed').groupby('team').agg(
        speaker=('tele_speaker_made', 'mean'), amp=('tele_amp_made', 'mean'), passes=('passes', 'mean'), climbs=('climbs', 'mean'))


def percentiles(scouting):
    robots = skills(scouting)
    return ((robots.rank() - 1) / (len(robots) - 1)).reset_index()  # 0 = lowest at the event, 1 = highest


def standard_scores(scouting):
    robots = skills(scouting)
    return ((robots - robots.mean()) / robots.std()).reset_index()  # 0 = average, +1 = one typical step above


def pick_list(scouting):
    WEIGHTS = {'speaker': 0.45, 'passes': 0.2, 'climbs': 0.25, 'amp': 0.1}  # what your alliance needs; they add up to 1
    robots = percentiles(scouting)
    robots['score'] = sum(weight * robots[skill] for skill, weight in WEIGHTS.items())
    robots['place'] = robots.score.rank(method='min', ascending=False).astype(int)
    return robots.nsmallest(10, 'place')[['place', 'team', 'score', *SKILLS]]


def ranking_table(matches):
    WIN, TIE = 3, 1  # since 2025; a win was worth 2 before
    rows = robot_rows(matches[(matches.event == '2025iscmp') & (matches.level == 'qm')])
    rows['earned'] = rows.result.map({'W': WIN, 'T': TIE, 'L': 0}) + rows.rp1 + rows.rp2 + rows.rp3
    teams = rows.groupby('team').earned.agg(matches='size', points='sum', average='mean').reset_index()
    teams['rank'] = teams.average.rank(method='min', ascending=False).astype(int)  # equal teams share a rank
    return teams.sort_values(['rank', 'team'])[['rank', 'team', 'matches', 'points', 'average']]


def few_matches(scouting):
    rows = scouting[scouting.event == '2024new'].sort_values('match_number', kind='stable')
    notes = rows.groupby('team').tele_speaker_made
    early, later = notes.apply(lambda s: s.iloc[:3].mean()), notes.apply(lambda s: s.iloc[3:].mean())
    guesses = {
        'its first 3 matches': early,
        'the event average': early.mean(),
        'pulled toward the average': (3 * early + 2 * early.mean()) / (3 + 2),  # the average counts as 2 extra matches
    }
    return pd.DataFrame([{'guess': name, 'typical_miss': (guess - later).abs().mean()} for name, guess in guesses.items()])


def across_events(scouting):
    averages = scouting.groupby(['event', 'team']).tele_speaker_made.mean().rename('speaker').reset_index()
    event = averages.groupby('event').speaker
    averages['above_event'] = (averages.speaker - event.transform('mean')) / event.transform('std')
    return averages[averages.duplicated('team', keep=False)].sort_values('team', kind='stable')


# ───────────── 7. Get shapes ready to draw ─────────────
def bins(matches):
    WIDTH = 25
    scores = pd.concat([matches.red, matches.blue])
    rows = (scores // WIDTH * WIDTH).value_counts().sort_index().rename_axis('from').rename('alliances').reset_index()
    return rows.assign(to=rows['from'] + WIDTH, share=rows.alliances / len(scores))


def density(matches):
    scores = matches[matches.event == '2025iscmp'].score.to_numpy()
    q1, q3 = np.quantile(scores, [0.25, 0.75])
    width = 0.9 * min(scores.std(ddof=1), (q3 - q1) / 1.34) * len(scores) ** -0.2
    at = np.arange(14) * 25
    hills = np.exp(-0.5 * ((at[:, None] - scores) / width) ** 2)  # one small hill per score, added up
    return pd.DataFrame({'score': at, 'height': hills.sum(axis=1) / (len(scores) * width * np.sqrt(2 * np.pi))})


def box_numbers(matches):
    def box(s):
        q1, middle, q3 = s.quantile([0.25, 0.5, 0.75])
        inside = s[s.between(q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1))]
        return pd.Series({'low': inside.min(), 'q1': q1, 'median': middle, 'q3': q3, 'high': inside.max(), 'outliers': len(s) - len(inside)})
    scores = matches.melt(id_vars='week', value_vars=['red', 'blue'], value_name='score')
    return scores.groupby('week').score.apply(box).unstack().reset_index()


def one_side_of_the_field(scouting):
    FIELD = 16.54  # metres, from season.json
    rows = scouting.dropna(subset='start_x_m').drop_duplicates(['match', 'team'], keep='last')
    x = rows.start_x_m.where(rows.alliance == 'blue', FIELD - rows.start_x_m)  # mirror red onto blue
    spots = rows.assign(x=x // 1, y=rows.start_y_m // 1)  # squares of one metre
    counts = spots.groupby(['x', 'y']).auto_pieces.agg(robots='size', auto_pieces='mean').reset_index()
    return counts.sort_values('robots', ascending=False, kind='stable').head(8)


# ───────────── 8. Rate robots ─────────────
def opr(quals, column):
    """Each robot's share of an alliance number, by least squares."""
    line = quals[['team1', 'team2', 'team3']].to_numpy()
    teams = np.unique(line)
    played = (line[:, :, None] == teams).any(axis=1).astype(float)  # rows = alliances, columns = teams, 1 = was on the field
    return pd.Series(np.linalg.lstsq(played, quals[column].to_numpy(float), rcond=None)[0], index=pd.Index(teams, name='team'))


def opr_rating(matches):
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    return opr(quals, 'score').rename('opr').nlargest(8).reset_index()


def split_any_column(matches):
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    rows = pd.DataFrame({'level_4_coral': opr(quals, 'coral_l4'), 'net_algae': opr(quals, 'net_algae'), 'opponents_score': opr(quals, 'opp_score')})
    return rows.nlargest(8, 'level_4_coral').reset_index()


def elo_rating(matches):
    event = matches[matches.event == '2025iscmp']
    blue = event[event.alliance == 'blue'].set_index('match')
    rating = {}
    for red in event[event.alliance == 'red'].sort_values('time', kind='stable').itertuples():
        a, b = [red.team1, red.team2, red.team3], list(blue.loc[red.match, ['team1', 'team2', 'team3']])
        strength = [np.mean([rating.get(t, 1500) for t in side]) for side in (a, b)]
        expected = 1 / (1 + 10 ** ((strength[1] - strength[0]) / 400))
        change = 32 * ({'W': 1, 'T': 0.5, 'L': 0}[red.result] - expected)
        for t in a:
            rating[t] = rating.get(t, 1500) + change
        for t in b:
            rating[t] = rating.get(t, 1500) - change
    return pd.Series(rating, name='elo').rename_axis('team').nlargest(8).reset_index()


def schedule_luck(matches, teams):
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    epa = teams[teams.event == '2025iscmp'].set_index('team').epa
    rows = robot_rows(quals)
    rows['epa'] = rows.team.map(epa)
    total = rows.groupby(['match', 'alliance']).epa.sum()
    other = rows.alliance.map({'red': 'blue', 'blue': 'red'})
    rows['partners'] = (total.loc[list(zip(rows.match, rows.alliance))].to_numpy() - rows.epa) / 2
    rows['opponents'] = total.loc[list(zip(rows.match, other))].to_numpy() / 3
    each = rows.groupby('team')[['partners', 'opponents']].mean()
    return each.assign(luck=each.partners - each.opponents).nlargest(8, 'luck').reset_index()  # above zero: friends stronger than rivals


# ───────────── 9. Predict ─────────────
def normal_cdf(z):
    from math import erf, sqrt
    return 0.5 * (1 + erf(z / sqrt(2)))


def win_chances(matches, teams):
    event = matches[matches.event == '2025iscmp']
    epa = teams[teams.event == '2025iscmp'].set_index('team').epa
    event = event.assign(expected=sum(event[c].map(epa) for c in ['team1', 'team2', 'team3']))
    quals, playoffs = event[event.level == 'qm'], event[event.level != 'qm']
    miss = (quals.score - quals.expected).std()  # how far scores usually are from the sum
    both = playoffs[playoffs.alliance == 'red'].merge(playoffs[playoffs.alliance == 'blue'], on='match', suffixes=('_red', '_blue'))
    chance = ((both.expected_red - both.expected_blue) / (miss * np.sqrt(2))).map(normal_cdf)
    winner = both.result_red.map({'W': 'red', 'L': 'blue', 'T': 'tie'})
    return pd.DataFrame({'match': both.match, 'red': both.expected_red, 'blue': both.expected_blue, 'red_chance': chance, 'winner': winner})


def simulate_ranking(matches):
    TIMES, KNOWN, SEATS = 2000, 50, 8  # pretend only the first 50 qualification matches were played
    quals = matches[(matches.event == '2025iscmp') & (matches.level == 'qm')]
    team_columns = ['team1', 'team2', 'team3']
    teams = np.unique(quals[team_columns])
    place = {t: i for i, t in enumerate(teams)}
    known = robot_rows(quals[(quals.num <= KNOWN) & (quals.result == 'W')])
    wins = known.team.value_counts().reindex(teams, fill_value=0).to_numpy()
    left = quals[quals.num > KNOWN]
    red, blue = left[left.alliance == 'red'].set_index('num'), left[left.alliance == 'blue'].set_index('num')
    red_ix, blue_ix = (side[team_columns].replace(place).to_numpy() for side in (red, blue.loc[red.index]))
    rng, in_top = np.random.default_rng(1), np.zeros(len(teams))
    for _ in range(TIMES):
        red_wins = rng.random(len(red)) < red.win_prob.to_numpy()
        winners = np.where(red_wins[:, None], red_ix, blue_ix)
        total = wins + np.bincount(winners.ravel(), minlength=len(teams)) + rng.random(len(teams)) * 0.5  # equal wins: a coin decides
        in_top[np.argsort(-total)[:SEATS]] += 1
    rows = pd.DataFrame({'team': teams, 'wins_so_far': wins, 'chance_of_top_8': in_top / TIMES})
    return rows.nlargest(12, 'chance_of_top_8')


def honest_forecast(matches):
    played = matches[matches.red != matches.blue]
    rows = pd.DataFrame({'said': played.red_win_prob, 'won': played.red > played.blue})
    rows['group'] = (rows.said * 10).astype(int).clip(upper=9)
    return rows.groupby('group').agg(matches=('won', 'size'), said=('said', 'mean'), happened=('won', 'mean')).reset_index()  # honest: said = happened


# ───────────── 10. Find patterns ─────────────
def correlations(scouting):
    return skills(scouting).corr().rename_axis('skill').reset_index()


def what_is_it_worth(scouting, official):
    rows = scouting.assign(climb=scouting.endgame == 'climbed')
    sums = rows.groupby(['event', 'match', 'alliance']).agg(
        robots=('team', 'size'), speaker=('tele_speaker_made', 'sum'), amp=('tele_amp_made', 'sum'), climb=('climb', 'sum')).reset_index()
    both = official.merge(sums[sums.robots == 3], on=['event', 'match', 'alliance'])
    inputs = np.column_stack([np.ones(len(both)), both[['speaker', 'amp', 'climb']].astype(float)])
    points = np.linalg.lstsq(inputs, both.teleop_points, rcond=None)[0]  # official points from scouted counts
    return pd.DataFrame({'what': ['nothing at all', 'one speaker note', 'one amp note', 'one climb'], 'points': points})


def kmeans(x, k, tries=30, seed=1):
    """Groups the rows of x into k kinds: put each row with its nearest centre, move the centres, repeat."""
    rng, best = np.random.default_rng(seed), None
    for _ in range(tries):
        centers = x[rng.choice(len(x), k, replace=False)]
        for _ in range(50):
            label = np.linalg.norm(x[:, None] - centers, axis=2).argmin(axis=1)
            centers = np.array([x[label == i].mean(axis=0) if (label == i).any() else centers[i] for i in range(k)])
        cost = ((x - centers[label]) ** 2).sum()
        if best is None or cost < best[0]:
            best = cost, label
    return best[1]


def robot_types(scouting):
    robots = skills(scouting)
    scaled = (robots - robots.mean()) / robots.std()  # same scale first, or the biggest number decides alone
    kind = kmeans(scaled.to_numpy(), 3)
    groups = robots.groupby(kind).agg(robots=('speaker', 'size'), **{s: (s, 'mean') for s in SKILLS})
    return groups.sort_values('speaker', ascending=False)


def similar_robots(scouting):
    TEAM = 254
    robots = standard_scores(scouting).set_index('team')
    difference = np.sqrt(((robots - robots.loc[TEAM]) ** 2).sum(axis=1)).rename('difference')
    return difference.drop(TEAM).nsmallest(6).reset_index()  # the closest robots play most alike


# ───────────── 11. Check the scouts ─────────────
def scout_error(scouting, official):
    errors = scouted_versus_official(scouting, official)[['event', 'match', 'alliance', 'error']]
    rows = scouting.merge(errors, on=['event', 'match', 'alliance'])
    scouts = rows.groupby('scouter').error.agg(
        forms='size',
        average_error='mean',  # shared with two other scouts, so it only means something over many matches
        typical_size=lambda s: s.abs().mean(),
    ).rename_axis('scout').reset_index()
    return scouts[scouts.forms >= 15].sort_values(['typical_size', 'scout'])


def two_scouts(scouting):
    rows = scouting[scouting.on_schedule == 1]
    pairs = [g for _, g in rows.groupby(['event', 'match', 'team']) if len(g) == 2]
    same = np.mean([g.climbed.nunique() == 1 for g in pairs])
    yes = pd.concat(pairs).climbed.mean()
    luck = yes**2 + (1 - yes) ** 2  # how often two guessers would agree
    return pd.DataFrame([
        {'check': 'robots watched twice', 'result': len(pairs)},
        {'check': 'same answer about the climb', 'result': same},
        {'check': 'the same after removing luck (kappa)', 'result': (same - luck) / (1 - luck)},
        {'check': 'speaker notes apart, on average', 'result': np.mean([g.tele_speaker.max() - g.tele_speaker.min() for g in pairs])},
    ])


# ───────────── 12. Bring in and send out ─────────────
def match_order(match):
    """Sorts match names the way an event runs: qm1, qm2, ... sf1m1, ... f1m1"""
    import re
    level, a, b = re.match(r'([a-z]+)(\d+)(?:m(\d+))?', match).groups()
    return {'qm': 0, 'ef': 1, 'qf': 2, 'sf': 3, 'f': 4}[level] * 10**6 + (int(a) * 1000 + int(b) if b else int(a))


def from_the_blue_alliance(download):
    rows = []
    for m in download:
        for alliance, rival in [('red', 'blue'), ('blue', 'red')]:
            mine, other = m['alliances'][alliance], m['alliances'][rival]
            parts = (m.get('score_breakdown') or {}).get(alliance, {})
            team1, team2, team3 = (int(k.removeprefix('frc')) for k in mine['team_keys'])
            rows.append({
                'event': m['event_key'], 'match': m['key'].split('_')[1], 'level': m['comp_level'], 'set': m['set_number'], 'num': m['match_number'],
                'time': m.get('actual_time') or m['time'], 'alliance': alliance, 'team1': team1, 'team2': team2, 'team3': team3,
                'score': mine['score'], 'opp_score': other['score'],
                'result': 'W' if mine['score'] > other['score'] else 'L' if mine['score'] < other['score'] else 'T',
                'auto': parts.get('autoPoints'), 'foul': parts.get('foulPoints'),
            })
    return pd.DataFrame(rows).sort_values('match', key=lambda s: s.map(match_order), kind='stable')


def save_as_csv(scouting):
    rows = scouting.head(4)[['event', 'match', 'team', 'tele_speaker_made', 'auto_note_preload', 'auto_note_wa']]
    rows = rows.convert_dtypes()  # a blank turns a whole-number column into 1.0, 0.0; this turns it back
    return rows.to_csv(index=False, lineterminator='\n')  # or rows.to_csv('my_file.csv', index=False)

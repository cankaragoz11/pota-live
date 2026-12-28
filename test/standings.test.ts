import { describe, expect, it } from 'vitest';
import { parseStandings } from '../src/pota/data/providers/espn';

const stat = (name: string, value: number) => ({ name, value, displayValue: String(value) });

describe('college standings', () => {
  it('reads the whole season, not the conference games listed after it', () => {
    const entry = (id: string, w: number, l: number, seed: number) => ({
      team: { id, displayName: id },
      stats: [
        stat('wins', w), stat('losses', l), stat('winPercent', w / (w + l)), stat('playoffSeed', seed),
        { name: 'Home', summary: '3-0' },
        // Home, road and conference splits come back under the same names.
        stat('wins', 3), stat('losses', 0), stat('winPercent', 1), stat('playoffSeed', 1),
        stat('wins', 0), stat('losses', 0), stat('winPercent', 0), stat('playoffSeed', 0),
      ],
    });
    const [g] = parseStandings({ children: [{ name: 'America East', standings: { entries: [entry('b', 4, 8, 2), entry('a', 8, 6, 1)] } }] });
    expect(g.rows.map((r) => [r.team.id, r.rank, r.w, r.l, r.gp])).toEqual([['a', 1, 8, 6, 14], ['b', 2, 4, 8, 12]]);
    expect(g.rows[0].pct).toBeCloseTo(8 / 14);
  });
});

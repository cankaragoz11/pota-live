import { describe, expect, it } from 'vitest';
import type { Game } from '../src/domain';
import { goodGame } from '../src/goodGame';
import { registerVoiceTools, type VoiceApp } from '../src/voice/tools';
import type { ModelContextTool } from '../src/voice/webmcp';
import { game } from './game';

const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);

/** A finished game from its points per period, home first. */
function final(home: number[], away: number[], over: Partial<Game> = {}): Game {
  const g = game({ status: 'final', period: Math.max(4, home.length), clock: undefined, ...over });
  return { ...g, home: { ...g.home, score: sum(home), periods: home }, away: { ...g.away, score: sum(away), periods: away } };
}

describe('goodGame', () => {
  it('counts close finishes, overtime and comebacks', () => {
    expect(goodGame(final([25, 25, 25, 25], [24, 25, 25, 24]))).toBe(3);
    expect(goodGame(final([25, 25, 25, 25, 12], [25, 25, 25, 25, 2]))).toBeGreaterThan(3);
    expect(goodGame(final([15, 20, 30, 35], [30, 22, 20, 20]))).toBeGreaterThanOrEqual(3);
    expect(goodGame(final([30, 22, 20, 20], [15, 20, 30, 35]))).toBeGreaterThanOrEqual(3);
  });

  it('leaves out one-sided and unfinished games', () => {
    expect(goodGame(final([30, 30, 30, 30], [20, 20, 20, 20]))).toBe(0);
    expect(goodGame(final([25, 25, 25], [24, 25, 25], { status: 'live' }))).toBe(0);
    expect(goodGame(game({ status: 'scheduled' }))).toBe(0);
  });

  it('knows leagues that play halves', () => {
    expect(goodGame(final([25, 50], [42, 30], { leagueId: 'ncaam', period: 2 }))).toBeGreaterThanOrEqual(3);
    expect(goodGame(final([40, 40, 10], [40, 40, 2], { leagueId: 'ncaam', period: 3 }))).toBeGreaterThanOrEqual(3);
    expect(goodGame(final([40, 50], [40, 41], { leagueId: 'ncaam', period: 2 }))).toBe(0);
  });
});

describe('good_games', () => {
  async function ask(games: Game[], results: Game[] | null, input = {}) {
    const tools: ModelContextTool[] = [];
    const app = { games, results, day: null, path: '/', pageIndex: 0 } as unknown as VoiceApp;
    await registerVoiceTools({ registerTool: async (t: ModelContextTool) => void tools.push(t) } as never, () => app, new AbortController().signal);
    return (await tools.find((t) => t.name === 'good_games')!.execute(input, undefined as never)) as Record<string, unknown>;
  }
  const close = final([25, 25, 25, 25], [24, 25, 25, 24], { id: 'close' });
  const overtime = {
    ...final([25, 25, 25, 25, 12], [25, 25, 25, 25, 11], { id: 'ot' }),
    home: { team: { id: 'bos', name: 'Boston Celtics', short: 'Celtics', abbr: 'BOS' }, score: 112, periods: [25, 25, 25, 25, 12] },
  };
  const rout = final([30, 30, 30, 30], [20, 20, 20, 20], { id: 'rout' });

  it('names the best games first and never gives the result away', async () => {
    const r = await ask([close], [rout, overtime, close]);
    expect(r.summary).toBe('Worth watching: Nuggets at Celtics, then Nuggets at Lakers. No scores given away.');
    const text = JSON.stringify(r).replace(/"id":"[^"]*"/g, '');
    for (const tell of ['112', '111', '100', '98', 'vertime', 'score"', 'win']) expect(text).not.toContain(tell);
  });

  it('says so when nothing stands out, nothing was played or nothing has loaded', async () => {
    expect((await ask([], [rout])).summary).toBe('The only finished game was one-sided.');
    expect((await ask([], [rout, { ...rout, id: 'rout2' }])).summary).toBe('None of the 2 finished games stands out.');
    expect((await ask([], [close], { league: 'EuroLeague' })).summary).toBe('No finished games in the EuroLeague in the last two days.');
    expect((await ask([], null)).error).toBe(true);
  });
});

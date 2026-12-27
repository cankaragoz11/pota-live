// Which finished games were worth watching, judged from nothing but the points per period.
// Same rule as the "Good one" mark in Pota.
import { periodsOf, type Game } from './domain';

/**
 * How good a finished game was; 0 when it is not worth a mark. Counts a close
 * finish, overtime, a lost lead of ten or more and a turn in the last period.
 * About one NBA game in four gets a mark.
 */
export function goodGame(g: Game): number {
  if (g.status !== 'final' || g.home.score === null || g.away.score === null || g.home.score === g.away.score) return 0;
  const homeWon = g.home.score > g.away.score;
  const won = homeWon ? g.home : g.away;
  const lost = homeWon ? g.away : g.home;
  const margin = Math.abs(g.home.score - g.away.score);
  const regular = periodsOf(g.leagueId);
  const known = won.periods.length === lost.periods.length ? won.periods.length : 0;

  let diff = 0;
  let behind = 0;
  let turned = false;
  // The last period ends with the result itself, so only the breaks before it count.
  for (let i = 0; i < Math.min(known - 1, regular - 1); i++) {
    diff += won.periods[i] - lost.periods[i];
    behind = Math.max(behind, -diff);
    if (i === regular - 2) turned = diff <= 0;
  }

  let points = margin <= 3 ? 3 : margin <= 6 ? 2 : margin <= 10 ? 1 : 0;
  if (Math.max(known, g.period ?? 0) > regular) points += 3;
  points += behind >= 15 ? 3 : behind >= 10 ? 2 : 0;
  if (turned) points += 1;
  return points >= 3 ? points : 0;
}

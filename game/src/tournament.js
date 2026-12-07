// tournament.js — the Lantern Cup: a three-round knockout under lights, quarter
// final to semi final to final, with the bracket, the trophy and the road to
// the cup shown between matches. Drawn ties go to extra time and penalties.

export const CUP_ROUNDS = ['Quarter-final', 'Semi-final', 'Final'];

export const CUP_OPPONENTS = [
  { name: 'Milltown Rovers', short: 'MIL', rating: 76, formation: '4-4-2', mentality: 'balanced' },
  { name: 'Kingsport Athletic', short: 'KIN', rating: 80, formation: '4-3-3', mentality: 'attacking' },
  { name: 'Ashgrove Wanderers', short: 'ASH', rating: 84, formation: '3-5-2', mentality: 'balanced' },
];

export function createCupRun(playerClubIndex) {
  return {
    playerClubIndex,
    roundIndex: 0,
    results: [],
    alive: true,
    champion: false,
    goalsFor: 0,
    goalsAgainst: 0,
  };
}

export function currentCupFixture(cup) {
  if (!cup.alive || cup.champion) return null;
  return {
    round: CUP_ROUNDS[cup.roundIndex],
    opponent: CUP_OPPONENTS[cup.roundIndex],
    difficulty: Math.min(2, cup.roundIndex),
  };
}

export function recordCupResult(cup, playerScore, opponentScore, wonOnPenalties) {
  const fixture = currentCupFixture(cup);
  const won = playerScore > opponentScore || (playerScore === opponentScore && wonOnPenalties);
  cup.results.push({
    round: fixture.round,
    opponent: fixture.opponent.name,
    playerScore,
    opponentScore,
    wonOnPenalties: Boolean(wonOnPenalties),
    won,
  });
  cup.goalsFor += playerScore;
  cup.goalsAgainst += opponentScore;
  if (!won) {
    cup.alive = false;
  } else if (cup.roundIndex === CUP_ROUNDS.length - 1) {
    cup.champion = true;
  } else {
    cup.roundIndex++;
  }
  return cup;
}

export function cupBracketLines(cup) {
  return CUP_ROUNDS.map((round, index) => {
    const result = cup.results[index];
    if (result) {
      return {
        round,
        text: `You ${result.playerScore}–${result.opponentScore} ${result.opponent}${result.wonOnPenalties ? ' (pens)' : ''}`,
        state: result.won ? 'won' : 'lost',
      };
    }
    if (index === cup.roundIndex && cup.alive && !cup.champion) {
      return { round, text: `You vs ${CUP_OPPONENTS[index].name}`, state: 'next' };
    }
    return { round, text: `vs ${CUP_OPPONENTS[index].name}`, state: 'locked' };
  });
}

export function cupSummary(cup) {
  if (cup.champion) return 'Lantern Cup champions!';
  if (!cup.alive) return `Knocked out in the ${cup.results[cup.results.length - 1].round}.`;
  return `${CUP_ROUNDS[cup.roundIndex]} next — ${cup.goalsFor} scored, ${cup.goalsAgainst} conceded.`;
}

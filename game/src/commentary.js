// commentary.js — the voice in the gantry: turns match events into broadcast
// lines that name the players, the score and the moment, so the ticker under
// the scoreboard always has something true to say.

export function commentaryForEvent(event, match) {
  const teamName = (index) => match.teams[index].club.name;
  const playerName = (id) => {
    if (!id) return '';
    const player = [...match.teams[0].players, ...match.teams[1].players].find((p) => p.id === id);
    return player ? player.name : '';
  };
  switch (event.type) {
    case 'kickoff':
      return `${teamName(event.teamIndex)} get us under way under the floodlights.`;
    case 'second-half':
      return 'Back out for the second half — the sides have swapped ends.';
    case 'goal':
      return `GOAL! ${event.scorerName} scores for ${teamName(event.teamIndex)}! It is ${event.scoreLine.replace('-', '–')} now.`;
    case 'shot':
      return `${playerName(event.playerId)} lets fly for ${teamName(event.teamIndex)}!`;
    case 'save-caught':
      return `Held! ${playerName(event.playerId)} gathers it cleanly.`;
    case 'save-parried':
      return `Parried away by ${playerName(event.playerId)} — what a stop!`;
    case 'post':
      return 'Off the post! The woodwork saves them!';
    case 'bar':
      return 'Crashes off the bar and away!';
    case 'tackle':
      return `Crunching tackle from ${playerName(event.playerId)} — ball won cleanly.`;
    case 'foul':
      return `Free kick. ${playerName(event.playerId)} brings down ${playerName(event.victimId)}.`;
    case 'yellow-card':
      return `Yellow card for ${playerName(event.playerId)}. He will have to be careful now.`;
    case 'red-card':
      return `Red card! ${playerName(event.playerId)} is off — down to ten men!`;
    case 'offside':
      return `Flag up — ${playerName(event.playerId)} was offside.`;
    case 'through-ball':
      return `${playerName(event.playerId)} slides it through the line!`;
    case 'setpiece':
      if (event.kind === 'corner') return `Corner to ${teamName(event.teamIndex)} — bodies flood the box.`;
      if (event.kind === 'penalty') return `PENALTY to ${teamName(event.teamIndex)}! The referee points to the spot!`;
      if (event.kind === 'free-kick') return `Free kick to ${teamName(event.teamIndex)} in a dangerous area.`;
      return '';
    case 'substitution':
      return `${teamName(event.teamIndex)} make a change — fresh legs coming on.`;
    case 'halftime':
      return `Half-time: ${event.scoreLine.replace('-', '–')}. Time to regroup.`;
    case 'extra-time':
      return 'Level at ninety — we go to extra time in the cup!';
    case 'penalty-shootout':
      return 'Still level! A penalty shootout will settle this cup tie.';
    case 'shootout-kick':
      return event.scored ? 'Scored! Ice in the veins.' : 'Missed! The keeper read it all the way.';
    case 'fulltime':
      return event.winnerIndex === null
        ? `Full-time: ${event.scoreLine.replace('-', '–')}. Honours even.`
        : `Full-time: ${teamName(event.winnerIndex)} win it ${event.scoreLine.replace('-', '–')}!`;
    default:
      return '';
  }
}

export function ambientLine(match, rng) {
  const [home, away] = match.teams;
  const lines = [
    `${home.club.name} are knocking it around with patience.`,
    `The crowd senses a chance brewing for ${away.club.name}.`,
    'The midfield battle is fierce under the lights.',
    'Both benches are on their feet, urging their men on.',
    'The floodlights hum over a beautifully slick surface.',
  ];
  return rng.pick(lines);
}

export function momentumDescription(momentum, match) {
  if (momentum > 0.45) return `${match.teams[0].club.short} are camped in the final third`;
  if (momentum < -0.45) return `${match.teams[1].club.short} are turning the screw`;
  if (Math.abs(momentum) > 0.18) return 'The pressure is building';
  return 'An even contest so far';
}

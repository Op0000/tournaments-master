function buildMatch(seed, teamAId, teamBId, round = 1) {
  return {
    id: `match-${seed}`,
    round,
    teamAId,
    teamBId
  };
}

export function generateRoundRobinFixtures(teamIds = []) {
  const normalized = teamIds.filter(Boolean);
  const matches = [];

  let seed = 1;
  for (let i = 0; i < normalized.length; i += 1) {
    for (let j = i + 1; j < normalized.length; j += 1) {
      matches.push(buildMatch(seed, normalized[i], normalized[j], 1));
      seed += 1;
    }
  }

  return matches;
}

export function generateSingleEliminationFixtures(teamIds = []) {
  const normalized = teamIds.filter(Boolean);
  const matches = [];

  let seed = 1;
  for (let i = 0; i < normalized.length; i += 2) {
    const teamAId = normalized[i];
    const teamBId = normalized[i + 1] || null;

    // Byes are represented as no-op and the team advances manually in v1.
    if (!teamBId) continue;

    matches.push(buildMatch(seed, teamAId, teamBId, 1));
    seed += 1;
  }

  return matches;
}

export function generateScrimFixtures(fixtureFormat, teamIds = []) {
  const format = String(fixtureFormat || "manual").trim().toLowerCase();

  if (format === "round_robin") {
    return generateRoundRobinFixtures(teamIds);
  }

  if (format === "single_elimination") {
    return generateSingleEliminationFixtures(teamIds);
  }

  return [];
}

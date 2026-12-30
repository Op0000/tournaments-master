export function getTournamentMode(tournament) {
  const mode = String(tournament?.mode || "solo").trim().toLowerCase();
  return ["solo", "duo", "squad"].includes(mode) ? mode : "solo";
}

export function getTournamentTeamSize(tournament) {
  return { solo: 1, duo: 2, squad: 4 }[getTournamentMode(tournament)];
}

export function parseTournamentTeammates(input, tournament) {
  const teamSize = getTournamentTeamSize(tournament);
  const rawNames = String(input || "").split(/[,\n]/).map(name => name.trim()).filter(Boolean);
  if (rawNames.length !== teamSize - 1) {
    const teammateCount = teamSize - 1;
    throw new Error(
      teamSize === 1
        ? "Solo registration does not accept teammates."
        : `${getTournamentMode(tournament).toUpperCase()} registration needs exactly ${teammateCount} teammate${teammateCount === 1 ? "" : "s"}.`
    );
  }

  if (rawNames.some(name => name.length > 60)) {
    throw new Error("Teammate names must be 60 characters or fewer.");
  }
  const names = rawNames;
  const normalized = names.map(name => name.toLocaleLowerCase());
  if (new Set(normalized).size !== names.length) {
    throw new Error("Each teammate must have a different name.");
  }
  return names;
}

export function getTournamentRegisteredPlayerCount(tournament) {
  const fallbackTeamSize = getTournamentTeamSize(tournament);
  return (Array.isArray(tournament?.players) ? tournament.players : []).reduce((total, player) => {
    if (typeof player === "string") return total + 1;
    if (!player || typeof player !== "object") return total;
    const storedCount = Number(player.slotCount);
    const teammateCount = Array.isArray(player.teammates) ? player.teammates.length : 0;
    return total + (Number.isInteger(storedCount) && storedCount > 0
      ? storedCount
      : Math.min(fallbackTeamSize, Math.max(1, teammateCount + 1)));
  }, 0);
}

function getEntrySlotCount(player, fallbackTeamSize) {
  if (typeof player === "string") return 1;
  if (!player || typeof player !== "object") return 0;
  const storedCount = Number(player.slotCount);
  if (Number.isInteger(storedCount) && storedCount > 0) return storedCount;
  const teammateCount = Array.isArray(player.teammates) ? player.teammates.length : 0;
  return Math.min(fallbackTeamSize, Math.max(1, teammateCount + 1));
}

function findFirstOpenBlock(occupied, count, maxSlots) {
  for (let start = 1; maxSlots === 0 || start + count - 1 <= maxSlots; start++) {
    let available = true;
    for (let slot = start; slot < start + count; slot++) {
      if (occupied.has(slot)) {
        available = false;
        break;
      }
    }
    if (available) return start;
  }
  return null;
}

export function getTournamentSlotRows(tournament) {
  const fallbackTeamSize = getTournamentTeamSize(tournament);
  const maxSlots = Number(tournament?.maxSlots) > 0 ? Number(tournament.maxSlots) : 0;
  const occupied = new Set();
  const entries = Array.isArray(tournament?.players) ? tournament.players : [];

  return entries.map((player, index) => {
    const slotCount = getEntrySlotCount(player, fallbackTeamSize);
    const requestedStart = player && typeof player === "object" ? Number(player.slotStart) : NaN;
    const requestedIsValid = Number.isInteger(requestedStart)
      && requestedStart > 0
      && (maxSlots === 0 || requestedStart + slotCount - 1 <= maxSlots)
      && Array.from({ length: slotCount }, (_, offset) => requestedStart + offset)
        .every(slot => !occupied.has(slot));
    const slotStart = requestedIsValid
      ? requestedStart
      : findFirstOpenBlock(occupied, slotCount, maxSlots);
    const start = slotStart ?? (maxSlots ? Math.max(1, maxSlots - slotCount + 1) : 1);
    for (let slot = start; slot < start + slotCount; slot++) occupied.add(slot);

    const isObject = player && typeof player === "object";
    const captain = isObject
      ? (player.ingameId || player.userId || "Player")
      : (typeof player === "string" ? player : "Unknown");
    const teammates = isObject && Array.isArray(player.teammates) ? player.teammates : [];

    return {
      teamNumber: index + 1,
      slotStart: start,
      slotEnd: start + slotCount - 1,
      slotCount,
      captain: String(captain).slice(0, 60),
      teammates: teammates.map(name => String(name).slice(0, 60)),
      group: isObject ? String(player.group || "") : "",
      mode: isObject ? getTournamentMode({ mode: player.mode || tournament?.mode }) : getTournamentMode(tournament),
    };
  });
}

export function getNextTournamentSlotStart(tournament, slotCount) {
  const occupied = new Set();
  for (const row of getTournamentSlotRows(tournament)) {
    for (let slot = row.slotStart; slot <= row.slotEnd; slot++) occupied.add(slot);
  }
  const maxSlots = Number(tournament?.maxSlots) > 0 ? Number(tournament.maxSlots) : 0;
  return findFirstOpenBlock(occupied, slotCount, maxSlots);
}

export function isTournamentFull(tournament) {
  return getNextTournamentSlotStart(tournament, getTournamentTeamSize(tournament)) === null;
}


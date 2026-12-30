import assert from "node:assert/strict";
import { test } from "node:test";
import { data as tournamentCommand } from "../src/commands/tournament.js";
import { createTournamentJoinModal } from "../src/interactions/tournamentJoin.js";
import { generateTournamentSlotsPng } from "../src/utils/tournamentResultsImage.js";
import {
  getNextTournamentSlotStart,
  getTournamentRegisteredPlayerCount,
  getTournamentSlotRows,
  getTournamentTeamSize,
  isTournamentFull,
  parseTournamentTeammates,
} from "../src/utils/tournamentRoster.js";

test("Solo, Duo, and Squad require the correct number of teammates and seats", () => {
  const formats = [
    { mode: "solo", expected: 1, teammateNames: "" },
    { mode: "duo", expected: 2, teammateNames: "Player Two" },
    { mode: "squad", expected: 4, teammateNames: "Player Two\nPlayer Three\nPlayer Four" },
  ];

  for (const format of formats) {
    const tournament = { mode: format.mode };
    assert.equal(getTournamentTeamSize(tournament), format.expected);
    assert.equal(parseTournamentTeammates(format.teammateNames, tournament).length, format.expected - 1);
    if (format.expected > 1) {
      assert.throws(() => parseTournamentTeammates("", tournament), /needs exactly/);
    } else {
      assert.throws(() => parseTournamentTeammates("Extra", tournament), /does not accept/);
    }
  }

  assert.throws(() => parseTournamentTeammates("One, One, Three", { mode: "squad" }), /different name/);
});

test("team registrations consume player slots and reuse vacated contiguous slots", () => {
  const tournament = {
    mode: "duo",
    maxSlots: 5,
    players: [
      { userId: "captain-a", slotCount: 2, slotStart: 1, teammates: ["Teammate A"] },
      { userId: "captain-b", slotCount: 2, slotStart: 3, teammates: ["Teammate B"] },
    ],
  };
  assert.equal(getTournamentRegisteredPlayerCount(tournament), 4);
  assert.equal(isTournamentFull(tournament), true);

  tournament.players.shift();
  assert.equal(getNextTournamentSlotStart(tournament, 2), 1);
  assert.equal(getTournamentSlotRows(tournament)[0].slotStart, 3);
  assert.equal(isTournamentFull(tournament), false);
});

test("legacy player formats are counted and assigned slot ranges without migration", () => {
  const tournament = {
    mode: "squad",
    maxSlots: 8,
    players: [
      { userId: "captain", teammates: ["A", "B", "C"] },
      "legacy-user",
    ],
  };
  assert.equal(getTournamentRegisteredPlayerCount(tournament), 5);
  assert.deepEqual(
    getTournamentSlotRows(tournament).map(row => [row.slotStart, row.slotEnd]),
    [[1, 4], [5, 5]],
  );
});

test("join is a minimal slash command and modal fields match the configured team mode", () => {
  const joinCommand = tournamentCommand.toJSON().options.find(option => option.name === "join");
  assert.deepEqual(joinCommand.options.map(option => option.name), ["id"]);

  const soloFields = createTournamentJoinModal({ id: "solo", mode: "solo" }, "solo")
    .toJSON().components.map(row => row.components[0].custom_id);
  const duoFields = createTournamentJoinModal({ id: "duo", mode: "duo", pass: "secret" }, "duo")
    .toJSON().components.map(row => row.components[0].custom_id);
  const squadFields = createTournamentJoinModal({ id: "squad", mode: "squad" }, "squad")
    .toJSON().components.map(row => row.components[0].custom_id);
  assert.deepEqual(soloFields, ["ingame_id", "uid", "rank"]);
  assert.deepEqual(duoFields, ["ingame_id", "uid", "rank", "teammates", "pass"]);
  assert.deepEqual(squadFields, ["ingame_id", "uid", "rank", "teammates"]);
});

test("visual tournament roster generator returns a valid PNG", () => {
  const image = generateTournamentSlotsPng(
    { id: "squad-cup", name: "Squad Cup", mode: "squad", maxSlots: 8, players: [] },
    [],
    1,
    1,
  );
  assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
});


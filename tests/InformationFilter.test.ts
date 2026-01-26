/**
 * Unit tests for InformationFilter
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { InformationFilter, createInformationFilter } from '../src/isolation/InformationFilter.js';
import type { GameEvent, Player } from '../src/types/index.js';

describe('InformationFilter', () => {
  let filter: InformationFilter;
  let players: Player[];

  beforeEach(() => {
    filter = createInformationFilter();
    players = [
      { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
      { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
      { id: 'p3', name: 'Charlie', roleId: 'seer', faction: 'villager', isAlive: true },
      { id: 'p4', name: 'Diana', roleId: 'witch', faction: 'villager', isAlive: true },
      { id: 'p5', name: 'Edward', roleId: 'villager', faction: 'villager', isAlive: true },
    ];
  });

  describe('filterForPlayer', () => {
    it('should allow all players to see public events', () => {
      const events: GameEvent[] = [
        { type: 'phase_change', timestamp: 1, round: 1, from: 'setup', to: 'night_start' },
        { type: 'death', timestamp: 2, round: 1, playerId: 'p5', playerName: 'Edward', roleId: 'villager', cause: 'werewolf_kill', description: 'Edward died' },
      ];

      const villager = players[4]!;
      const view = filter.filterForPlayer(events, villager, players);

      expect(view.events).toHaveLength(2);
      expect(view.events.map(e => e.type)).toContain('phase_change');
      expect(view.events.map(e => e.type)).toContain('death');
    });

    it('should only show seer_result to seer', () => {
      const events: GameEvent[] = [
        { type: 'seer_result', timestamp: 1, round: 1, targetId: 'p1', targetName: 'Alice', faction: 'werewolf' },
      ];

      const seer = players[2]!; // Charlie is seer
      const werewolf = players[0]!; // Alice is werewolf
      const villager = players[4]!; // Edward is villager

      // Seer can see their result
      const seerView = filter.filterForPlayer(events, seer, players);
      expect(seerView.events).toHaveLength(1);
      expect(seerView.events[0]!.type).toBe('seer_result');

      // Werewolf cannot see seer result
      const werewolfView = filter.filterForPlayer(events, werewolf, players);
      expect(werewolfView.events).toHaveLength(0);

      // Villager cannot see seer result
      const villagerView = filter.filterForPlayer(events, villager, players);
      expect(villagerView.events).toHaveLength(0);
    });

    it('should only show werewolf_kill to werewolves', () => {
      const events: GameEvent[] = [
        { type: 'werewolf_kill', timestamp: 1, round: 1, targetId: 'p5', targetName: 'Edward', selectedBy: ['p1', 'p2'] },
      ];

      const werewolf1 = players[0]!; // Alice
      const werewolf2 = players[1]!; // Bob
      const seer = players[2]!; // Charlie
      const villager = players[4]!; // Edward

      // Both werewolves can see
      expect(filter.filterForPlayer(events, werewolf1, players).events).toHaveLength(1);
      expect(filter.filterForPlayer(events, werewolf2, players).events).toHaveLength(1);

      // Non-werewolves cannot see
      expect(filter.filterForPlayer(events, seer, players).events).toHaveLength(0);
      expect(filter.filterForPlayer(events, villager, players).events).toHaveLength(0);
    });

    it('should only show witch_action to witch', () => {
      const events: GameEvent[] = [
        { type: 'witch_action', timestamp: 1, round: 1, action: 'save', targetId: 'p5', targetName: 'Edward' },
      ];

      const witch = players[3]!; // Diana
      const seer = players[2]!; // Charlie
      const werewolf = players[0]!; // Alice

      // Witch can see
      expect(filter.filterForPlayer(events, witch, players).events).toHaveLength(1);

      // Others cannot see
      expect(filter.filterForPlayer(events, seer, players).events).toHaveLength(0);
      expect(filter.filterForPlayer(events, werewolf, players).events).toHaveLength(0);
    });

    it('should show all events to dead players (spectator mode)', () => {
      const deadPlayer: Player = { ...players[4]!, isAlive: false };
      const events: GameEvent[] = [
        { type: 'seer_result', timestamp: 1, round: 1, targetId: 'p1', targetName: 'Alice', faction: 'werewolf' },
        { type: 'werewolf_kill', timestamp: 2, round: 1, targetId: 'p5', targetName: 'Edward', selectedBy: ['p1', 'p2'] },
        { type: 'witch_action', timestamp: 3, round: 1, action: 'save', targetId: 'p5', targetName: 'Edward' },
      ];

      const view = filter.filterForPlayer(events, deadPlayer, players);
      expect(view.events).toHaveLength(3);
    });

    it('should build known factions correctly for werewolves', () => {
      const events: GameEvent[] = [];
      const werewolf = players[0]!; // Alice

      const view = filter.filterForPlayer(events, werewolf, players);

      // Werewolf should know both werewolves
      expect(view.knownFactions.size).toBe(2);
      expect(view.knownFactions.get('p1')).toBe('werewolf');
      expect(view.knownFactions.get('p2')).toBe('werewolf');
    });

    it('should build known factions from seer results', () => {
      const events: GameEvent[] = [
        { type: 'seer_result', timestamp: 1, round: 1, targetId: 'p1', targetName: 'Alice', faction: 'werewolf' },
        { type: 'seer_result', timestamp: 2, round: 2, targetId: 'p4', targetName: 'Diana', faction: 'villager' },
      ];

      const seer = players[2]!; // Charlie
      const view = filter.filterForPlayer(events, seer, players);

      // Seer should know their own faction plus checked players
      expect(view.knownFactions.get('p1')).toBe('werewolf');
      expect(view.knownFactions.get('p4')).toBe('villager');
      expect(view.knownFactions.get('p3')).toBe('villager'); // Own faction
    });

    it('should reveal factions from death events', () => {
      const deadPlayer = { ...players[0]!, isAlive: false };
      const events: GameEvent[] = [
        { type: 'death', timestamp: 1, round: 1, playerId: 'p1', playerName: 'Alice', roleId: 'werewolf', cause: 'voted_out', description: 'Alice died' },
      ];

      const updatedPlayers = [deadPlayer, ...players.slice(1)];
      const villager = players[4]!;
      const view = filter.filterForPlayer(events, villager, updatedPlayers);

      // Should know the dead werewolf's faction
      expect(view.knownFactions.get('p1')).toBe('werewolf');
    });

    it('should provide known allies for werewolves', () => {
      const events: GameEvent[] = [];
      const werewolf = players[0]!; // Alice

      const view = filter.filterForPlayer(events, werewolf, players);

      // Alice should know Bob is her ally
      expect(view.knownAllies).toContain('p2');
      expect(view.knownAllies).not.toContain('p1'); // Not self
    });
  });

  describe('filterForSpectator', () => {
    it('should show all events to spectator', () => {
      const events: GameEvent[] = [
        { type: 'seer_result', timestamp: 1, round: 1, targetId: 'p1', targetName: 'Alice', faction: 'werewolf' },
        { type: 'werewolf_kill', timestamp: 2, round: 1, targetId: 'p5', targetName: 'Edward', selectedBy: ['p1'] },
        { type: 'witch_action', timestamp: 3, round: 1, action: 'poison', targetId: 'p3', targetName: 'Charlie' },
      ];

      const view = filter.filterForSpectator(events, players);

      expect(view.events).toHaveLength(3);
    });

    it('should know all factions as spectator', () => {
      const events: GameEvent[] = [];
      const view = filter.filterForSpectator(events, players);

      expect(view.knownFactions.size).toBe(5);
      expect(view.knownFactions.get('p1')).toBe('werewolf');
      expect(view.knownFactions.get('p2')).toBe('werewolf');
      expect(view.knownFactions.get('p3')).toBe('villager');
      expect(view.knownFactions.get('p4')).toBe('villager');
      expect(view.knownFactions.get('p5')).toBe('villager');
    });
  });

  describe('getEventsSince', () => {
    it('should return events after a specific timestamp', () => {
      const events: GameEvent[] = [
        { type: 'phase_change', timestamp: 100, round: 1, from: 'setup', to: 'night_start' },
        { type: 'phase_change', timestamp: 200, round: 1, from: 'night_start', to: 'werewolf_turn' },
        { type: 'phase_change', timestamp: 300, round: 1, from: 'werewolf_turn', to: 'seer_turn' },
      ];

      const villager = players[4]!;
      const newEvents = filter.getEventsSince(events, 150, villager);

      expect(newEvents).toHaveLength(2);
      expect(newEvents[0]!.timestamp).toBe(200);
      expect(newEvents[1]!.timestamp).toBe(300);
    });

    it('should filter private events when getting events since timestamp', () => {
      const events: GameEvent[] = [
        { type: 'seer_result', timestamp: 100, round: 1, targetId: 'p1', targetName: 'Alice', faction: 'werewolf' },
        { type: 'phase_change', timestamp: 200, round: 1, from: 'seer_turn', to: 'witch_turn' },
      ];

      const villager = players[4]!;
      const newEvents = filter.getEventsSince(events, 50, villager);

      // Villager should only see phase_change, not seer_result
      expect(newEvents).toHaveLength(1);
      expect(newEvents[0]!.type).toBe('phase_change');
    });
  });

  describe('getEventsForRound', () => {
    it('should return events for a specific round', () => {
      const events: GameEvent[] = [
        { type: 'phase_change', timestamp: 100, round: 1, from: 'setup', to: 'night_start' },
        { type: 'death', timestamp: 200, round: 1, playerId: 'p5', playerName: 'Edward', roleId: 'villager', cause: 'werewolf_kill', description: 'Edward died' },
        { type: 'phase_change', timestamp: 300, round: 2, from: 'night_start', to: 'werewolf_turn' },
      ];

      const villager = players[4]!;
      const round1Events = filter.getEventsForRound(events, 1, villager);
      const round2Events = filter.getEventsForRound(events, 2, villager);

      expect(round1Events).toHaveLength(2);
      expect(round2Events).toHaveLength(1);
    });
  });

  describe('New role event visibility', () => {
    describe('cupid_select event', () => {
      const cupidEvent: GameEvent = {
        type: 'cupid_select',
        timestamp: 1,
        round: 1,
        cupidId: 'p6',
        target1Id: 'p3',
        target1Name: 'Charlie',
        target2Id: 'p4',
        target2Name: 'Diana',
        reasoning: 'They seem compatible',
      };

      let playersWithCupid: Player[];

      beforeEach(() => {
        playersWithCupid = [
          { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
          { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
          { id: 'p3', name: 'Charlie', roleId: 'seer', faction: 'villager', isAlive: true },
          { id: 'p4', name: 'Diana', roleId: 'witch', faction: 'villager', isAlive: true },
          { id: 'p5', name: 'Edward', roleId: 'villager', faction: 'villager', isAlive: true },
          { id: 'p6', name: 'Fiona', roleId: 'cupid', faction: 'villager', isAlive: true },
        ];
      });

      it('should only be visible to cupid', () => {
        const cupid = playersWithCupid[5]!; // Fiona is cupid
        const view = filter.filterForPlayer([cupidEvent], cupid, playersWithCupid);
        expect(view.events).toHaveLength(1);
        expect(view.events[0]!.type).toBe('cupid_select');
      });

      it('should not be visible to werewolf', () => {
        const werewolf = playersWithCupid[0]!;
        const view = filter.filterForPlayer([cupidEvent], werewolf, playersWithCupid);
        expect(view.events).toHaveLength(0);
      });

      it('should not be visible to couple members', () => {
        const coupleTarget = playersWithCupid[2]!; // Charlie is target
        const view = filter.filterForPlayer([cupidEvent], coupleTarget, playersWithCupid);
        expect(view.events).toHaveLength(0);
      });

      it('should not be visible to regular villager', () => {
        const villager = playersWithCupid[4]!;
        const view = filter.filterForPlayer([cupidEvent], villager, playersWithCupid);
        expect(view.events).toHaveLength(0);
      });
    });

    describe('couple_reveal event', () => {
      const coupleRevealEvent: GameEvent = {
        type: 'couple_reveal',
        timestamp: 1,
        round: 1,
        player1Id: 'p3',
        player1Name: 'Charlie',
        player1Role: 'seer',
        player2Id: 'p4',
        player2Name: 'Diana',
        player2Role: 'witch',
        isMixedFaction: false,
      };

      it('should be visible to first couple member', () => {
        const couplePlayer1 = players[2]!; // Charlie (p3)
        const view = filter.filterForPlayer([coupleRevealEvent], couplePlayer1, players);
        expect(view.events).toHaveLength(1);
        expect(view.events[0]!.type).toBe('couple_reveal');
      });

      it('should be visible to second couple member', () => {
        const couplePlayer2 = players[3]!; // Diana (p4)
        const view = filter.filterForPlayer([coupleRevealEvent], couplePlayer2, players);
        expect(view.events).toHaveLength(1);
        expect(view.events[0]!.type).toBe('couple_reveal');
      });

      it('should not be visible to non-couple players', () => {
        const werewolf = players[0]!;
        const villager = players[4]!;

        expect(filter.filterForPlayer([coupleRevealEvent], werewolf, players).events).toHaveLength(0);
        expect(filter.filterForPlayer([coupleRevealEvent], villager, players).events).toHaveLength(0);
      });
    });

    describe('thief_swap event', () => {
      const thiefSwapEvent: GameEvent = {
        type: 'thief_swap',
        timestamp: 1,
        round: 1,
        thiefId: 'p5',
        thiefName: 'Edward',
        chosenRole: 'seer',
        availableCards: ['seer', 'villager'],
        reasoning: 'Seer is more useful',
      };

      let playersWithThief: Player[];

      beforeEach(() => {
        playersWithThief = [
          { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
          { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
          { id: 'p3', name: 'Charlie', roleId: 'seer', faction: 'villager', isAlive: true },
          { id: 'p4', name: 'Diana', roleId: 'witch', faction: 'villager', isAlive: true },
          { id: 'p5', name: 'Edward', roleId: 'thief', faction: 'villager', isAlive: true },
        ];
      });

      it('should only be visible to thief', () => {
        const thief = playersWithThief[4]!;
        const view = filter.filterForPlayer([thiefSwapEvent], thief, playersWithThief);
        expect(view.events).toHaveLength(1);
        expect(view.events[0]!.type).toBe('thief_swap');
      });

      it('should not be visible to other players', () => {
        const werewolf = playersWithThief[0]!;
        const seer = playersWithThief[2]!;

        expect(filter.filterForPlayer([thiefSwapEvent], werewolf, playersWithThief).events).toHaveLength(0);
        expect(filter.filterForPlayer([thiefSwapEvent], seer, playersWithThief).events).toHaveLength(0);
      });
    });

    describe('little_girl_peek event', () => {
      let playersWithLittleGirl: Player[];
      let peekNotCaughtEvent: GameEvent;
      let peekCaughtEvent: GameEvent;

      beforeEach(() => {
        playersWithLittleGirl = [
          { id: 'p1', name: 'Alice', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
          { id: 'p2', name: 'Bob', roleId: 'werewolf', faction: 'werewolf', isAlive: true },
          { id: 'p3', name: 'Charlie', roleId: 'little_girl', faction: 'villager', isAlive: true },
          { id: 'p4', name: 'Diana', roleId: 'villager', faction: 'villager', isAlive: true },
        ];

        peekNotCaughtEvent = {
          type: 'little_girl_peek',
          timestamp: 1,
          round: 1,
          playerId: 'p3',
          playerName: 'Charlie',
          peeked: true,
          caught: false,
          sawWerewolves: ['Alice', 'Bob'],
          reasoning: 'Wanted to know who the wolves are',
        };

        peekCaughtEvent = {
          type: 'little_girl_peek',
          timestamp: 1,
          round: 1,
          playerId: 'p3',
          playerName: 'Charlie',
          peeked: true,
          caught: true,
          sawWerewolves: ['Alice', 'Bob'],
          reasoning: 'Took the risk',
        };
      });

      it('should always be visible to little girl (peeked, not caught)', () => {
        const littleGirl = playersWithLittleGirl[2]!;
        const view = filter.filterForPlayer([peekNotCaughtEvent], littleGirl, playersWithLittleGirl);
        expect(view.events).toHaveLength(1);
        expect(view.events[0]!.type).toBe('little_girl_peek');
      });

      it('should always be visible to little girl (caught)', () => {
        const littleGirl = playersWithLittleGirl[2]!;
        const view = filter.filterForPlayer([peekCaughtEvent], littleGirl, playersWithLittleGirl);
        expect(view.events).toHaveLength(1);
      });

      it('should be visible to werewolves ONLY if caught', () => {
        const werewolf = playersWithLittleGirl[0]!;

        // Not caught - werewolves should NOT see
        const viewNotCaught = filter.filterForPlayer([peekNotCaughtEvent], werewolf, playersWithLittleGirl);
        expect(viewNotCaught.events).toHaveLength(0);

        // Caught - werewolves SHOULD see
        const viewCaught = filter.filterForPlayer([peekCaughtEvent], werewolf, playersWithLittleGirl);
        expect(viewCaught.events).toHaveLength(1);
        expect(viewCaught.events[0]!.type).toBe('little_girl_peek');
      });

      it('should not be visible to regular villagers', () => {
        const villager = playersWithLittleGirl[3]!;

        expect(filter.filterForPlayer([peekNotCaughtEvent], villager, playersWithLittleGirl).events).toHaveLength(0);
        expect(filter.filterForPlayer([peekCaughtEvent], villager, playersWithLittleGirl).events).toHaveLength(0);
      });
    });

    describe('couple_death event', () => {
      it('should be a public event (all players can see heartbreak death)', () => {
        const coupleDeathEvent: GameEvent = {
          type: 'death',
          timestamp: 1,
          round: 1,
          playerId: 'p4',
          playerName: 'Diana',
          roleId: 'witch',
          cause: 'couple_death',
          description: 'Diana died of heartbreak',
        };

        // Death events are public
        const werewolf = players[0]!;
        const villager = players[4]!;

        expect(filter.filterForPlayer([coupleDeathEvent], werewolf, players).events).toHaveLength(1);
        expect(filter.filterForPlayer([coupleDeathEvent], villager, players).events).toHaveLength(1);
      });
    });
  });
});

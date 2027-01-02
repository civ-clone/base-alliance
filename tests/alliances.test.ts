import { Alliances, AnswerAlliance, Betrayed, allianceReport } from '..';
import PlayerActionRule from '@civ-clone/core-player/Rules/Action';
import {
  declareWar,
  makeAlliance,
  makePeace,
} from '@civ-clone/base-diplomacy/lib/declareWar';
import setUp, { automatic, powers, reload } from './lib/setUp';
import Captured from '@civ-clone/core-city/Rules/Captured';
import Deal from '@civ-clone/core-deal/Deal';
import EndTreatyTerm from '@civ-clone/base-deal-term-end-treaty/EndTreatyTerm';
import TermCarriedOut from '@civ-clone/core-deal/Rules/TermCarriedOut';
import treatyTermRules from '@civ-clone/base-diplomacy/lib/rules/terms';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import MayNegotiate from '@civ-clone/library-diplomacy/Rules/Player/MayNegotiate';
import Peace from '@civ-clone/base-diplomacy-declaration-peace/Peace';
import Player from '@civ-clone/core-player/Player';
import {
  TreatyLevel,
  treatyLevel,
} from '@civ-clone/base-diplomacy/lib/treatyLevel';
import ShamPeace from '@civ-clone/library-diplomacy/Declarations/ShamPeace';
import Defeated from '@civ-clone/core-player/Rules/Defeated';
import Never from '@civ-clone/core-diplomacy/Expiries/Never';
import UnitDefeated from '@civ-clone/core-unit/Rules/Defeated';
import { dropShamPeace } from '@civ-clone/base-diplomacy/lib/shamPeace';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import { expect } from 'chai';

const startTurn = (game: Game, player: Player): void =>
    void game.rules.process(TurnStart, player),
  // As Civilization's surprise attacks do it: the treaty goes, and no war is declared.
  surprise = (game: Game, by: Player, other: Player): void =>
    game.interactions
      .getByPlayers(by, other)
      .filter(
        (one): one is Peace => one instanceof Peace && (one as Peace).active()
      )
      .forEach((peace) => peace.expire(by));

// A battle, `by` attacking and losing it.
const fight = (game: Game, by: Player, other: Player): void => {
    const [attacker, defender] = [by, other].map((player) => ({
      player: () => player,
    }));

    game.rules.process(UnitDefeated as any, attacker, defender, {
      unit: () => attacker,
    });
  },
  pretend = (game: Game, by: Player, other: Player): void =>
    game.interactions.register(
      new ShamPeace(by, other, new Never(), game.rules)
    );

describe('alliances', (): void => {
  it('should be made by computer players against one much stronger than either', (): void => {
    const { game, alliances, told, wei, shu, wu } = setUp();

    expect(alliances.propose(shu, wu)).to.equal('refused');
    powers.set(wei.id(), 30);
    startTurn(game, shu);

    expect(told).to.have.length(1);
    expect(alliances.alliesOf(shu)).to.have.length(1);
    expect(alliances.allied(shu, wei)).to.equal(false);

    // One is enough.
    startTurn(game, shu);
    expect(told).to.have.length(1);
  });

  it('should be made with a common enemy, and not too strong for the rest', (): void => {
    const { alliances, dependencies, wei, shu, wu, hebei } = setUp();

    declareWar(dependencies, wei, shu);
    expect(alliances.wouldAlly(shu, wu)).to.equal(false);
    declareWar(dependencies, wei, wu);
    expect(alliances.wouldAlly(shu, wu)).to.equal(true);
    expect(alliances.propose(wei, shu), 'an enemy').to.equal(null);
    powers.set(shu.id(), 60);
    powers.set(hebei.id(), 20);
    expect(alliances.wouldAlly(shu, wu)).to.equal(false);
  });

  it('should be made by nobody who isn’t willing, until the game itself binds them', (): void => {
    const { alliances, dependencies, told, wei, shu, wu } = setUp(),
      willing = new Alliances((alliances as any)._game, dependencies, {
        ...alliances.options,
        willing: (player, other) => player !== wu || other !== shu,
      });

    declareWar(dependencies, wei, shu);
    declareWar(dependencies, wei, wu);
    expect(alliances.propose(wei, shu)).to.equal(null);
    expect(willing.propose(shu, wu)).to.equal('refused');
    expect(willing.propose(wu, shu), 'the other way').to.equal('made');
    willing.leave(wu, shu);
    told.length = 0;
    expect(willing.bind(shu, wu)).to.equal(true);
    expect(told).to.eql(['made Shu Wu']);
    expect(willing.bind(wei, shu), 'at war').to.equal(false);
  });

  it('should bring an ally into a war already on when the game says so, and nobody else', (): void => {
    const { alliances, dependencies, told, wei, shu, wu, hebei } = setUp();

    declareWar(dependencies, wei, shu);
    alliances.bind(shu, wu);
    expect(alliances.joinWar(hebei, shu, wei), 'no ally').to.equal(false);
    expect(alliances.joinWar(wu, shu, hebei), 'no war').to.equal(false);
    told.length = 0;
    expect(alliances.joinWar(wu, shu, wei)).to.equal(true);
    expect(told).to.eql(['joined-war Wu Shu Wei']);
    expect(alliances.hasBetrayed(wu)).to.equal(false);
  });

  it('should have who started a war, and whoever joins it, answer to the other side’s allies', (): void => {
    const { alliances, dependencies, wei, shu, wu, hebei } = setUp();

    alliances.bind(shu, wu);
    alliances.bind(wei, hebei);
    // Hebei has nothing against Wu until it joins in.
    declareWar(dependencies, shu, wei);
    expect(alliances.atWar(hebei, shu)).to.equal(true);
    expect(alliances.atWar(hebei, wu)).to.equal(false);
    expect(alliances.joinWar(wu, shu, wei)).to.equal(true);
    expect(alliances.atWar(hebei, wu)).to.equal(true);
  });

  it('should bring nobody into a war with somebody they never met, or who is gone', (): void => {
    const { game, alliances, dependencies, told, wei, shu, wu } = setUp();

    declareWar(dependencies, wei, shu);
    alliances.bind(shu, wu);
    told.length = 0;
    game.players.unregister(wei);
    alliances.joinWar(wu, shu, wei);
    expect(told).to.eql([]);
  });

  it('should not be made with whoever a computer player has just been at war with', (): void => {
    const { game, alliances, dependencies, wei, shu, wu } = setUp(),
      later = (turns: number): void =>
        void Array.from({ length: turns }, () => game.turn.increment());

    powers.set(wei.id(), 30);
    declareWar(dependencies, shu, wu);
    alliances.tidy(shu);
    // From when it ended, and not from when it began.
    later(20);
    alliances.tidy(shu);
    makePeace(dependencies, shu, wu);
    expect(alliances.canAlly(shu, wu)).to.equal(true);
    later(9);
    alliances.tidy(shu);
    expect(alliances.wouldAlly(shu, wu)).to.equal(false);
    expect(alliances.wouldAlly(wu, shu)).to.equal(false);
    later(1);
    expect(alliances.wouldAlly(shu, wu)).to.equal(true);
    alliances.tidy(wu);
    expect(alliances.notes().of('foes')).to.have.length(0);
  });

  it('should end when what made it is gone, leaving a peace and no grudge', (): void => {
    const { game, alliances, dependencies, told, wei, shu, wu } = setUp();

    powers.set(wei.id(), 30);
    alliances.propose(shu, wu);
    powers.set(wei.id(), 11);
    startTurn(game, shu);
    expect(told, 'less is enough to stay').to.deep.equal(['made Shu Wu']);
    powers.set(wei.id(), 10);
    startTurn(game, shu);

    expect(told).to.deep.equal(['made Shu Wu', 'ended Shu Wu']);
    expect(treatyLevel(dependencies, shu, wu)).to.equal(TreatyLevel.Peace);
    expect(alliances.hasBetrayed(shu)).to.equal(false);
  });

  describe('a war', (): void => {
    const allies = () => {
      const made = setUp();

      powers.set(made.wei.id(), 30);
      made.alliances.propose(made.shu, made.wu);
      made.told.length = 0;

      return made;
    };

    it('should bring in the ally of whoever is attacked, declared or not, and nobody else', (): void => {
      [declareWar, null].forEach((declared): void => {
        const { game, alliances, dependencies, told, wei, shu, wu, hebei } =
          allies();

        if (declared) {
          declared(dependencies, wei, shu);
        } else {
          surprise(game, wei, shu);
        }

        expect(alliances.atWar(wu, wei)).to.equal(true);
        expect(alliances.atWar(hebei, wei)).to.equal(false);
        expect(told).to.deep.equal(['joined-war Wu Shu Wei']);
      });
    });

    it('should not bring in the ally of whoever started it', (): void => {
      const { alliances, dependencies, told, wei, shu, wu } = allies();

      declareWar(dependencies, shu, wei);
      expect(alliances.atWar(wu, wei)).to.equal(false);
      expect(told).to.deep.equal([]);
    });

    it('should not go on to the allies of whoever is joined against', (): void => {
      const { alliances, dependencies, wei, shu, wu, hebei } = allies();

      alliances.propose(wei, hebei);
      powers.set(hebei.id(), 30);
      powers.set(wei.id(), 10);
      powers.set(shu.id(), 50);
      expect(alliances.propose(wei, hebei)).to.equal('made');
      declareWar(dependencies, wei, shu);
      expect(alliances.atWar(wu, wei)).to.equal(true);
      expect(alliances.atWar(hebei, shu)).to.equal(false);
      expect(alliances.atWar(hebei, wu)).to.equal(false);
    });

    it('should call on a person, who may go, or lose the ally', (): void => {
      const { game, alliances, dependencies, told, wei, shu, wu } = allies();

      automatic.delete(wu.id());
      declareWar(dependencies, wei, shu);
      expect(told).to.deep.equal(['called Shu Wu Wei']);
      expect(alliances.atWar(wu, wei)).to.equal(false);

      for (let turn = 0; turn < 3; turn++) {
        startTurn(game, wu);
        expect(alliances.allied(wu, shu)).to.equal(true);
        game.turn.increment();
      }

      startTurn(game, wu);
      expect(alliances.allied(wu, shu)).to.equal(false);
      expect(alliances.hasBetrayed(wu)).to.equal(false);
      expect(alliances.join(wu, shu), 'too late').to.equal(false);

      const again = allies();

      automatic.delete(again.wu.id());
      declareWar(again.dependencies, again.wei, again.shu);
      expect(again.alliances.join(again.wu, again.shu)).to.equal(true);
      expect(again.alliances.atWar(again.wu, again.wei)).to.equal(true);
      expect(again.alliances.notes().of('call')).to.have.length(0);
    });

    it('should give nothing away of a peace quietly dropped, until the blow', (): void => {
      const { game, alliances, dependencies, told, wei, shu, wu } = allies();

      pretend(game, wei, shu);
      dropShamPeace(dependencies, wei, () => 0, 1);
      expect(alliances.atWar(wei, shu)).to.equal(true);
      expect(told).to.deep.equal([]);
      fight(game, wei, shu);
      expect(told).to.deep.equal(['joined-war Wu Shu Wei']);
      fight(game, shu, wei);
      fight(game, wei, wu);
      expect(told).to.have.length(1);
    });

    it('should be whoever struck first’s, whoever declares it', (): void => {
      const { game, alliances, dependencies, told, wei, shu, wu } = allies();

      surprise(game, shu, wei);
      declareWar(dependencies, wei, shu);
      fight(game, wei, shu);
      expect(told).to.deep.equal([]);
      expect(alliances.atWar(wu, wei)).to.equal(false);

      // Another war is another matter.
      makePeace(dependencies, wei, shu);
      declareWar(dependencies, wei, shu);
      expect(told).to.deep.equal(['joined-war Wu Shu Wei']);
    });

    it('should not bring allies in against who joins it on the other side', (): void => {
      const { game, alliances, dependencies, told, wei, shu, wu, hebei } =
          allies(),
        term = new EndTreatyTerm(hebei, wei, shu, Peace);

      game.rules.register(...(treatyTermRules('test', dependencies) as any[]));
      declareWar(dependencies, shu, wei);
      game.rules.process(
        TermCarriedOut,
        term,
        new Deal(wei, hebei, term),
        null
      );
      expect(alliances.atWar(hebei, shu)).to.equal(true);
      fight(game, hebei, shu);
      fight(game, shu, hebei);
      expect(told).to.deep.equal([]);
      expect(alliances.atWar(wu, hebei)).to.equal(false);
    });

    it('should be each war’s own, whatever else whoever is attacked has started', (): void => {
      const { game, alliances, dependencies, wei, shu, wu, hebei } = allies();

      declareWar(dependencies, shu, wei);
      surprise(game, hebei, shu);
      expect(alliances.atWar(wu, hebei), 'not asked to').to.equal(true);
      makePeace(dependencies, shu, wei);
      surprise(game, wei, shu);
      expect(alliances.atWar(wu, wei)).to.equal(true);
    });

    it('should put right who started it for an ally who joins one after making peace', (): void => {
      const { alliances, dependencies, wei, shu, wu, hebei } = allies();

      declareWar(dependencies, wu, wei);
      makePeace(dependencies, wei, wu);
      declareWar(dependencies, wei, shu);

      const [war] = alliances
        .notes()
        .of('war')
        .filter((note) => [note.from(), note.to()].includes(wu));

      expect(war.from() === wei).to.equal(true);
      declareWar(dependencies, hebei, wu);
      expect(alliances.atWar(shu, hebei)).to.equal(true);
    });

    it('should make no traitor of a person who takes the side that called', (): void => {
      [declareWar, null].forEach((declared): void => {
        const { game, alliances, dependencies, told, wei, shu, wu, hebei } =
          allies();

        automatic.delete(wu.id());
        makeAlliance(dependencies, wei, wu);
        makeAlliance(dependencies, wei, hebei);
        declareWar(dependencies, wei, shu);

        if (declared) {
          declared(dependencies, wu, wei);
        } else {
          surprise(game, wu, wei);
        }

        expect(alliances.hasBetrayed(wu)).to.equal(false);
        expect(alliances.allied(wu, shu)).to.equal(true);
        expect(alliances.atWar(hebei, wu)).to.equal(false);
        expect(told).to.include('joined-war Wu Shu Wei');
        expect(told).to.not.include('betrayed Wu Wei');
      });
    });

    it('should be no betrayal when the first blow for who called finishes the other', (): void => {
      const { game, alliances, dependencies, wei, shu, wu } = allies();

      automatic.delete(wu.id());
      makeAlliance(dependencies, wei, wu);
      declareWar(dependencies, wei, shu);
      game.players.unregister(wei);
      game.rules.process(Defeated, wei, wu);
      surprise(game, wu, wei);
      expect(alliances.hasBetrayed(wu)).to.equal(false);
      expect(alliances.allied(wu, shu)).to.equal(true);
      startTurn(game, wu);
      expect(alliances.notes().entries()).to.have.length(0);
    });

    it('should be a betrayal all the same when somebody else asked for it', (): void => {
      const { game, alliances, dependencies, wei, shu, wu } = setUp(),
        term = new EndTreatyTerm(wu, shu, wei, Peace);

      automatic.delete(wu.id());
      makeAlliance(dependencies, wei, wu);
      game.rules.register(...(treatyTermRules('test', dependencies) as any[]));
      declareWar(dependencies, wei, shu);
      game.rules.process(TermCarriedOut, term, new Deal(shu, wu, term), null);
      expect(alliances.atWar(wu, wei)).to.equal(true);
      expect(alliances.hasBetrayed(wu)).to.equal(true);
    });

    it('should be still whoever started it’s once who called is gone', (): void => {
      const { game, alliances, dependencies, wei, shu, wu, hebei } = allies();

      makeAlliance(dependencies, wei, hebei);
      declareWar(dependencies, wei, shu);
      game.players.unregister(shu);
      game.rules.process(Defeated, shu, wei);
      fight(game, wu, wei);
      expect(alliances.atWar(hebei, wu)).to.equal(false);
    });

    it('should be gone to only while it is on', (): void => {
      const { alliances, dependencies, wei, shu, wu } = allies();

      automatic.delete(wu.id());
      declareWar(dependencies, wei, shu);
      makePeace(dependencies, wei, shu);
      expect(alliances.join(wu, shu)).to.equal(false);
      expect(alliances.atWar(wu, wei)).to.equal(false);
    });

    it('should start with a city taken, but not with one that changes sides of itself', (): void => {
      [null, 'a revolt'].forEach((cause): void => {
        const { game, alliances, wei, shu, wu } = allies();

        pretend(game, wei, shu);
        game.interactions
          .getByPlayers(wei, shu)
          .filter((one) => one instanceof Peace)
          .forEach((one) => (one as Peace).expire());
        game.rules.process(Captured as any, {}, wei, shu, cause);
        expect(alliances.atWar(wu, wei)).to.equal(cause === null);
      });
    });

    it('should see an ally of both sides out of it, declared or not', (): void => {
      [declareWar, null].forEach((declared): void => {
        const { game, alliances, dependencies, told, wei, shu, wu } = allies();

        makeAlliance(dependencies, wei, wu);

        if (declared) {
          declared(dependencies, wei, shu);
        } else {
          surprise(game, wei, shu);
          fight(game, wei, shu);
        }

        expect(told).to.deep.equal(['ended Wu Wei']);
        expect(alliances.atWar(wu, wei)).to.equal(false);
        expect(alliances.allied(wu, shu)).to.equal(true);
      });
    });

    it('should not come of what either meant before they were allies', (): void => {
      const { game, alliances, dependencies, told, wei, shu, wu } = setUp();

      pretend(game, shu, wu);
      powers.set(wei.id(), 30);
      alliances.propose(shu, wu);
      dropShamPeace(dependencies, shu, () => 0, 1);
      // And what one means since is put right as its turn starts.
      pretend(game, shu, wu);
      startTurn(game, shu);
      dropShamPeace(dependencies, shu, () => 0, 1);
      expect(told).to.deep.equal(['made Shu Wu']);
      expect(alliances.allied(shu, wu)).to.equal(true);
    });

    it('should be over with a player who is finished off, and held against nobody', (): void => {
      [surprise, declareWar, null].forEach((started): void => {
        const { game, alliances, dependencies, wei, shu, wu, hebei } = allies();

        // Hebei is beaten by the blow itself, before the rest hear of it.
        if (started === surprise) {
          game.players.unregister(hebei);
          game.rules.process(Defeated, hebei, shu);
          surprise(game, shu, hebei);
        } else {
          declareWar(dependencies, hebei, shu);
          game.players.unregister(hebei);
          game.rules.process(Defeated, hebei, shu);
          fight(game, shu, hebei);
        }

        expect(alliances.notes().of('war')).to.have.length(0);
        declareWar(dependencies, wei, shu);
        expect(alliances.atWar(wu, wei)).to.equal(true);
      });
    });

    it('should be another war when a peace between them was made and dropped', (): void => {
      const { game, alliances, dependencies, wei, shu, wu } = allies();

      declareWar(dependencies, shu, wei);
      makePeace(dependencies, shu, wei);
      pretend(game, wei, shu);
      // As Civilization has it, and after every rule of the same priority made before it.
      game.rules.register(
        new TurnStart(
          new Effect((player: Player): void =>
            dropShamPeace(dependencies, player, () => 0, 1)
          )
        ) as any
      );
      startTurn(game, wei);
      expect(alliances.atWar(wei, shu)).to.equal(true);
      fight(game, wei, shu);
      expect(alliances.atWar(wu, wei)).to.equal(true);
    });

    it('should be remembered of a traitor whose ally is gone, and nothing else', (): void => {
      const { game, alliances, dependencies, wei, shu, wu } = allies();

      declareWar(dependencies, shu, wu);
      game.rules.process(Defeated, wu, shu);
      expect(alliances.hasBetrayed(shu)).to.equal(true);
      expect(
        alliances
          .notes()
          .entries()
          .map((note) => note.kind())
      ).to.deep.equal(['betrayal']);

      const loaded = reload(game),
        [, shu2] = loaded.game.players.entries();

      expect(loaded.alliances.hasBetrayed(shu2)).to.equal(true);
      game.rules.process(Defeated, shu, wei);
      expect(alliances.notes().entries()).to.deep.equal([]);
    });

    it('should be a betrayal between allies, which is remembered a while', (): void => {
      [declareWar, null].forEach((declared): void => {
        const { game, alliances, dependencies, told, wei, shu, wu, hebei } =
            allies(),
          cost: boolean[] = [];

        game.rules.register(
          new Betrayed(
            new Effect(
              (by: Player, ally: Player): void =>
                void cost.push(by === shu && ally === wu)
            )
          ) as any
        );

        if (declared) {
          declared(dependencies, shu, wu);
        } else {
          surprise(game, shu, wu);
        }

        expect(alliances.atWar(shu, wu)).to.equal(true);
        expect(told).to.deep.equal(['betrayed Shu Wu']);
        expect(cost).to.deep.equal([true]);
        powers.set(wei.id(), 40);
        expect(alliances.wouldAlly(hebei, shu)).to.equal(false);
        expect(alliances.wouldAlly(hebei, wu)).to.equal(true);

        for (let turn = 0; turn < 30; turn++) {
          game.turn.increment();
        }

        startTurn(game, shu);
        expect(alliances.hasBetrayed(shu)).to.equal(false);
      });
    });
  });

  it('should be offered to a person, who answers, or lets it lapse', (): void => {
    const { game, alliances, told, wei, shu, wu } = setUp();

    automatic.delete(wu.id());
    powers.set(wei.id(), 30);
    expect(alliances.propose(shu, wu)).to.equal('asked');
    alliances.propose(shu, wu);
    expect(told, 'once').to.deep.equal(['offered Shu Wu']);
    expect(alliances.answer(wu, shu, false)).to.equal(false);
    expect(alliances.answer(wu, shu, true), 'answered').to.equal(false);
    alliances.propose(shu, wu);
    expect(alliances.answer(wu, shu, true)).to.equal(true);
    alliances.leave(wu, shu);

    alliances.propose(shu, wu);

    for (let turn = 0; turn < 5; turn++) {
      game.turn.increment();
    }

    startTurn(game, wu);
    expect(alliances.answer(wu, shu, true), 'lapsed').to.equal(false);
  });

  it('should not be had of a computer player who has thought better of it', (): void => {
    const { alliances, dependencies, wei, shu, wu, hebei } = setUp();

    automatic.delete(wu.id());
    powers.set(wei.id(), 30);
    alliances.propose(shu, wu);
    alliances.propose(hebei, wu);
    expect(alliances.answer(wu, shu, true)).to.equal(true);
    declareWar(dependencies, wu, shu);
    expect(alliances.answer(wu, hebei, true), 'a traitor').to.equal(false);
    expect(alliances.propose(wu, hebei), 'asked back').to.equal('refused');
  });

  it('should not be asked for again and again', (): void => {
    const { game, alliances, told, wei, shu, wu, hebei } = setUp();

    [wu, hebei, wei].forEach((player) => automatic.delete(player.id()));
    powers.set(wei.id(), 30);
    powers.set(wu.id(), 12);
    startTurn(game, shu);
    expect(told).to.deep.equal(['offered Shu Wu']);
    alliances.answer(wu, shu, false);
    startTurn(game, shu);
    expect(told.slice(1), 'somebody else').to.deep.equal(['offered Shu Hebei']);

    for (let turn = 0; turn < 15; turn++) {
      game.turn.increment();
    }

    startTurn(game, wu);
    startTurn(game, shu);
    expect(told.slice(2)).to.deep.equal(['offered Shu Wu']);
  });

  it('should leave computer players who are allies nothing to negotiate', (): void => {
    const { game, alliances, wei, shu, wu } = setUp();

    powers.set(wei.id(), 30);
    alliances.propose(shu, wu);
    expect(game.rules.process(MayNegotiate, shu, wu)).to.deep.equal([false]);
    expect(game.rules.process(MayNegotiate, shu, wei)).to.deep.equal([]);
    automatic.delete(wu.id());
    expect(game.rules.process(MayNegotiate, shu, wu)).to.deep.equal([]);
  });

  it('should be saved with the game, with what is waiting and remembered', (): void => {
    const { game, alliances, dependencies, wei, shu, wu, hebei } = setUp();

    powers.set(wei.id(), 30);
    alliances.propose(shu, wu);
    declareWar(dependencies, shu, wu);
    automatic.delete(wu.id());
    alliances.propose(hebei, wu);

    const loaded = reload(game),
      [, shu2, wu2, hebei2] = loaded.game.players.entries();

    expect(loaded.alliances.hasBetrayed(shu2)).to.equal(true);
    expect(loaded.alliances.atWar(shu2, wu2)).to.equal(true);
    expect(loaded.alliances.answer(wu2, hebei2, true)).to.equal(true);

    const again = reload(loaded.game),
      [, , wu3, hebei3] = again.game.players.entries();

    expect(again.alliances.allied(wu3, hebei3)).to.equal(true);
  });
});

describe('what a person is offered', (): void => {
  const actions = (game: Game, player: Player) =>
      game.rules.process(PlayerActionRule, player).flat(),
    names = (game: Game, player: Player): string[] =>
      actions(game, player).map((action) => action.constructor.name),
    told = (
      alliances: Parameters<typeof allianceReport>[0],
      player: Player,
      civilization: string
    ) =>
      allianceReport(alliances, player).find(
        (power) => power.civilization === civilization
      )!;

  it('should let a person ask, and say who would have it', (): void => {
    const { game, alliances, wei, shu, wu } = setUp();

    expect(names(game, wu)).to.deep.equal([]);
    automatic.delete(wu.id());
    expect(names(game, wu)).to.deep.equal(['ProposeAlliance']);
    expect(told(alliances, wu, 'Shu')).to.deep.include({
      relation: 'peace',
      canAsk: true,
      willing: false,
    });

    powers.set(wei.id(), 30);
    expect(told(alliances, wu, 'Shu').willing).to.equal(true);

    alliances.propose(wu, shu);
    expect(told(alliances, wu, 'Shu')).to.deep.include({
      relation: 'ally',
      canAsk: false,
      willing: null,
    });
    expect(told(alliances, wei, 'Shu').allies).to.deep.equal(['Wu']);
    expect(names(game, wu)).to.deep.equal(['ProposeAlliance', 'LeaveAlliance']);
  });

  it('should say nothing of whom they haven’t met, nor of a peace quietly dropped', (): void => {
    const { game, alliances, dependencies, wei, shu, wu, hebei } = setUp();

    automatic.delete(wu.id());
    makeAlliance(dependencies, shu, hebei);
    expect(told(alliances, wu, 'Shu').allies).to.deep.equal(['Hebei']);
    game.interactions
      .entries()
      .filter(
        (one) => one.players().includes(wu) && one.players().includes(hebei)
      )
      .forEach((one) => game.interactions.unregister(one));
    expect(told(alliances, wu, 'Shu').allies).to.deep.equal([]);

    const before = told(alliances, wu, 'Wei');

    pretend(game, wei, wu);
    dropShamPeace(dependencies, wei, () => 0, 1);
    expect(alliances.atWar(wei, wu)).to.equal(true);
    expect(before).to.deep.include({ relation: 'peace', canAsk: true });
    expect(told(alliances, wu, 'Wei')).to.deep.equal(before);
    expect(alliances.propose(wu, wei)).to.equal('refused');
  });

  it('should have no offer outlast a war', (): void => {
    const { alliances, dependencies, shu, wu } = setUp();

    automatic.clear();
    alliances.propose(shu, wu);
    expect(alliances.hasAsked(shu, wu)).to.equal(true);
    declareWar(dependencies, wu, shu);
    makePeace(dependencies, wu, shu);
    expect(alliances.hasAsked(shu, wu)).to.equal(false);
    expect(alliances.toAnswer(wu)).to.have.length(0);
  });

  it('should have them answer an offer', (): void => {
    const { game, alliances, wei, shu, wu } = setUp();

    powers.set(wei.id(), 30);
    automatic.delete(wu.id());
    alliances.propose(shu, wu);

    const [answer] = actions(game, wu);

    expect(answer instanceof AnswerAlliance).to.equal(true);
    expect(told(alliances, wu, 'Shu').notes).to.deep.equal([
      { id: answer.value().id(), kind: 'offer', against: null, turns: 5 },
    ]);
    // A page is told of it with its action alone, so it has a key of its own to be sent in full by, and names who it's from.
    expect(answer.value().actionKey()).to.equal(answer.value().id());
    expect(
      answer.value().toPlainObject().objects[answer.value().id()]
    ).to.include({
      kind: 'offer',
      fromCivilization: 'Shu',
      againstCivilization: null,
    });
    // Nobody else's to answer.
    expect(alliances.reply(wei, answer.value(), true)).to.equal(false);
    expect(alliances.reply(wu, answer.value(), true)).to.equal(true);
    expect(alliances.allied(shu, wu)).to.equal(true);
    expect(alliances.reply(wu, answer.value(), true)).to.equal(false);
  });

  it('should have them answer a call, and lose the ally at once by refusing', (): void => {
    [true, false].forEach((accept): void => {
      const { game, alliances, dependencies, wei, shu, wu } = setUp();

      automatic.delete(wu.id());
      makeAlliance(dependencies, shu, wu);
      declareWar(dependencies, wei, shu, true);

      const [answer] = actions(game, wu);

      expect(told(alliances, wu, 'Shu').notes).to.deep.equal([
        { id: answer.value().id(), kind: 'call', against: 'Wei', turns: 3 },
      ]);
      expect(alliances.reply(wu, answer.value(), accept)).to.equal(true);
      expect(alliances.allied(shu, wu)).to.equal(accept);
      expect(alliances.atWar(wu, wei)).to.equal(accept);
      expect(alliances.hasBetrayed(wu)).to.equal(false);
      expect(told(alliances, wu, 'Shu').notes).to.deep.equal([]);
    });
  });

  it('should have one person wait for another’s answer', (): void => {
    const { alliances, shu, wu } = setUp();

    automatic.clear();
    alliances.propose(shu, wu);
    expect(told(alliances, shu, 'Wu')).to.deep.include({
      asked: true,
      canAsk: false,
      willing: null,
    });
  });
});

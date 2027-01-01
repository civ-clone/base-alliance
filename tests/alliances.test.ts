import { Betrayed } from '..';
import { declareWar } from '@civ-clone/base-diplomacy/lib/declareWar';
import setUp, { automatic, powers, reload } from './lib/setUp';
import Effect from '@civ-clone/core-rule/Effect';
import Game from '@civ-clone/core-game/Game';
import MayNegotiate from '@civ-clone/library-diplomacy/Rules/Player/MayNegotiate';
import Peace from '@civ-clone/base-diplomacy-declaration-peace/Peace';
import Player from '@civ-clone/core-player/Player';
import {
  TreatyLevel,
  treatyLevel,
} from '@civ-clone/base-diplomacy/lib/treatyLevel';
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
      expect(again.alliances.notes().entries()).to.deep.equal([]);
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

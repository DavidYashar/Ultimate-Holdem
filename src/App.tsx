import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { RANK_LABEL, SUIT_LABEL, rankOf, suitOf, type Card } from './engine/hand';
import { deal, riverCallValue, settle, tripsPay, type Deal, type Settlement } from './engine/round';
import { ChipFace, ChipRack } from './ChipRack';

type Phase = 'preflop' | 'flop' | 'river' | 'done';

type Grade = { call: number; fold: number; chose: 'call' | 'fold' };

type Round = {
  id: number;
  ante: number;
  cards: Deal;
  trips: number;
  play: number;
  phase: Phase;
  folded: boolean;
  result: Settlement | null;
  grade: Grade | null;
};

const START_CHIPS = 2000;
const MIN_ANTE = 10;
const ADD_VALUES = [10, 25, 50, 100];

const chips = (n: number) => n.toLocaleString('en-US');
const signed = (units: number, ante: number) => {
  const value = Math.round(units * ante);
  return `${value > 0 ? '+' : ''}${chips(value)}`;
};

function PlayingCard({
  card,
  faceUp,
  small,
  dealDelay = 0,
  flipDelay = 0,
}: {
  card: Card;
  faceUp: boolean;
  small?: boolean;
  dealDelay?: number;
  flipDelay?: number;
}) {
  const label = `${RANK_LABEL[rankOf(card)]} of ${['clubs', 'diamonds', 'hearts', 'spades'][suitOf(card)]}`;
  const file = `${RANK_LABEL[rankOf(card)]}${SUIT_LABEL[suitOf(card)]}`;
  return (
    <span
      className={`pcard ${small ? 'pcard-small' : ''} ${faceUp ? 'is-up' : ''}`}
      style={{ '--deal-delay': `${dealDelay}ms`, '--flip-delay': `${flipDelay}ms` } as CSSProperties}
      role="img"
      aria-label={faceUp ? label : 'Face down card'}
    >
      <span className="pcard-inner">
        <span className="pcard-face pcard-back">
          <img src="/cards/back.webp" alt="" width={1024} height={1536} draggable={false} />
        </span>
        <span className="pcard-face pcard-front">
          <img src={`/cards/${file}.webp`} alt="" width={1024} height={1536} draggable={false} />
        </span>
      </span>
    </span>
  );
}

function Guide({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <div className={`guide ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="guide-backdrop" onClick={onClose} />
      <section className="guide-panel" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <button type="button" className="guide-close" onClick={onClose} aria-label="Close the guide">
          ×
        </button>
        <h2 id="guide-title">How to play</h2>
        <p>
          Set the ante with chips from the tray, or the chip row on a phone. The blind is always
          equal to it. Click a chip to add it, click your ante chip to take one back, then deal.
        </p>
        <p>
          You get two cards, the dealer gets two, and five community cards follow. Check or raise
          4x before the flop, 2x after the flop, and 1x or fold after the river.
        </p>
        <p>
          The dealer needs a pair or better to qualify. If the dealer does not, the ante pushes,
          while the play and blind bets still settle against the hands. Ties push all bets.
        </p>
        <p>
          Blind pays: straight 1 to 1, flush 3 to 2, full house 3 to 1, four of a kind 10 to 1,
          straight flush 50 to 1, royal flush 500 to 1. Below a straight the blind pushes.
        </p>
        <p>
          Trips is optional and rides with the ante: click the diamond to add one ante-sized
          chip, click it again to take it back. It pays on your own cards: three of a kind
          3 to 1, straight 4 to 1, flush 7 to 1, full house 8 to 1, four of a kind 30 to 1,
          straight flush 40 to 1, royal flush 50 to 1. Two pair or worse loses.
        </p>
        <p>Best five-card hand wins. Play money only.</p>
      </section>
    </div>
  );
}

export default function App() {
  const [chipCount, setChipCount] = useState(START_CHIPS);
  const [anteChips, setAnteChips] = useState<number[]>([]);
  const [round, setRound] = useState<Round | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [tripsOn, setTripsOn] = useState(false);
  const pendingCredit = useRef(0);

  const applyPendingCredit = () => {
    const credit = pendingCredit.current;
    pendingCredit.current = 0;
    if (credit !== 0) setChipCount((c) => c + credit);
  };

  const pendingAnte = anteChips.reduce((sum, value) => sum + value, 0);
  const stakeUnits = tripsOn ? 3 : 2;
  const canDeal = pendingAnte >= MIN_ANTE && chipCount >= pendingAnte * stakeUnits;

  const addChip = (value: number) => {
    if (round) return;
    if (chipCount < (pendingAnte + value) * stakeUnits) return;
    setAnteChips((current) => [...current, value]);
  };

  const removeChip = () => {
    if (round) return;
    const next = anteChips.slice(0, -1);
    setAnteChips(next);
    if (next.reduce((sum, value) => sum + value, 0) === 0) setTripsOn(false);
  };

  const clearAnte = () => {
    if (round) return;
    setAnteChips([]);
    setTripsOn(false);
  };

  const toggleTrips = () => {
    if (round) return;
    if (tripsOn) {
      setTripsOn(false);
      return;
    }
    if (pendingAnte < MIN_ANTE || chipCount < pendingAnte * 3) return;
    setTripsOn(true);
  };

  const dealHand = () => {
    if (round || !canDeal) return;
    const ante = pendingAnte;
    setChipCount((c) => c - ante * stakeUnits);
    setRound({
      id: Date.now(),
      ante,
      cards: deal(),
      trips: tripsOn ? 1 : 0,
      play: 0,
      phase: 'preflop',
      folded: false,
      result: null,
      grade: null,
    });
  };

  const finish = (current: Round, play: number, folded: boolean, result: Settlement, grade: Grade | null) => {
    const ante = current.ante;
    const tripsWin = current.trips ? tripsPay(result.playerScore) : 0;
    const tripsCredit = tripsWin > 0 ? (1 + tripsWin) * ante : 0;
    pendingCredit.current = Math.round((2 + play + result.net) * ante + tripsCredit);
    setRound({ ...current, play, folded, phase: 'done', result, grade });
  };

  const raise = (mult: number) => {
    if (!round) return;
    const ante = round.ante;
    if (chipCount < mult * ante) return;
    const result = settle(round.cards.player, round.cards.dealer, round.cards.board, mult, false);
    const grade: Grade | null =
      round.phase === 'river'
        ? { call: riverCallValue(round.cards.player, round.cards.board), fold: -2, chose: 'call' }
        : null;
    setChipCount((c) => c - mult * ante);
    finish(round, mult, false, result, grade);
  };

  const fold = () => {
    if (!round || round.phase !== 'river') return;
    const result = settle(round.cards.player, round.cards.dealer, round.cards.board, 0, true);
    const grade: Grade = {
      call: riverCallValue(round.cards.player, round.cards.board),
      fold: -2,
      chose: 'fold',
    };
    finish(round, 0, true, result, grade);
  };

  const check = () => {
    if (!round) return;
    if (round.phase === 'preflop') setRound({ ...round, phase: 'flop' });
    else if (round.phase === 'flop') setRound({ ...round, phase: 'river' });
  };

  const nextRound = () => setRound(null);

  const resetChips = () => {
    pendingCredit.current = 0;
    setChipCount(START_CHIPS);
    setAnteChips([]);
    setTripsOn(false);
    setRound(null);
  };

  return (
    <div className="app">
      <Table
        round={round}
        ante={round?.ante ?? pendingAnte}
        anteChips={anteChips}
        canDeal={canDeal}
        chipCount={chipCount}
        onGuide={() => setGuideOpen(true)}
        onAddChip={addChip}
        onRemoveChip={removeChip}
        onClearAnte={clearAnte}
        onDeal={dealHand}
        onCheck={check}
        onRaise={raise}
        onFold={fold}
        onNext={nextRound}
        onReset={resetChips}
        onRevealComplete={applyPendingCredit}
        tripsOn={round ? round.trips > 0 : tripsOn}
        onToggleTrips={toggleTrips}
      />
      <Guide open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}

function Table({
  round,
  ante,
  anteChips,
  canDeal,
  chipCount,
  onGuide,
  onAddChip,
  onRemoveChip,
  onClearAnte,
  onDeal,
  onCheck,
  onRaise,
  onFold,
  onNext,
  onReset,
  onRevealComplete,
  tripsOn,
  onToggleTrips,
}: {
  round: Round | null;
  ante: number;
  anteChips: number[];
  canDeal: boolean;
  chipCount: number;
  onGuide: () => void;
  onAddChip: (value: number) => void;
  onRemoveChip: () => void;
  onClearAnte: () => void;
  onDeal: () => void;
  onCheck: () => void;
  onRaise: (mult: number) => void;
  onFold: () => void;
  onNext: () => void;
  onReset: () => void;
  onRevealComplete: () => void;
  tripsOn: boolean;
  onToggleTrips: () => void;
}) {
  const STEP = 500;
  const betting = !round;
  const settled = !!round && round.phase === 'done';
  const result = round?.result ?? null;
  const mainNet = result ? result.net : 0;
  const tripsWin = round?.trips && result ? tripsPay(result.playerScore) : 0;
  const tripsUnits = round?.trips ? (tripsWin > 0 ? tripsWin : -1) : 0;
  const totalNet = mainNet + tripsUnits;

  const [playerUp, setPlayerUp] = useState(false);
  const [boardUp, setBoardUp] = useState([false, false, false, false, false]);
  const [dealerUp, setDealerUp] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  };

  useEffect(() => {
    clearTimers();
    setPlayerUp(false);
    setBoardUp([false, false, false, false, false]);
    setDealerUp(false);
    setShowResult(false);
    setBusy(false);
    if (!round) return undefined;
    later(() => setPlayerUp(true), STEP);
    return () => clearTimers();
  }, [round?.id]);

  useEffect(() => () => clearTimers(), []);

  const revealCards = (indices: number[], firstDelay: number) => {
    indices.forEach((index, i) => {
      later(() => {
        setBoardUp((prev) => {
          const next = [...prev];
          next[index] = true;
          return next;
        });
      }, firstDelay + i * STEP);
    });
  };

  const handleCheck = () => {
    if (!round || busy) return;
    if (round.phase === 'preflop') {
      setBusy(true);
      revealCards([2, 1, 0], STEP);
      later(() => {
        onCheck();
        setBusy(false);
      }, STEP + 3 * STEP);
    } else if (round.phase === 'flop') {
      setBusy(true);
      revealCards([3, 4], STEP);
      later(() => {
        onCheck();
        setBusy(false);
      }, STEP + 2 * STEP);
    }
  };

  const handleRaise = (mult: number) => {
    if (!round || busy) return;
    const street = round.phase;
    setBusy(true);
    onRaise(mult);
    let dealerAt = STEP;
    if (street === 'preflop') {
      revealCards([2, 1, 0], STEP);
      revealCards([3, 4], STEP + 3 * STEP);
      dealerAt = STEP + 5 * STEP;
    } else if (street === 'flop') {
      revealCards([3, 4], STEP);
      dealerAt = STEP + 2 * STEP;
    }
    later(() => setDealerUp(true), dealerAt);
    later(() => {
      setShowResult(true);
      setBusy(false);
      onRevealComplete();
    }, dealerAt + STEP);
  };

  const handleFold = () => {
    if (!round || busy) return;
    setBusy(true);
    onFold();
    later(() => {
      setShowResult(true);
      setBusy(false);
      onRevealComplete();
    }, STEP);
  };

  const newRoundRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (showResult) newRoundRef.current?.focus();
  }, [showResult]);

  const anteChip = (label: string) => {
    if (ante > 0) {
      return (
        <button
          type="button"
          className="wager-chip"
          onClick={onRemoveChip}
          disabled={!betting || anteChips.length === 0}
          aria-label={`${label} ${chips(ante)}, remove one chip`}
        >
          <ChipFace value={ante} />
        </button>
      );
    }
    return <span className="chip-ring"><span aria-hidden="true">0</span></span>;
  };

  const card = (index: number) => {
    if (!round) return null;
    return (
      <PlayingCard
        key={`${round.id}-board-${index}`}
        card={round.cards.board[index]}
        faceUp={boardUp[index]}
        dealDelay={index * 40}
      />
    );
  };

  return (
    <main className="table">
      <h1 className="sr-only">Ultimate Hold'em table</h1>
      <div className="casino-felt">
        <button
          type="button"
          className="guide-chip"
          onClick={onGuide}
          aria-label="Open the how-to-play guide"
          inert={showResult ? true : undefined}
        >
          <ChipFace value={100} size={46} label="?" />
        </button>

        <div className="felt-content" inert={showResult ? true : undefined}>
          <section className="zone dealer">
            <p className="zone-label">
              Dealer
              {showResult && result && !result.folded ? <span className="hand-name"> · {result.dealerHand}</span> : null}
            </p>
            <div className="cards">
              {round ? (
                <>
                  <PlayingCard key={`${round.id}-dealer-0`} card={round.cards.dealer[0]} faceUp={dealerUp} />
                  <PlayingCard
                    key={`${round.id}-dealer-1`}
                    card={round.cards.dealer[1]}
                    faceUp={dealerUp}
                    dealDelay={80}
                    flipDelay={120}
                  />
                </>
              ) : (
                <>
                  <span className="card-slot" aria-hidden="true" />
                  <span className="card-slot" aria-hidden="true" />
                </>
              )}
            </div>
            {showResult && result && !result.qualified ? (
              <p className="note">Dealer has no pair, so the ante pushes.</p>
            ) : null}
          </section>

          <div className="felt-title">Ultimate Hold’em</div>
          <svg className="felt-rule" viewBox="0 0 340 60" role="img" aria-label="Ante pushes if the dealer has less than a pair">
            <defs>
              <path id="ante-rule-arc" d="M 12 6 Q 170 96 328 6" />
            </defs>
            <text className="felt-rule-text" fill="currentColor" fontSize="9" letterSpacing="1.7">
              <textPath href="#ante-rule-arc" startOffset="50%" textAnchor="middle">
                ANTE PUSHES IF DEALER HAS LESS THAN A PAIR
              </textPath>
            </text>
          </svg>

          <section className="zone board">
            <p className="zone-label">Community</p>
            <div className="board-cards">
              <div className="board-row">
                {[0, 1, 2].map((index) =>
                  round ? card(index) : <span key={`slot-${index}`} className="card-slot" aria-hidden="true" />,
                )}
              </div>
              <div className="board-row">
                {[3, 4].map((index) =>
                  round ? card(index) : <span key={`slot-${index}`} className="card-slot" aria-hidden="true" />,
                )}
              </div>
            </div>
          </section>

          <div className="felt-bottom">
            <section className="zone player">
              <p className="zone-label">
                You
                {showResult && result ? <span className="hand-name"> · {result.playerHand}</span> : null}
              </p>
              <div className="cards">
                {round ? (
                  <>
                    <PlayingCard
                      key={`${round.id}-player-0`}
                      card={round.cards.player[0]}
                      faceUp={playerUp}
                      dealDelay={60}
                    />
                    <PlayingCard
                      key={`${round.id}-player-1`}
                      card={round.cards.player[1]}
                      faceUp={playerUp}
                      dealDelay={140}
                      flipDelay={120}
                    />
                  </>
                ) : (
                  <>
                    <span className="card-slot" aria-hidden="true" />
                    <span className="card-slot" aria-hidden="true" />
                  </>
                )}
              </div>
            </section>

            <div className="felt-bets" aria-label="Wagers this hand">
              <div className="wager-column">
                <div className="wager-spot trips-spot">
                  <button
                    type="button"
                    className="trips-button"
                    onClick={onToggleTrips}
                    disabled={!betting || ante < MIN_ANTE || (!tripsOn && chipCount < ante * 3)}
                    aria-pressed={tripsOn}
                    aria-label={tripsOn ? `Remove the ${chips(ante)} Trips bet` : `Add a ${chips(ante)} Trips bet`}
                  >
                    {tripsOn ? (
                      <ChipFace value={ante} />
                    ) : (
                      <span className="trips-token">
                        <svg viewBox="0 0 40 40" role="img" aria-label="Trips 0">
                          <polygon points="20,1 39,20 20,39 1,20" fill="rgba(4, 20, 15, 0.25)" stroke="#d3ba85" strokeWidth="1.1" />
                          <text x="20" y="24" textAnchor="middle" fill="#f2ebdc" fontSize="12" fontWeight="700">0</text>
                        </svg>
                      </span>
                    )}
                  </button>
                  <span>Trips</span>
                </div>
                <div className="ante-blind-row">
                  <div className="wager-spot" aria-label={`Ante ${chips(ante)}`}>
                    {anteChip('Ante')}
                    <span>Ante</span>
                  </div>
                  <span className="equals" aria-hidden="true">=</span>
                  <div className="wager-spot" aria-label={`Blind ${chips(ante)}`}>
                    {anteChip('Blind')}
                    <span>Blind</span>
                  </div>
                </div>
                <div className="wager-spot" aria-label={`Play ${chips(round ? round.play * round.ante : 0)}`}>
                  {round && round.play > 0 ? (
                    <ChipFace value={round.play * round.ante} />
                  ) : (
                    <span className="chip-ring"><span aria-hidden="true">0</span></span>
                  )}
                  <span>Play</span>
                </div>
              </div>
              <ChipRack amount={chipCount} onAdd={betting ? onAddChip : undefined} />
            </div>
          </div>
        </div>

        <div className="table-bottom"
          onPointerDown={(event) => {
            if (event.pointerType !== 'touch' || !(event.target instanceof Element)) return;
            const button = event.target.closest<HTMLButtonElement>('.actions button:enabled');
            if (button) {
              button.dataset.pressed = 'true';
              button.setPointerCapture(event.pointerId);
            }
          }}
          onLostPointerCapture={(event) => {
            if (event.target instanceof HTMLButtonElement) delete event.target.dataset.pressed;
          }}
        >
          <p className="mobile-bet-total">
            <span>Chips</span>
            <strong>{chips(chipCount)}</strong>
          </p>
          <div className={`mobile-bet-chips ${betting ? '' : 'is-locked'}`} aria-label="Chips">
            {ADD_VALUES.map((value) => (
              <button
                key={value}
                type="button"
                className="mobile-chip"
                onClick={() => onAddChip(value)}
                disabled={!betting || chipCount < (ante + value) * (tripsOn ? 3 : 2)}
                aria-label={betting ? `Add a ${value} chip` : `${value} chip`}
              >
                <ChipFace value={value} size={38} />
              </button>
            ))}
          </div>
          {betting ? (
            <div className="actions">
              <button type="button" className="primary" onClick={onDeal} disabled={!canDeal}>
                {canDeal ? `Deal (${chips(ante * (tripsOn ? 3 : 2))})` : 'Add chips'}
              </button>
              <button
                type="button"
                className="ghost"
                onClick={chipCount < MIN_ANTE * 2 ? onReset : onClearAnte}
                disabled={chipCount >= MIN_ANTE * 2 && anteChips.length === 0}
              >
                {chipCount < MIN_ANTE * 2 ? 'Reset chips' : 'Clear ante'}
              </button>
            </div>
          ) : settled ? (
            <div className="actions">
              <button
                type="button"
                className="primary"
                onClick={onNext}
                disabled={!showResult}
                ref={newRoundRef}
              >
                New round
              </button>
              <button type="button" className="ghost" onClick={onReset} disabled={!showResult}>
                Reset chips
              </button>
            </div>
          ) : round ? (
            <div className="actions">
              {round.phase === 'preflop' ? (
                <>
                  <button type="button" className="primary" onClick={() => handleRaise(4)} disabled={busy}>
                    Raise 4×
                  </button>
                  <button type="button" className="ghost" onClick={handleCheck} disabled={busy}>
                    Check
                  </button>
                </>
              ) : null}
              {round.phase === 'flop' ? (
                <>
                  <button type="button" className="primary" onClick={() => handleRaise(2)} disabled={busy}>
                    Raise 2×
                  </button>
                  <button type="button" className="ghost" onClick={handleCheck} disabled={busy}>
                    Check
                  </button>
                </>
              ) : null}
              {round.phase === 'river' ? (
                <>
                  <button type="button" className="primary" onClick={() => handleRaise(1)} disabled={busy}>
                    Raise 1×
                  </button>
                  <button type="button" className="danger" onClick={handleFold} disabled={busy}>
                    Fold
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      {showResult && result ? (
        <div className="result-popup" role="status" aria-live="polite">
          <div className={`result ${totalNet > 0 ? 'win' : totalNet < 0 ? 'loss' : 'push'}`}>
            <p className="result-title" id="result-title">
              {mainNet > 0 ? 'Hand won' : mainNet < 0 ? (result.folded ? 'Folded' : 'Dealer wins') : 'Push'}
            </p>
            <p className="result-line">
              {result.folded
                ? 'Folded. The dealer hand stays face down.'
                : `You ${result.playerHand.toLowerCase()} · dealer ${result.dealerHand.toLowerCase()}`}
            </p>
            <p className="result-line">
              Ante {signed(result.ante, ante)} · Play {signed(result.play, ante)} · Blind{' '}
              {signed(result.blind, ante)}
              {round?.trips ? <> · Trips {signed(tripsUnits, ante)}</> : null} · Net{' '}
              <strong>
                {totalNet > 0 ? '+' : ''}
                {chips(Math.round(totalNet * ante))}
              </strong>
            </p>
            {round?.grade ? (
              <p className="grade">
                River grade: calling was worth {round.grade.call.toFixed(2)} units, folding -2.00.
                {round.grade.chose === 'call'
                  ? round.grade.call > -2
                    ? ' Calling was correct.'
                    : ' Folding was better.'
                  : round.grade.call > -2
                    ? ' Calling would have been better.'
                    : ' Folding was correct.'}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
      </div>
    </main>
  );
}

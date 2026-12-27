import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { installExperimentMenu } from '../../../shared/experiment-menu';

const settings = document.createElement('div');
installExperimentMenu(settings);
const MAX_PLAYERS = 10;
const WORDS = [
	'LOVE', 'DANCE', 'NIGHT', 'HEART', 'FIRE', 'HOME', 'BLUE', 'RUN', 'DREAM', 'LIGHT',
	'RAIN', 'DAY', 'SWEET', 'FEEL', 'HIGH', 'CRAZY', 'WORLD', 'FREE', 'WILD', 'TIME',
	'BABY', 'STAR', 'MONEY', 'WATER', 'MAGIC', 'HAPPY', 'GOLD', 'KISS', 'ROAD', 'SUN',
	'MOON', 'SKY', 'SOUL', 'HAND', 'EYES', 'FACE', 'SMILE', 'TEARS', 'CRY', 'LAUGH',
	'SING', 'MUSIC', 'SONG', 'SOUND', 'BEAT', 'ROCK', 'ROLL', 'RADIO', 'PARTY', 'MOVE',
	'STAY', 'GO', 'COME', 'BACK', 'LEAVE', 'STOP', 'START', 'WAIT', 'FALL', 'FLY',
	'HOLD', 'TOUCH', 'CALL', 'NAME', 'SAY', 'TELL', 'KNOW', 'WANT', 'NEED', 'GIVE',
	'LIFE', 'LIVE', 'GOOD', 'BAD', 'TRUE', 'WRONG', 'RIGHT', 'ALONE', 'AGAIN', 'ALWAYS',
	'RED', 'BLACK', 'WHITE', 'GREEN', 'COLD', 'HOT', 'WIND', 'SNOW', 'SEA', 'RIVER',
	'CITY', 'STREET', 'CAR', 'TRAIN', 'LONG', 'WAY', 'AWAY', 'LIGHTS', 'SHINE', 'GIRL',
];

const PLAYER_COLORS = ['coral', 'cyan', 'gold', 'violet', 'lime', 'blue', 'pink', 'orange', 'yellow', 'teal'] as const;
type PlayerColor = (typeof PLAYER_COLORS)[number];
type Phase = 'ready' | 'playing' | 'judging' | 'round-over' | 'won';

interface Player {
	readonly id: number;
	readonly name: string;
	readonly color: PlayerColor;
	readonly score: number;
}

const makePlayer = function(id: number): Player {
	const color = PLAYER_COLORS[(id - 1) % PLAYER_COLORS.length] ?? 'coral';
	return { id, name: `PLAYER ${id}`, color, score: 0 };
};

const shuffleWords = function(previous = ''): string[] {
	const deck = [...new Set(WORDS)];
	for (let i = deck.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		const a = deck[i];
		const b = deck[j];
		if (a !== undefined && b !== undefined) [deck[i], deck[j]] = [b, a];
	}
	if (deck[0] === previous) return [...deck.slice(1), previous];
	return deck;
};

const playerKey = function(index: number, total: number): string {
	if (total === 2) return index === 0 ? 'A' : 'L';
	return index === 9 ? '0' : String(index + 1);
};

const App = function() {
	const [phase, setPhase] = useState<Phase>('ready');
	const [players, setPlayers] = useState<Player[]>([makePlayer(1), makePlayer(2)]);
	const [deck, setDeck] = useState(() => shuffleWords());
	const [drawn, setDrawn] = useState(0);
	const word = phase === 'ready' ? '' : deck[drawn - 1] ?? '';
	const [roundSeconds, setRoundSeconds] = useState(10);
	const [pointsToWin, setPointsToWin] = useState(5);
	const [secondsRemaining, setSecondsRemaining] = useState(roundSeconds);
	const [pausedMs, setPausedMs] = useState(roundSeconds * 1000);
	const [deadline, setDeadline] = useState<number | null>(null);
	const [roundNumber, setRoundNumber] = useState(0);
	const [claimedPlayerId, setClaimedPlayerId] = useState<number | null>(null);
	const [muted, setMuted] = useState<number[]>([]);
	const [winnerId, setWinnerId] = useState<number | null>(null);
	const [roundMessage, setRoundMessage] = useState('Buzz in and sing a lyric with the word.');
	const audioContextRef = useRef<AudioContext | null>(null);
	const timeoutPlayedRef = useRef(false);

	const enableAudio = useCallback(function(): void {
		if (typeof window.AudioContext !== 'function') return;
		const context = audioContextRef.current ?? new window.AudioContext();
		audioContextRef.current = context;
		if (context.state === 'suspended') {
			void context.resume().catch(function(): void { return; });
		}
	}, []);

	const playKlaxon = useCallback(function(): void {
		if (timeoutPlayedRef.current) return;
		timeoutPlayedRef.current = true;
		const context = audioContextRef.current;
		if (!context) return;

		const oscillator = context.createOscillator();
		const gain = context.createGain();
		const startAt = context.currentTime + 0.02;
		oscillator.type = 'sawtooth';
		oscillator.frequency.setValueAtTime(560, startAt);
		oscillator.frequency.setValueAtTime(410, startAt + 0.2);
		oscillator.frequency.setValueAtTime(560, startAt + 0.4);
		oscillator.frequency.setValueAtTime(410, startAt + 0.6);
		gain.gain.setValueAtTime(0.0001, startAt);
		gain.gain.exponentialRampToValueAtTime(0.14, startAt + 0.025);
		gain.gain.setValueAtTime(0.14, startAt + 0.67);
		gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.82);
		oscillator.connect(gain);
		gain.connect(context.destination);
		oscillator.start(startAt);
		oscillator.stop(startAt + 0.84);
	}, []);

	const startRound = useCallback(function(): void {
		enableAudio();
		timeoutPlayedRef.current = false;
		if (drawn === deck.length) {
			setDeck(shuffleWords(deck[drawn - 1]));
			setDrawn(1);
		} else {
			setDrawn(drawn + 1);
		}
		setRoundNumber(function(current) { return current + 1; });
		setSecondsRemaining(roundSeconds);
		setPausedMs(roundSeconds * 1000);
		setDeadline(Date.now() + roundSeconds * 1000);
		setClaimedPlayerId(null);
		setMuted([]);
		setRoundMessage('Think of a song lyric that contains this word.');
		setPhase('playing');
	}, [deck, drawn, enableAudio, roundSeconds]);

	const buzz = useCallback(function(playerId: number): void {
		if (phase !== 'playing' || muted.includes(playerId)) return;
		if (deadline === null || Date.now() >= deadline) {
			playKlaxon();
			setSecondsRemaining(0);
			setDeadline(null);
			setRoundMessage("Time's up. No point this round.");
			setPhase('round-over');
			return;
		}

		const remainingMs = Math.max(0, deadline - Date.now());
		setSecondsRemaining(Math.max(1, Math.ceil(remainingMs / 1000)));
		setPausedMs(remainingMs);
		setDeadline(null);
		setClaimedPlayerId(playerId);
		setPhase('judging');
	}, [deadline, muted, phase, playKlaxon]);

	const approveAnswer = useCallback(function(): void {
		if (phase !== 'judging' || claimedPlayerId === null) return;
		const player = players.find(function(candidate) { return candidate.id === claimedPlayerId; });
		if (!player) return;

		const nextScore = player.score + 1;
		setPlayers(function(current) {
			return current.map(function(candidate) {
				return candidate.id === claimedPlayerId ? { ...candidate, score: nextScore } : candidate;
			});
		});
		setDeadline(null);
		setRoundMessage(`${player.name} gets the point!`);
		if (nextScore >= pointsToWin) {
			setWinnerId(claimedPlayerId);
			setPhase('won');
			return;
		}
		setPhase('round-over');
	}, [claimedPlayerId, phase, players, pointsToWin]);

	const rejectAnswer = useCallback(function(): void {
		if (phase !== 'judging' || claimedPlayerId === null) return;

		const player = players.find(function(candidate) { return candidate.id === claimedPlayerId; });
		setMuted([...muted, claimedPlayerId]);
		setClaimedPlayerId(null);
		setRoundMessage(`${player?.name ?? 'That player'} is out for this word.`);
		if (muted.length + 1 === players.length) {
			setRoundMessage('Everyone missed. No point this round.');
			setDeadline(null);
			setPhase('round-over');
			return;
		}
		setSecondsRemaining(Math.max(1, Math.ceil(pausedMs / 1000)));
		setDeadline(Date.now() + pausedMs);
		setPhase('playing');
	}, [claimedPlayerId, muted, pausedMs, phase, players]);

	const rematch = useCallback(function(): void {
		timeoutPlayedRef.current = false;
		setPhase('ready');
		setPlayers(function(current) {
			return current.map(function(player) { return { ...player, score: 0 }; });
		});
		setSecondsRemaining(roundSeconds);
		setPausedMs(roundSeconds * 1000);
		setDeadline(null);
		setRoundNumber(0);
		setClaimedPlayerId(null);
		setMuted([]);
		setWinnerId(null);
		setRoundMessage('Buzz in and sing a lyric with the word.');
	}, [roundSeconds]);

	useEffect(function(): (() => void) | undefined {
		if (phase !== 'playing' || deadline === null) return undefined;

		const interval = window.setInterval(function(): void {
			const remainingMs = Math.max(0, deadline - Date.now());
			const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
			setSecondsRemaining(seconds);
			if (seconds === 0) {
				window.clearInterval(interval);
				playKlaxon();
				setDeadline(null);
				setRoundMessage("Time's up. No point this round.");
				setPhase('round-over');
			}
		}, 100);

		return function(): void { window.clearInterval(interval); };
	}, [deadline, phase, playKlaxon]);

	useEffect(function(): (() => void) {
		return function(): void {
			const context = audioContextRef.current;
			if (context) void context.close();
		};
	}, []);

	useEffect(function(): (() => void) {
		const onKeyDown = function(event: KeyboardEvent): void {
			if (event.target instanceof HTMLSelectElement || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
			const key = event.key.toLowerCase();
			const index = players.findIndex(function(_, playerIndex) {
				return playerKey(playerIndex, players.length).toLowerCase() === key;
			});
			const player = players[index];
			if (player) buzz(player.id);
		};

		window.addEventListener('keydown', onKeyDown);
		return function(): void { window.removeEventListener('keydown', onKeyDown); };
	}, [buzz, players]);

	const progress = (secondsRemaining / roundSeconds) * 100;
	const isUrgent = phase === 'playing' && secondsRemaining <= 3;
	const claimedPlayer = players.find(function(player) { return player.id === claimedPlayerId; });
	const winningPlayer = players.find(function(player) { return player.id === winnerId; });
	const cornerGroups = [0, 1, 2, 3].map(function(corner) {
		return players.filter(function(_, index) { return index % 4 === corner; });
	});

	const renderBuzzer = function(player: Player, index: number): ReactElement {
		const isMuted = muted.includes(player.id);
		const isClaimed = claimedPlayerId === player.id;
		const isDisabled = phase !== 'playing' || isMuted;
		const shortcut = playerKey(index, players.length);
		return (
			<button
				className={`buzzer player-${player.color}${isClaimed ? ' claimed' : ''}`}
				key={player.id}
				type="button"
				disabled={isDisabled}
				aria-label={`${player.name}, ${player.score} points, grab the mic${isMuted ? ', muted this round' : ''}`}
				onClick={function(): void { buzz(player.id); }}
			>
				<span className="buzzer-topline"><span>{players.length > 2 ? `P${player.id}` : player.name}</span><kbd>{shortcut}</kbd></span>
				<strong>{isMuted ? 'MUTED' : isClaimed ? 'YOUR MIC' : players.length > 2 ? 'GRAB' : 'GRAB IT'}</strong>
				<span className="buzzer-subline">{isMuted ? 'next word' : players.length > 2 ? `${player.score} / ${pointsToWin}` : `${player.score} / ${pointsToWin} points`}</span>
			</button>
		);
	};

	const canAdvance = phase === 'ready' || phase === 'round-over';
	const nextActionLabel = drawn === deck.length ? 'Shuffle new deck' : phase === 'ready' ? 'Reveal first word' : 'Next word';

	return (
		<main className={`game-shell player-count-${players.length} phase-${phase}`}>
			<header className="masthead">
				<div className="brand-lockup">
					<div className="brand-mic" aria-hidden="true"><span /></div>
					<div>
						<p className="eyebrow">THE QUICK-THINKING SINGING GAME</p>
						<h1>GRAB THE <span>MIC</span></h1>
					</div>
				</div>
			</header>
			{createPortal(
				<fieldset className="game-options" disabled={phase !== 'ready'}>
					<legend>Game options</legend>
					<label>Players
						<select value={players.length} onChange={event => {
							setPlayers(Array.from({ length: Number(event.target.value) }, (_, i) => makePlayer(i + 1)));
						}}>
							{Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => <option key={i}>{i + 2}</option>)}
						</select>
					</label>
					<label>Seconds per word
						<select value={roundSeconds} onChange={event => {
							const seconds = Number(event.target.value);
							setRoundSeconds(seconds);
							setSecondsRemaining(seconds);
						}}>
							{[5, 10, 15, 20, 30].map(value => <option key={value}>{value}</option>)}
						</select>
					</label>
					<label>Points to win
						<select value={pointsToWin} onChange={event => setPointsToWin(Number(event.target.value))}>
							{[3, 5, 7, 10].map(value => <option key={value}>{value}</option>)}
						</select>
					</label>
					{phase !== 'ready' && <small>Reload to change settings and reset scores.</small>}
				</fieldset>, settings
			)}

			<section className={`play-area${players.length > 2 ? ' multi-player' : ' two-player'}`}>
				<section className={`round-card${isUrgent ? ' urgent' : ''}`} aria-label="Current round">
					<div className="round-topline">
						<span className="round-label">ROUND {String(Math.max(roundNumber, 1)).padStart(2, '0')}</span>
						<div className="timer-readout" role="timer" aria-label={`${secondsRemaining} seconds remaining`}>
							<span className="timer-dot" aria-hidden="true" />
							<span>{String(secondsRemaining).padStart(2, '0')}</span>
							<small>SEC</small>
						</div>
					</div>
					<div className="timer-track" aria-hidden="true">
						<div className="timer-fill" style={{ width: `${progress}%` }} />
					</div>

					<div className="prompt-area" aria-live="polite">
						<p className="prompt-caption">{phase === 'ready' ? 'FLIP A WORD CARD' : 'THE WORD IS'}</p>
						<div className={`prompt-word${word === '' ? ' prompt-empty' : ''}`}>
							{word === '' ? 'READY?' : word}
						</div>
						<p className="round-message">
							{phase === 'judging' && claimedPlayer
								? `${claimedPlayer.name} has the mic. Sing a lyric containing “${word}”.`
								: roundMessage}
						</p>
					</div>

					{phase === 'judging' && claimedPlayer && (
						<div className={`judge-panel player-${claimedPlayer.color}`} role="group" aria-label="Judge the answer">
							<p><strong>Does the lyric count?</strong><span>The group decides. Keep lyrics off the screen.</span></p>
							<div className="judge-actions">
								<button className="judge-yes" type="button" onClick={approveAnswer}>COUNTS +1</button>
								<button className="judge-no" type="button" onClick={rejectAnswer}>MISS</button>
							</div>
						</div>
					)}

					{phase === 'won' && winningPlayer && (
						<div className={`winner-panel player-${winningPlayer.color}`} role="status">
							<span className="winner-kicker">MIC CHAMPION</span>
							<h2>{winningPlayer.name} WINS!</h2>
							<button className="next-button" type="button" onClick={rematch}>REMATCH</button>
						</div>
					)}

					{canAdvance && (
						<button className="round-advance" type="button" aria-label={nextActionLabel} onClick={startRound}>
							<span className="next-button">{nextActionLabel}</span>
						</button>
					)}
				</section>

				{players.length === 2 ? (
					<section className="buzzers two-player" aria-label="Player buzzers">
						{players.map(renderBuzzer)}
					</section>
				) : (
					<section className="buzzers multi-player" aria-label="Player buzzers">
						{cornerGroups.map(function(group, cornerIndex) {
							return (
								<div className={`buzzer-corner corner-${cornerIndex}`} key={cornerIndex}>
									{group.map(function(player) {
										const index = players.findIndex(function(candidate) { return candidate.id === player.id; });
										return renderBuzzer(player, index);
									})}
								</div>
							);
						})}
					</section>
				)}
			</section>
		</main>
	);
};

const container = document.getElementById('app');
if (!container) throw new Error('App mount is missing.');

createRoot(container).render(<App />);

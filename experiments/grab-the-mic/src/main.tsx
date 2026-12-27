import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installExperimentMenu } from '../../../shared/experiment-menu';

installExperimentMenu();

const ROUND_SECONDS = 10;
const POINTS_TO_WIN = 5;
const MAX_PLAYERS = 10;
const WORDS = [
	'LOVE', 'DANCE', 'NIGHT', 'HEART', 'FIRE', 'HOME', 'BLUE', 'RUN', 'DREAM', 'LIGHT',
	'RAIN', 'DAY', 'SWEET', 'FEEL', 'HIGH', 'CRAZY', 'WORLD', 'FREE', 'WILD', 'TIME',
	'BABY', 'STAR', 'MONEY', 'WATER', 'MAGIC', 'HAPPY', 'GOLD', 'KISS', 'ROAD', 'SUN',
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

const nextWord = function(previousWord: string): string {
	const options = WORDS.filter(function(word) { return word !== previousWord; });
	const index = Math.floor(Math.random() * options.length);
	return options[index] ?? 'LOVE';
};

const playerKey = function(index: number, total: number): string {
	if (total === 2) return index === 0 ? 'A' : 'L';
	return index === 9 ? '0' : String(index + 1);
};

const App = function() {
	const [phase, setPhase] = useState<Phase>('ready');
	const [players, setPlayers] = useState<Player[]>([makePlayer(1), makePlayer(2)]);
	const [word, setWord] = useState('');
	const [secondsRemaining, setSecondsRemaining] = useState(ROUND_SECONDS);
	const [pausedMs, setPausedMs] = useState(ROUND_SECONDS * 1000);
	const [deadline, setDeadline] = useState<number | null>(null);
	const [roundNumber, setRoundNumber] = useState(0);
	const [claimedPlayerId, setClaimedPlayerId] = useState<number | null>(null);
	const [mutedPlayerId, setMutedPlayerId] = useState<number | null>(null);
	const [winnerId, setWinnerId] = useState<number | null>(null);
	const [roundMessage, setRoundMessage] = useState('Add players if you want, then reveal a word.');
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
		setWord(function(current) { return nextWord(current); });
		setRoundNumber(function(current) { return current + 1; });
		setSecondsRemaining(ROUND_SECONDS);
		setPausedMs(ROUND_SECONDS * 1000);
		setDeadline(Date.now() + ROUND_SECONDS * 1000);
		setClaimedPlayerId(null);
		setMutedPlayerId(null);
		setRoundMessage('Think of a song lyric that contains this word.');
		setPhase('playing');
	}, [enableAudio]);

	const buzz = useCallback(function(playerId: number): void {
		if (phase !== 'playing' || mutedPlayerId === playerId) return;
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
	}, [deadline, mutedPlayerId, phase, playKlaxon]);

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
		if (nextScore >= POINTS_TO_WIN) {
			setWinnerId(claimedPlayerId);
			setPhase('won');
			return;
		}
		setPhase('round-over');
	}, [claimedPlayerId, phase, players]);

	const rejectAnswer = useCallback(function(): void {
		if (phase !== 'judging' || claimedPlayerId === null) return;

		const player = players.find(function(candidate) { return candidate.id === claimedPlayerId; });
		setMutedPlayerId(claimedPlayerId);
		setClaimedPlayerId(null);
		setRoundMessage(`${player?.name ?? 'That player'} is muted until the next word. The others can still buzz.`);
		if (mutedPlayerId !== null) {
			setDeadline(null);
			setPhase('round-over');
			return;
		}
		setSecondsRemaining(Math.max(1, Math.ceil(pausedMs / 1000)));
		setDeadline(Date.now() + pausedMs);
		setPhase('playing');
	}, [claimedPlayerId, mutedPlayerId, pausedMs, phase, players]);

	const rematch = useCallback(function(): void {
		timeoutPlayedRef.current = false;
		setPhase('ready');
		setWord('');
		setPlayers(function(current) {
			return current.map(function(player) { return { ...player, score: 0 }; });
		});
		setSecondsRemaining(ROUND_SECONDS);
		setPausedMs(ROUND_SECONDS * 1000);
		setDeadline(null);
		setRoundNumber(0);
		setClaimedPlayerId(null);
		setMutedPlayerId(null);
		setWinnerId(null);
		setRoundMessage('Add players if you want, then reveal a word.');
	}, []);

	const addPlayer = useCallback(function(): void {
		if (phase !== 'ready') return;
		setPlayers(function(current) {
			if (current.length >= MAX_PLAYERS) return current;
			return [...current, makePlayer(current.length + 1)];
		});
	}, [phase]);

	const removePlayer = useCallback(function(): void {
		if (phase !== 'ready') return;
		setPlayers(function(current) { return current.length <= 2 ? current : current.slice(0, -1); });
	}, [phase]);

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
			if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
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

	const progress = (secondsRemaining / ROUND_SECONDS) * 100;
	const isUrgent = phase === 'playing' && secondsRemaining <= 3;
	const claimedPlayer = players.find(function(player) { return player.id === claimedPlayerId; });
	const winningPlayer = players.find(function(player) { return player.id === winnerId; });
	const cornerGroups = [0, 1, 2, 3].map(function(corner) {
		return players.filter(function(_, index) { return index % 4 === corner; });
	});

	const renderBuzzer = function(player: Player, index: number): ReactElement {
		const isMuted = mutedPlayerId === player.id;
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
				<span className="buzzer-subline">{isMuted ? 'next word' : players.length > 2 ? `${player.score} / ${POINTS_TO_WIN}` : `${player.score} / ${POINTS_TO_WIN} points`}</span>
			</button>
		);
	};

	const canAdvance = phase === 'ready' || phase === 'round-over';
	const nextActionLabel = phase === 'ready' ? 'Reveal first word' : 'Next word';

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
				<div className={`player-setup${phase === 'ready' ? ' setup-ready' : ' setup-locked'}`} role="group" aria-label="Player setup">
					{phase === 'ready' ? (
						<>
							<span className="player-setup-label">PLAYERS</span>
							<button type="button" aria-label="Remove a player" disabled={players.length <= 2} onClick={removePlayer}>−</button>
							<strong aria-live="polite">{players.length}</strong>
							<button type="button" aria-label="Add a player" disabled={players.length >= MAX_PLAYERS} onClick={addPlayer}>+</button>
						</>
					) : (
						<>
							<strong>{players.length}</strong>
							<span className="player-setup-label">{players.length === 1 ? 'PLAYER' : 'PLAYERS'}</span>
						</>
					)}
					<span className="win-condition">FIRST TO {POINTS_TO_WIN} WINS</span>
				</div>
			</header>

			<section className={`scoreboard${players.length > 4 ? ' compact' : ''}`} aria-label="Player scores">
				{players.map(function(player) {
					return (
						<div className={`player-score player-${player.color}`} key={player.id}>
							<span>{player.name}</span>
							<strong>{player.score}<small> / {POINTS_TO_WIN}</small></strong>
							<div className="score-pips" aria-hidden="true">
								{Array.from({ length: POINTS_TO_WIN }, function(_, index) {
									return <span className={index < player.score ? 'pip filled' : 'pip'} key={index} />;
								})}
							</div>
						</div>
					);
				})}
			</section>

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
							<span className="advance-copy">
								<span className="advance-hint">TAP ANYWHERE TO</span>
								<span className="next-button">{phase === 'ready' ? 'REVEAL FIRST WORD' : 'NEXT WORD'} <span aria-hidden="true">↗</span></span>
							</span>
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

			<footer className="how-to-play">
				<span className="how-icon" aria-hidden="true">✦</span>
				<p><strong>Think fast.</strong> First to buzz sings a real lyric with the word. The room decides if it counts.</p>
				<span className="keyboard-hint">{players.length === 2 ? <>KEYS <kbd>A</kbd> + <kbd>L</kbd></> : <>KEYS <kbd>1</kbd>–<kbd>0</kbd></>}</span>
			</footer>
		</main>
	);
};

const container = document.getElementById('app');
if (!container) throw new Error('App mount is missing.');

createRoot(container).render(<App />);

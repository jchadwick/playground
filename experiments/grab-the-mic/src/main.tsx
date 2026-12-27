import { type ReactElement, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { installNativeMenu } from '../../../shared/native-menu';

import counts from './words.json';

const settings = document.createElement('div');
installNativeMenu(settings);
const MAX_PLAYERS = 10;
const frequencies: Record<string, number> = counts;
const historyKey = 'playground:mic:seen';
const sortedCounts = Object.values(counts).sort((a, b) => a - b);
const cutoff = sortedCounts[Math.floor(sortedCounts.length / 3)] ?? 0;

let memoryHistory: string[] = [];
let storageAvailable = true;

function loadHistory(): string[] {
	if (!storageAvailable) return memoryHistory;
	try {
		const saved: unknown = JSON.parse(localStorage.getItem(historyKey) ?? '[]');
		if (Array.isArray(saved)) return [...new Set<string>(saved.filter(w => typeof w === 'string' && Object.hasOwn(counts, w)))];
	} catch { /* Storage may be unavailable. */ }
	return memoryHistory;
}

function saveHistory(words: string[]): void {
	memoryHistory = words;
	if (!storageAvailable) return;
	try { localStorage.setItem(historyKey, JSON.stringify(words)); } catch { storageAvailable = false; }
}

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

const words = Object.keys(counts);

function drawWord(): string {
	// Read inside the lock so another tab's latest draw is excluded too.
	const history = loadHistory();
	const rollover = history.length === words.length;
	const excluded = new Set(rollover ? history.slice(-1) : history);
	const available = words.filter(word => !excluded.has(word));
	const next = available[Math.floor(Math.random() * available.length)];
	if (!next) throw new Error('No prompts available');
	saveHistory(rollover ? [next] : [...history, next]);
	return next;
}

const playerKey = function(index: number, total: number): string {
	if (total === 2) return index === 0 ? 'A' : 'L';
	return index === 9 ? '0' : String(index + 1);
};

const App = function() {
	const [phase, setPhase] = useState<Phase>('ready');
	const [players, setPlayers] = useState<Player[]>([makePlayer(1), makePlayer(2)]);
	const drawing = useRef(false);
	const [word, setWord] = useState('');
	const points = word && (frequencies[word] ?? 0) <= cutoff ? 2 : 1;
	const [answerSeconds, setAnswerSeconds] = useState(10);
	const buzzLock = useRef(false);
	const [judgeReady, setJudgeReady] = useState(false);
	const [roundSeconds, setRoundSeconds] = useState(10);
	const [pointsToWin, setPointsToWin] = useState(10);
	const [secondsRemaining, setSecondsRemaining] = useState(roundSeconds);
	const [pausedMs, setPausedMs] = useState(roundSeconds * 1000);
	const [deadline, setDeadline] = useState<number | null>(null);
	const [roundNumber, setRoundNumber] = useState(0);
	const [claimedPlayerId, setClaimedPlayerId] = useState<number | null>(null);
	const [muted, setMuted] = useState<number[]>([]);
	const [winnerId, setWinnerId] = useState<number | null>(null);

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

	const startRound = useCallback(async function(): Promise<void> {
		if (drawing.current) return;
		enableAudio();
		timeoutPlayedRef.current = false;
		drawing.current = true;
		try {
			setWord(navigator.locks ? await navigator.locks.request(historyKey, drawWord) : drawWord());
		} catch (error) {
			if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error;
			setWord(drawWord());
		} finally {
			drawing.current = false;
		}
		buzzLock.current = false;
		setRoundNumber(function(current) { return current + 1; });
		setSecondsRemaining(roundSeconds);
		setPausedMs(roundSeconds * 1000);
		setDeadline(Date.now() + roundSeconds * 1000);
		setClaimedPlayerId(null);
		setMuted([]);
		setPhase('playing');
	}, [enableAudio, roundSeconds]);

	const buzz = useCallback(function(playerId: number): void {
		if (phase !== 'playing' || buzzLock.current || muted.includes(playerId)) return;
		if (deadline === null || Date.now() >= deadline) {
			playKlaxon();
			setSecondsRemaining(0);
			setDeadline(null);
			setPhase('round-over');
			return;
		}

		buzzLock.current = true;
		setJudgeReady(false);
		setPausedMs(Math.max(1, deadline - Date.now()));
		setSecondsRemaining(answerSeconds);
		setDeadline(Date.now() + answerSeconds * 1000);
		setClaimedPlayerId(playerId);
		setPhase('judging');
		navigator.vibrate?.(35);
	}, [answerSeconds, deadline, muted, phase, playKlaxon]);

	// Let simultaneous taps finish before newly revealed judging buttons accept a press.
	useEffect(() => {
		if (phase !== 'judging') return;
		const id = window.setTimeout(() => setJudgeReady(true), 250);
		return () => window.clearTimeout(id);
	}, [phase]);

	const approveAnswer = useCallback(function(): void {
		if (phase !== 'judging' || claimedPlayerId === null) return;
		const player = players.find(function(candidate) { return candidate.id === claimedPlayerId; });
		if (!player) return;

		const nextScore = player.score + points;
		setPlayers(function(current) {
			return current.map(function(candidate) {
				return candidate.id === claimedPlayerId ? { ...candidate, score: nextScore } : candidate;
			});
		});
		setDeadline(null);

		if (nextScore >= pointsToWin) {
			setWinnerId(claimedPlayerId);
			setPhase('won');
			return;
		}
		setPhase('round-over');
	}, [claimedPlayerId, phase, players, points, pointsToWin]);

	const rejectAnswer = useCallback(function(): void {
		if (phase !== 'judging' || claimedPlayerId === null) return;

		buzzLock.current = false;
		timeoutPlayedRef.current = false;
		setMuted([...muted, claimedPlayerId]);
		setClaimedPlayerId(null);

		if (muted.length + 1 === players.length) {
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
		setWord('');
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
	}, [roundSeconds]);

	useEffect(function(): (() => void) | undefined {
		if ((phase !== 'playing' && phase !== 'judging') || deadline === null) return undefined;

		const interval = window.setInterval(function(): void {
			const remainingMs = Math.max(0, deadline - Date.now());
			const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
			setSecondsRemaining(seconds);
			if (seconds === 0) {
				window.clearInterval(interval);
				playKlaxon();
				setDeadline(null);
				if (phase === 'judging') return;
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

	const answering = phase === 'judging';
	const durationMs = (answering ? answerSeconds : roundSeconds) * 1000;
	const timer = (
		<div className="thermometer">
			<div className="timer-track">
				<div
					key={phase}
					className="timer-fill"
					style={{
						animationDuration: `${durationMs}ms`,
						animationDelay: `${answering ? 0 : pausedMs - durationMs}ms`,
						transform: `scaleY(${secondsRemaining * 1000 / durationMs})`,
					}}
				/>
			</div>
			<span className="timer-readout">{secondsRemaining}</span>
		</div>
	);
	const isUrgent = (phase === 'playing' || answering) && secondsRemaining <= 3;
	const claimedPlayer = players.find(function(player) { return player.id === claimedPlayerId; });
	const winningPlayer = players.find(function(player) { return player.id === winnerId; });
	// Keep the first four players at the corners as others join.
	const top = players.filter(player => player.id <= 2 || (player.id > 4 && player.id % 2 === 1));
	const bottom = players.filter(player => !top.includes(player));

	const renderBuzzer = function(player: Player): ReactElement {
		const isMuted = muted.includes(player.id);
		const isClaimed = claimedPlayerId === player.id;
		const label = isMuted ? 'OUT' : isClaimed ? (answering ? 'Your mic' : '+' + points) : 'Grab';
		const isDisabled = phase !== 'playing' || isMuted;
		const shortcut = playerKey(player.id - 1, players.length);
		return (
			<button
				className={`buzzer player-${player.color}${isClaimed ? ' claimed' : ''}`}
				key={player.id}
				type="button"
				disabled={isDisabled}
				aria-label={`${player.name}, ${player.score} points, grab the mic${isMuted ? ', muted this round' : ''}`}
				onPointerDown={event => {
					if (event.button !== 0 || isDisabled) return;
					// Accept every finger, including secondary touches on a shared screen.
					event.preventDefault();
					buzz(player.id);
				}}
				onClick={event => {
					if (event.detail === 0 || !window.PointerEvent) buzz(player.id);
				}}
			>
				<span className="buzzer-topline"><span>{players.length > 2 ? `P${player.id}` : player.name}</span><kbd>{shortcut}</kbd></span>
				<strong>{label}</strong>
				<span className="pad-score">{player.score}</span>
			</button>
		);
	};

	const result = claimedPlayer ? `${claimedPlayer.name} +${points}` : secondsRemaining === 0 ? 'TIME’S UP' : 'NO POINTS';
	const canAdvance = phase === 'ready' || phase === 'round-over';
	const nextActionLabel = phase === 'ready' ? 'Reveal word' : 'Next word';

	return (
		<main className={`game-shell player-count-${players.length} phase-${phase}`}>
			<header className="masthead">
				<svg className="mic-mark" viewBox="0 0 64 64" aria-hidden="true">
					<defs>
						<linearGradient id="stage" x1="0" y1="0" x2="1" y2="1">
							<stop stopColor="#397eff" />
							<stop offset="1" stopColor="#4921bb" />
						</linearGradient>
					</defs>
					<rect width="64" height="64" rx="16" fill="url(#stage)" />
					<g transform="rotate(42 32 32)">
						<path fill="white" d="M25 34Q32 37 39 34L36 54Q32 58 28 54Z" />
						<circle cx="32" cy="19" r="13" fill="white" />
						<path d="M19 20H45" stroke="#3845d6" strokeWidth="3" />
						<path d="M25 15H25.1M32 15H32.1M39 15H39.1M28.5 11H28.6M35.5 11H35.6" stroke="#3845d6" strokeWidth="3" strokeLinecap="round" />
					</g>
					<path fill="#ffdf71" d="M17 9Q18 17 25 18Q18 19 17 27Q16 19 9 18Q16 17 17 9ZM48 38Q49 43 54 44Q49 45 48 50Q47 45 42 44Q47 43 48 38Z" />
				</svg>
				<h1 className="mobile-title">Grab the Mic</h1>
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
					<label>Buzz timer (sec)
						<select value={roundSeconds} onChange={event => {
							const seconds = Number(event.target.value);
							setRoundSeconds(seconds);
							setSecondsRemaining(seconds);
						}}>
							{[5, 10, 15, 20, 30].map(value => <option key={value}>{value}</option>)}
						</select>
					</label>
					<label>Answer timer (sec)
						<select value={answerSeconds} onChange={event => setAnswerSeconds(Number(event.target.value))}>
							{[5, 10, 15, 20, 30].map(value => <option key={value}>{value}</option>)}
						</select>
					</label>
					<label>Points to win
						<select value={pointsToWin} onChange={event => setPointsToWin(Number(event.target.value))}>
							{[5, 10, 15, 20, 25].map(value => <option key={value}>{value}</option>)}
						</select>
					</label>
				</fieldset>, settings
			)}

			<section className={`play-area${players.length > 2 ? ' multi-player' : ' two-player'}`}>
				{players.length > 2 && (
					<section className="pad-row" aria-label="Top buzzers">{top.map(renderBuzzer)}</section>
				)}
				<section className={`mobile-panel round-card${isUrgent ? ' urgent' : ''}`} aria-label="Current round">
					<div className="round-topline">
						{answering && claimedPlayer
							? <span className={`singer player-${claimedPlayer.color}`}>{claimedPlayer.name}</span>
							: <span className="round-label">{phase === 'ready' ? 'FIRST TO ' + pointsToWin : 'ROUND ' + roundNumber}</span>}
						{word && <span className="value">{points} PT{points === 2 ? 'S' : ''}</span>}
					</div>
					{phase !== 'round-over' && phase !== 'won' && (
						<>
							<div className="timer-side" role="timer" aria-label={`${answering ? 'Answer' : 'Buzz'} timer, ${secondsRemaining} seconds remaining`}>
								{timer}
							</div>
							{players.length > 2 && <div className="timer-side opposite-timer" aria-hidden="true">{timer}</div>}
						</>
					)}

					<div className="prompt-area" aria-live="polite">
						{players.length > 2 && (phase === 'playing' || answering) && (
							<div className="prompt-word opposite-word" data-length={word.length} aria-hidden="true">{word}</div>
						)}
						<div className={`prompt-word${word === '' ? ' prompt-empty' : ''}`} data-length={word.length}>
							{phase === 'round-over' ? result : word || 'Ready?'}
						</div>
						{phase === 'round-over' && (
							<div className="standings" aria-label="Scores">
								{[...players].sort((a, b) => b.score - a.score).map(p => (
									<span key={p.id} className={`player-${p.color}`}>P{p.id} <b>{p.score}</b></span>
								))}
							</div>
						)}
					</div>

					{phase === 'judging' && claimedPlayer && (
						<div className={`judge-panel player-${claimedPlayer.color}`} role="group" aria-label="Judge the answer">
							<div className="judge-actions">
								<button disabled={!judgeReady} className="mobile-action judge-yes" type="button" onClick={approveAnswer}>Got it +{points}</button>
								<button disabled={!judgeReady} className="mobile-action judge-no" type="button" onClick={rejectAnswer}>Miss</button>
							</div>
						</div>
					)}

					{phase === 'won' && winningPlayer && (
						<div className={`winner-panel player-${winningPlayer.color}`} role="status">
							<h2>{winningPlayer.name} WINS!</h2>
							<button className="mobile-action next-button" type="button" onClick={rematch}>Rematch</button>
						</div>
					)}

					{canAdvance && (
						<button className="round-advance" type="button" aria-label={nextActionLabel} onClick={startRound}>
							<span className="mobile-action next-button">{nextActionLabel}</span>
						</button>
					)}
				</section>

				{players.length === 2 ? (
					<section className="buzzers two-player" aria-label="Player buzzers">
						{players.map(renderBuzzer)}
					</section>
				) : (
					<section className="pad-row" aria-label="Bottom buzzers">{bottom.map(renderBuzzer)}</section>
				)}
			</section>
		</main>
	);
};

const container = document.getElementById('app');
if (!container) throw new Error('App mount is missing.');

createRoot(container).render(<App />);

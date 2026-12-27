import { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

const ROUND_SECONDS = 10;
const POINTS_TO_WIN = 5;
const WORDS = [
	'LOVE', 'DANCE', 'NIGHT', 'HEART', 'FIRE', 'HOME', 'BLUE', 'RUN', 'DREAM', 'LIGHT',
	'RAIN', 'DAY', 'SWEET', 'FEEL', 'HIGH', 'CRAZY', 'WORLD', 'FREE', 'WILD', 'TIME',
	'BABY', 'STAR', 'MONEY', 'WATER', 'MAGIC', 'HAPPY', 'GOLD', 'KISS', 'ROAD', 'SUN',
];

type TeamId = 'a' | 'b';
type Phase = 'ready' | 'playing' | 'judging' | 'round-over' | 'won';

interface Team {
	readonly id: TeamId;
	readonly name: string;
	readonly color: 'coral' | 'cyan';
	readonly key: string;
}

const TEAM_A: Team = { id: 'a', name: 'TEAM A', color: 'coral', key: 'A' };
const TEAM_B: Team = { id: 'b', name: 'TEAM B', color: 'cyan', key: 'L' };
const TEAMS: readonly Team[] = [TEAM_A, TEAM_B];

const teamById: Record<TeamId, Team> = {
	a: TEAM_A,
	b: TEAM_B,
};

const nextWord = function(previousWord: string): string {
	const options = WORDS.filter(function(word) { return word !== previousWord; });
	const index = Math.floor(Math.random() * options.length);
	return options[index] ?? 'LOVE';
};

const App = function() {
	const [phase, setPhase] = useState<Phase>('ready');
	const [word, setWord] = useState('');
	const [scores, setScores] = useState<Record<TeamId, number>>({ a: 0, b: 0 });
	const [secondsRemaining, setSecondsRemaining] = useState(ROUND_SECONDS);
	const [pausedMs, setPausedMs] = useState(ROUND_SECONDS * 1000);
	const [deadline, setDeadline] = useState<number | null>(null);
	const [roundNumber, setRoundNumber] = useState(0);
	const [claimedTeam, setClaimedTeam] = useState<TeamId | null>(null);
	const [mutedTeam, setMutedTeam] = useState<TeamId | null>(null);
	const [winner, setWinner] = useState<TeamId | null>(null);
	const [roundMessage, setRoundMessage] = useState('Flip a word card when both teams are ready.');

	const startRound = useCallback(function(): void {
		setWord(function(current) { return nextWord(current); });
		setRoundNumber(function(current) { return current + 1; });
		setSecondsRemaining(ROUND_SECONDS);
		setPausedMs(ROUND_SECONDS * 1000);
		setDeadline(Date.now() + ROUND_SECONDS * 1000);
		setClaimedTeam(null);
		setMutedTeam(null);
		setRoundMessage('Think of a song lyric that contains this word.');
		setPhase('playing');
	}, []);

	const buzz = useCallback(function(teamId: TeamId): void {
		if (phase !== 'playing' || mutedTeam === teamId) return;
		if (deadline === null || Date.now() >= deadline) {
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
		setClaimedTeam(teamId);
		setPhase('judging');
	}, [deadline, mutedTeam, phase]);

	const approveAnswer = useCallback(function(): void {
		if (phase !== 'judging' || claimedTeam === null) return;

		const nextScore = scores[claimedTeam] + 1;
		setScores(function(current) { return { ...current, [claimedTeam]: nextScore }; });
		setDeadline(null);
		setRoundMessage(`${teamById[claimedTeam].name} gets the point!`);
		if (nextScore >= POINTS_TO_WIN) {
			setWinner(claimedTeam);
			setPhase('won');
			return;
		}
		setPhase('round-over');
	}, [claimedTeam, phase, scores]);

	const rejectAnswer = useCallback(function(): void {
		if (phase !== 'judging' || claimedTeam === null) return;

		setMutedTeam(claimedTeam);
		setClaimedTeam(null);
		setRoundMessage(`${teamById[claimedTeam].name} is muted until the next word. The other team can still buzz.`);
		if (mutedTeam !== null) {
			setDeadline(null);
			setPhase('round-over');
			return;
		}
		setSecondsRemaining(Math.max(1, Math.ceil(pausedMs / 1000)));
		setDeadline(Date.now() + pausedMs);
		setPhase('playing');
	}, [claimedTeam, mutedTeam, pausedMs, phase]);

	const rematch = useCallback(function(): void {
		setPhase('ready');
		setWord('');
		setScores({ a: 0, b: 0 });
		setSecondsRemaining(ROUND_SECONDS);
		setPausedMs(ROUND_SECONDS * 1000);
		setDeadline(null);
		setRoundNumber(0);
		setClaimedTeam(null);
		setMutedTeam(null);
		setWinner(null);
		setRoundMessage('Flip a word card when both teams are ready.');
	}, []);

	useEffect(function(): (() => void) | undefined {
		if (phase !== 'playing' || deadline === null) return undefined;

		const interval = window.setInterval(function(): void {
			const remainingMs = Math.max(0, deadline - Date.now());
			const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
			setSecondsRemaining(seconds);
			if (seconds === 0) {
				window.clearInterval(interval);
				setDeadline(null);
				setRoundMessage("Time's up. No point this round.");
				setPhase('round-over');
			}
		}, 100);

		return function(): void { window.clearInterval(interval); };
	}, [deadline, phase]);

	useEffect(function(): (() => void) {
		const onKeyDown = function(event: KeyboardEvent): void {
			if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
			if (event.key.toLowerCase() === 'a') buzz('a');
			if (event.key.toLowerCase() === 'l') buzz('b');
		};

		window.addEventListener('keydown', onKeyDown);
		return function(): void { window.removeEventListener('keydown', onKeyDown); };
	}, [buzz]);

	const progress = (secondsRemaining / ROUND_SECONDS) * 100;
	const isUrgent = phase === 'playing' && secondsRemaining <= 3;
	const claimed = claimedTeam === null ? null : teamById[claimedTeam];
	const winningTeam = winner === null ? null : teamById[winner];

	return (
		<main className="game-shell">
			<header className="masthead">
				<div className="brand-lockup">
					<div className="brand-mic" aria-hidden="true"><span /></div>
					<div>
						<p className="eyebrow">THE QUICK-THINKING SINGING GAME</p>
						<h1>GRAB THE <span>MIC</span></h1>
					</div>
				</div>
				<p className="match-note">FIRST TO {POINTS_TO_WIN} WINS</p>
			</header>

			<section className="scoreboard" aria-label="Team scores">
					{TEAMS.map(function(team) {
					const score = scores[team.id];
					return (
						<div className={`team-score team-${team.color}`} key={team.id}>
							<div className="team-score-heading">
								<span>{team.name}</span>
								<strong>{score}<small> / {POINTS_TO_WIN}</small></strong>
							</div>
							<div className="score-pips" aria-label={`${score} of ${POINTS_TO_WIN} points`}>
								{Array.from({ length: POINTS_TO_WIN }, function(_, index) {
									return <span className={index < score ? 'pip filled' : 'pip'} key={index} />;
								})}
							</div>
						</div>
					);
				})}
			</section>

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
						{phase === 'judging' && claimed !== null
							? `${claimed.name} has the mic. Sing a lyric containing “${word}”.`
							: roundMessage}
					</p>
				</div>

				{phase === 'judging' && claimed !== null && (
					<div className={`judge-panel team-${claimed.color}`} role="group" aria-label="Judge the answer">
						<p><strong>Does the lyric count?</strong><span>The group decides. Keep lyrics off the screen.</span></p>
						<div className="judge-actions">
							<button className="judge-yes" type="button" onClick={approveAnswer}>COUNTS +1</button>
							<button className="judge-no" type="button" onClick={rejectAnswer}>MISS</button>
						</div>
					</div>
				)}

				{phase === 'won' && winningTeam !== null && (
					<div className={`winner-panel team-${winningTeam.color}`} role="status">
						<span className="winner-kicker">MIC CHAMPIONS</span>
						<h2>{winningTeam.name} WINS!</h2>
						<button className="next-button" type="button" onClick={rematch}>REMATCH</button>
					</div>
				)}

				{phase === 'ready' && (
					<button className="next-button start-button" type="button" onClick={startRound}>REVEAL FIRST WORD</button>
				)}

				{phase === 'round-over' && (
					<button className="next-button" type="button" onClick={startRound}>NEXT WORD <span aria-hidden="true">↗</span></button>
				)}
			</section>

			<section className="buzzers" aria-label="Team buzzers">
				{TEAMS.map(function(team) {
					const isMuted = mutedTeam === team.id;
					const isClaimed = claimedTeam === team.id;
					const isDisabled = phase !== 'playing' || isMuted;
					return (
						<button
							className={`buzzer team-${team.color}${isClaimed ? ' claimed' : ''}`}
							key={team.id}
							type="button"
							disabled={isDisabled}
							aria-label={`${team.name} grab the mic${isMuted ? ', muted this round' : ''}`}
							onClick={function(): void { buzz(team.id); }}
						>
							<span className="buzzer-topline"><span>{team.name}</span><kbd>{team.key}</kbd></span>
							<strong>{isMuted ? 'MUTED' : isClaimed ? 'YOUR MIC' : 'GRAB IT'}</strong>
							<span className="buzzer-subline">{isMuted ? 'next word' : 'press to buzz'}</span>
						</button>
					);
				})}
			</section>

			<footer className="how-to-play">
				<span className="how-icon" aria-hidden="true">✦</span>
				<p><strong>Think fast.</strong> First to buzz sings a real lyric with the word. The room decides if it counts.</p>
				<span className="keyboard-hint">KEYS <kbd>A</kbd> + <kbd>L</kbd></span>
			</footer>
		</main>
	);
};

const container = document.getElementById('app');
if (!container) throw new Error('App mount is missing.');

createRoot(container).render(<App />);

export interface Progress {
	readonly level: number;
	readonly streak: number;
}

export const advance = function(level: number, streak: number, clean: boolean, levelCount: number): Progress {
	if (level === levelCount) return { level: 1, streak: 0 };

	const nextStreak = clean ? streak + 1 : 0;
	const step = clean ? Math.min(5, nextStreak + 2) : 1;
	return { level: Math.min(levelCount, level + step), streak: nextStreak };
};

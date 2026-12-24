export interface GameStatistics {
  gamesPlayed: number;
  totalScore: number;
  highestScore: number;
  gamesByMode: {
    countries: number;
    cities: number;
    population: number;
    rank: number;
    flags: number;
  };
  averageScoreByMode: {
    countries: number;
    cities: number;
    population: number;
    rank: number;
    flags: number;
  };
  totalScoreByMode: {
    countries: number;
    cities: number;
    population: number;
    rank: number;
    flags: number;
  };
  perfectScores: number;
  bestStreak?: number;
  lastPlayed?: string;
}

const STORAGE_KEY = 'geostess-statistics';

const defaultStats: GameStatistics = {
  gamesPlayed: 0,
  totalScore: 0,
  highestScore: 0,
  gamesByMode: {
    countries: 0,
    cities: 0,
    population: 0,
    rank: 0,
    flags: 0,
  },
  averageScoreByMode: {
    countries: 0,
    cities: 0,
    population: 0,
    rank: 0,
    flags: 0,
  },
  totalScoreByMode: {
    countries: 0,
    cities: 0,
    population: 0,
    rank: 0,
    flags: 0,
  },
  perfectScores: 0,
  bestStreak: 0,
};

const createDefaultStats = (): GameStatistics => ({
  ...defaultStats,
  gamesByMode: { ...defaultStats.gamesByMode },
  averageScoreByMode: { ...defaultStats.averageScoreByMode },
  totalScoreByMode: { ...defaultStats.totalScoreByMode },
});

export const getStatistics = (): GameStatistics => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<GameStatistics>;
      return {
        ...createDefaultStats(),
        ...parsed,
        gamesByMode: { ...defaultStats.gamesByMode, ...parsed.gamesByMode },
        averageScoreByMode: { ...defaultStats.averageScoreByMode, ...parsed.averageScoreByMode },
        totalScoreByMode: { ...defaultStats.totalScoreByMode, ...parsed.totalScoreByMode },
      };
    }
  } catch (e) {
    console.error('Error reading statistics:', e);
  }
  return createDefaultStats();
};

export const saveStatistics = (stats: GameStatistics): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (e) {
    console.error('Error saving statistics:', e);
  }
};

export const updateStatistics = (
  gameMode: 'countries' | 'cities' | 'population' | 'rank' | 'flags',
  finalScore: number,
  maxPossibleScore: number
): void => {
  const stats = getStatistics();
  
  stats.gamesPlayed += 1;
  stats.totalScore += finalScore;
  stats.highestScore = Math.max(stats.highestScore, finalScore);
  stats.gamesByMode[gameMode] += 1;
  stats.totalScoreByMode[gameMode] += finalScore;
  stats.averageScoreByMode[gameMode] = 
    stats.totalScoreByMode[gameMode] / stats.gamesByMode[gameMode];
  
  if (finalScore === maxPossibleScore) {
    stats.perfectScores += 1;
  }
  
  stats.lastPlayed = new Date().toISOString();
  
  saveStatistics(stats);
};

export const recordBestStreak = (streak: number): number => {
  const stats = getStatistics();
  const best = Math.max(stats.bestStreak ?? 0, streak);
  if (best !== (stats.bestStreak ?? 0)) {
    stats.bestStreak = best;
    stats.lastPlayed = new Date().toISOString();
    saveStatistics(stats);
  }
  return best;
};

export const resetStatistics = (): void => {
  saveStatistics(createDefaultStats());
};

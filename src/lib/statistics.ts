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
};

export const getStatistics = (): GameStatistics => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return { ...defaultStats, ...JSON.parse(stored) };
    }
  } catch (e) {
    console.error('Error reading statistics:', e);
  }
  return defaultStats;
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

export const resetStatistics = (): void => {
  saveStatistics(defaultStats);
};

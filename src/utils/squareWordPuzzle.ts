// Square Word Puzzle Generator - Users find words themselves
export interface SquarePuzzle {
  grid: string[][];
  hiddenWords: string[]; // Words hidden in grid (not shown to user)
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  timeLimit: number; // Time limit in seconds
  requiredWords: number; // How many words user needs to find
}

// Nigerian-themed word lists
const wordLists = {
  nigerian: [
    'LAGOS', 'ABUJA', 'NAIRA', 'JOLLOF', 'SUYA', 'YORUBA', 
    'IGBO', 'HAUSA', 'KANO', 'ENUGU', 'BURNA', 'WIZKID',
    'OWERRI', 'IBADAN', 'BENIN', 'CALABAR', 'WARRI', 'AKARA',
    'MOIN', 'EBA', 'FUFU', 'GARRI', 'PUFF', 'CHIN', 'BOLE'
  ],
  general: [
    'BOOK', 'TREE', 'STAR', 'MOON', 'RAIN', 'WIND',
    'FIRE', 'WATER', 'EARTH', 'LIGHT', 'DARK', 'LOVE',
    'HOPE', 'DREAM', 'PEACE', 'HAPPY', 'SMILE', 'HEART'
  ]
};

/**
 * Generate a moderate-sized square word puzzle (6x6)
 * Users must find words themselves - they're not told which words to find
 */
export const generateSquarePuzzle = (
  requiredWords: number = 4,
  timeLimit: number = 180, // 3 minutes default
  category: string = 'nigerian'
): SquarePuzzle => {
  const gridSize = 6; // Moderate size
  const grid: string[][] = Array(gridSize).fill(null).map(() => Array(gridSize).fill(''));
  const words = getRandomWords(category, requiredWords + 2); // Get extra words
  const placedWords: string[] = [];

  // Place words in the grid
  words.forEach(word => {
    if (word.length <= gridSize && placeWordInGrid(grid, word, gridSize)) {
      placedWords.push(word);
    }
  });

  // Fill empty cells with random letters
  fillEmptyCells(grid, gridSize);

  return {
    grid,
    hiddenWords: placedWords.slice(0, requiredWords), // Only track required number
    category,
    difficulty: requiredWords <= 3 ? 'easy' : requiredWords <= 5 ? 'medium' : 'hard',
    timeLimit,
    requiredWords
  };
};

/**
 * Get random words from a category
 */
const getRandomWords = (category: string, count: number): string[] => {
  const categoryWords = wordLists[category as keyof typeof wordLists] || wordLists.nigerian;
  const shuffled = [...categoryWords].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
};

/**
 * Place a word in the grid (horizontal, vertical, or diagonal)
 */
const placeWordInGrid = (grid: string[][], word: string, size: number): boolean => {
  const directions = [
    { dx: 0, dy: 1 },  // Horizontal
    { dx: 1, dy: 0 },  // Vertical
    { dx: 1, dy: 1 },  // Diagonal down-right
    { dx: 1, dy: -1 }  // Diagonal down-left
  ];

  // Try random positions and directions
  for (let attempt = 0; attempt < 100; attempt++) {
    const direction = directions[Math.floor(Math.random() * directions.length)];
    const startX = Math.floor(Math.random() * size);
    const startY = Math.floor(Math.random() * size);

    if (canPlaceWord(grid, word, startX, startY, direction.dx, direction.dy, size)) {
      placeWord(grid, word, startX, startY, direction.dx, direction.dy);
      return true;
    }
  }

  return false;
};

/**
 * Check if a word can be placed at a position
 */
const canPlaceWord = (
  grid: string[][],
  word: string,
  x: number,
  y: number,
  dx: number,
  dy: number,
  size: number
): boolean => {
  for (let i = 0; i < word.length; i++) {
    const newX = x + i * dx;
    const newY = y + i * dy;

    if (newX < 0 || newX >= size || newY < 0 || newY >= size) {
      return false;
    }

    if (grid[newX][newY] !== '' && grid[newX][newY] !== word[i]) {
      return false;
    }
  }

  return true;
};

/**
 * Place a word in the grid
 */
const placeWord = (
  grid: string[][],
  word: string,
  x: number,
  y: number,
  dx: number,
  dy: number
): void => {
  for (let i = 0; i < word.length; i++) {
    grid[x + i * dx][y + i * dy] = word[i];
  }
};

/**
 * Fill empty cells with random letters
 */
const fillEmptyCells = (grid: string[][], size: number): void => {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      if (grid[i][j] === '') {
        grid[i][j] = letters[Math.floor(Math.random() * letters.length)];
      }
    }
  }
};

/**
 * Check if a user-submitted word is valid and exists in the grid
 */
export const validateWordInGrid = (
  grid: string[][],
  word: string,
  hiddenWords: string[]
): { valid: boolean; isHiddenWord: boolean } => {
  const upperWord = word.toUpperCase().trim();
  
  // Check if it's too short
  if (upperWord.length < 3) {
    return { valid: false, isHiddenWord: false };
  }

  // Check if it's one of the hidden words
  const isHiddenWord = hiddenWords.includes(upperWord);

  // Check if word exists in grid (any direction)
  const exists = checkWordExistsInGrid(grid, upperWord);

  return { valid: exists, isHiddenWord };
};

/**
 * Check if a word exists anywhere in the grid
 */
const checkWordExistsInGrid = (grid: string[][], word: string): boolean => {
  const size = grid.length;
  const directions = [
    { dx: 0, dy: 1 },   // Horizontal right
    { dx: 0, dy: -1 },  // Horizontal left
    { dx: 1, dy: 0 },   // Vertical down
    { dx: -1, dy: 0 },  // Vertical up
    { dx: 1, dy: 1 },   // Diagonal down-right
    { dx: -1, dy: -1 }, // Diagonal up-left
    { dx: 1, dy: -1 },  // Diagonal down-left
    { dx: -1, dy: 1 }   // Diagonal up-right
  ];

  // Try starting from each cell
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      // Try each direction
      for (const dir of directions) {
        if (checkWordAtPosition(grid, word, x, y, dir.dx, dir.dy, size)) {
          return true;
        }
      }
    }
  }

  return false;
};

/**
 * Check if word exists starting from a specific position in a direction
 */
const checkWordAtPosition = (
  grid: string[][],
  word: string,
  startX: number,
  startY: number,
  dx: number,
  dy: number,
  size: number
): boolean => {
  for (let i = 0; i < word.length; i++) {
    const x = startX + i * dx;
    const y = startY + i * dy;

    if (x < 0 || x >= size || y < 0 || y >= size) {
      return false;
    }

    if (grid[x][y] !== word[i]) {
      return false;
    }
  }

  return true;
};

export default {
  generateSquarePuzzle,
  validateWordInGrid
};

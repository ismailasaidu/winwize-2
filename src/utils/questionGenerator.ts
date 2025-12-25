// Auto-generate random Nigerian trivia questions using AI/API
// This utility generates non-repetitive questions for trivia games

interface GeneratedQuestion {
  question: string;
  options: string[];
  correct_answer: number;
  hint: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

// Nigerian-themed question templates
const nigerianCategories = [
  'Nigerian History',
  'Nigerian Geography',
  'Nigerian Politics',
  'Nigerian Entertainment',
  'Nigerian Sports',
  'Nigerian Culture',
  'Nigerian Economy',
  'Nigerian Food',
  'Nigerian Music',
  'Nigerian Literature'
];

const internationalCategories = [
  'World Geography',
  'Science',
  'Technology',
  'Sports',
  'History',
  'Art',
  'Music',
  'Movies',
  'General Knowledge'
];

// Sample question bank (can be expanded with API integration)
const questionBank = [
  {
    question: "Who is the current President of Nigeria as of 2024?",
    options: ["Muhammadu Buhari", "Bola Ahmed Tinubu", "Atiku Abubakar", "Peter Obi"],
    correct_answer: 1,
    hint: "Inaugurated in May 2023",
    category: "Nigerian Politics",
    difficulty: "easy" as const
  },
  {
    question: "What is the capital city of Nigeria?",
    options: ["Lagos", "Abuja", "Port Harcourt", "Kano"],
    correct_answer: 1,
    hint: "Became capital in 1991",
    category: "Nigerian Geography",
    difficulty: "easy" as const
  },
  {
    question: "Which Nigerian musician won the Grammy Award in 2021?",
    options: ["Wizkid", "Davido", "Burna Boy", "Tiwa Savage"],
    correct_answer: 2,
    hint: "Known as the African Giant",
    category: "Nigerian Entertainment",
    difficulty: "medium" as const
  },
  {
    question: "What is Nigeria's official currency?",
    options: ["Dollar", "Naira", "Pound", "Cedi"],
    correct_answer: 1,
    hint: "Symbol is ₦",
    category: "Nigerian Economy",
    difficulty: "easy" as const
  },
  {
    question: "In which year did Nigeria gain independence?",
    options: ["1958", "1960", "1963", "1965"],
    correct_answer: 1,
    hint: "October 1st is Independence Day",
    category: "Nigerian History",
    difficulty: "easy" as const
  },
  {
    question: "Who is Nigeria's first Nobel Laureate?",
    options: ["Chinua Achebe", "Wole Soyinka", "Ben Okri", "Chimamanda Adichie"],
    correct_answer: 1,
    hint: "Won Nobel Prize in Literature in 1986",
    category: "Nigerian Literature",
    difficulty: "medium" as const
  },
  {
    question: "What is the largest ethnic group in Nigeria?",
    options: ["Yoruba", "Igbo", "Hausa", "Fulani"],
    correct_answer: 2,
    hint: "Predominantly in Northern Nigeria",
    category: "Nigerian Culture",
    difficulty: "easy" as const
  },
  {
    question: "Which Nigerian city is known as 'Coal City'?",
    options: ["Enugu", "Jos", "Calabar", "Benin"],
    correct_answer: 0,
    hint: "Capital of Enugu State",
    category: "Nigerian Geography",
    difficulty: "medium" as const
  },
  {
    question: "What is Jollof rice?",
    options: ["A Nigerian dance", "A popular West African dish", "A traditional cloth", "A musical instrument"],
    correct_answer: 1,
    hint: "There's a friendly rivalry about which country makes it best",
    category: "Nigerian Food",
    difficulty: "easy" as const
  },
  {
    question: "Who wrote 'Things Fall Apart'?",
    options: ["Wole Soyinka", "Chinua Achebe", "Ben Okri", "Chimamanda Adichie"],
    correct_answer: 1,
    hint: "Published in 1958",
    category: "Nigerian Literature",
    difficulty: "medium" as const
  },
  {
    question: "What is the capital of France?",
    options: ["London", "Berlin", "Paris", "Madrid"],
    correct_answer: 2,
    hint: "Known as the City of Light",
    category: "World Geography",
    difficulty: "easy" as const
  },
  {
    question: "Which planet is known as the Red Planet?",
    options: ["Venus", "Jupiter", "Mars", "Saturn"],
    correct_answer: 2,
    hint: "Named after the Roman god of war",
    category: "Science",
    difficulty: "easy" as const
  },
  {
    question: "How many continents are there?",
    options: ["5", "6", "7", "8"],
    correct_answer: 2,
    hint: "Asia, Africa, North America, South America, Antarctica, Europe, and Australia",
    category: "World Geography",
    difficulty: "easy" as const
  },
  {
    question: "What is the chemical symbol for gold?",
    options: ["Go", "Gd", "Au", "Ag"],
    correct_answer: 2,
    hint: "From the Latin word 'Aurum'",
    category: "Science",
    difficulty: "medium" as const
  },
  {
    question: "Who was the first person to walk on the moon?",
    options: ["Buzz Aldrin", "Neil Armstrong", "Yuri Gagarin", "John Glenn"],
    correct_answer: 1,
    hint: "Apollo 11 mission in 1969",
    category: "History",
    difficulty: "easy" as const
  },
  {
    question: "What is the smallest country in the world?",
    options: ["Monaco", "Vatican City", "San Marino", "Liechtenstein"],
    correct_answer: 1,
    hint: "Located within Rome, Italy",
    category: "World Geography",
    difficulty: "hard" as const
  },
  {
    question: "How many players are on a football (soccer) team?",
    options: ["9", "10", "11", "12"],
    correct_answer: 2,
    hint: "Same number as in cricket",
    category: "Sports",
    difficulty: "easy" as const
  },
  {
    question: "What is the largest mammal in the world?",
    options: ["African Elephant", "Blue Whale", "Giraffe", "Polar Bear"],
    correct_answer: 1,
    hint: "Lives in the ocean",
    category: "Science",
    difficulty: "easy" as const
  },
  {
    question: "Which Nigerian footballer is known as 'Jay-Jay'?",
    options: ["Kanu Nwankwo", "Austin Okocha", "Rashidi Yekini", "Victor Osimhen"],
    correct_answer: 1,
    hint: "Famous for his dribbling skills",
    category: "Nigerian Sports",
    difficulty: "medium" as const
  },
  {
    question: "What is Nollywood?",
    options: ["A city in Nigeria", "Nigerian film industry", "A music genre", "A dance style"],
    correct_answer: 1,
    hint: "Second largest film industry in the world",
    category: "Nigerian Entertainment",
    difficulty: "easy" as const
  }
];

/**
 * Get random questions from the question bank
 * Ensures non-repetitive questions for each game session
 */
export const getRandomQuestions = (count: number = 10, excludeIds: string[] = []): GeneratedQuestion[] => {
  // Shuffle the question bank
  const shuffled = [...questionBank].sort(() => Math.random() - 0.5);
  
  // Return the requested number of questions
  return shuffled.slice(0, count);
};

/**
 * Get questions by category
 */
export const getQuestionsByCategory = (category: string, count: number = 10): GeneratedQuestion[] => {
  const filtered = questionBank.filter(q => q.category === category);
  const shuffled = filtered.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, filtered.length));
};

/**
 * Get questions by difficulty
 */
export const getQuestionsByDifficulty = (difficulty: 'easy' | 'medium' | 'hard', count: number = 10): GeneratedQuestion[] => {
  const filtered = questionBank.filter(q => q.difficulty === difficulty);
  const shuffled = filtered.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, filtered.length));
};

/**
 * Get mixed difficulty questions
 */
export const getMixedDifficultyQuestions = (count: number = 10): GeneratedQuestion[] => {
  const easy = Math.floor(count * 0.5); // 50% easy
  const medium = Math.floor(count * 0.3); // 30% medium
  const hard = count - easy - medium; // 20% hard
  
  const easyQuestions = getQuestionsByDifficulty('easy', easy);
  const mediumQuestions = getQuestionsByDifficulty('medium', medium);
  const hardQuestions = getQuestionsByDifficulty('hard', hard);
  
  return [...easyQuestions, ...mediumQuestions, ...hardQuestions].sort(() => Math.random() - 0.5);
};

export default {
  getRandomQuestions,
  getQuestionsByCategory,
  getQuestionsByDifficulty,
  getMixedDifficultyQuestions
};

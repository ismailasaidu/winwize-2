/**
 * AI-Powered Question Generator for WinWize
 * Generates unlimited Nigerian-relevant trivia and word puzzles
 */

interface TriviaQuestion {
  type: 'trivia';
  question: string;
  options: string[];
  correct_index: number;
  difficulty: 'easy' | 'medium';
  fact_used: string;
}

interface WordPuzzle {
  type: 'word_puzzle';
  word: string;
  hint: string;
}

// ✅ ADD: Fetch trivia questions from Open Trivia Database API
export async function fetchTriviaFromAPI(count: number = 10): Promise<any[]> {
  try {
    console.log(`🌐 Fetching ${count} questions from Open Trivia Database API...`);
    
    const response = await fetch(
      `https://opentdb.com/api.php?amount=${count}&type=multiple&encode=url3986`
    );
    
    if (!response.ok) {
      console.error('❌ API request failed:', response.status);
      return [];
    }
    
    const data = await response.json();
    
    if (data.response_code !== 0 || !data.results || data.results.length === 0) {
      console.error('❌ API returned no results or error code:', data.response_code);
      return [];
    }
    
    console.log(`✅ Successfully fetched ${data.results.length} questions from API`);
    
    // Transform API questions to our format
    const questions = data.results.map((q: any, index: number) => {
      // Decode URL-encoded strings
      const decodeString = (str: string) => decodeURIComponent(str);
      
      const question = decodeString(q.question);
      const correctAnswer = decodeString(q.correct_answer);
      const incorrectAnswers = q.incorrect_answers.map((a: string) => decodeString(a));
      
      // Combine and shuffle options
      const allOptions = [correctAnswer, ...incorrectAnswers];
      const shuffledOptions = allOptions.sort(() => Math.random() - 0.5);
      
      // Find correct answer index after shuffling
      const correctIndex = shuffledOptions.indexOf(correctAnswer);
      
      return {
        id: `api-trivia-${Date.now()}-${index}`,
        question: question,
        options: shuffledOptions,
        correct_answer: correctIndex.toString(),
        hint: `Category: ${decodeString(q.category)}`,
        category: decodeString(q.category),
        difficulty: q.difficulty
      };
    });
    
    return questions;
  } catch (error) {
    console.error('❌ Error fetching from Open Trivia Database API:', error);
    return [];
  }
}

// ✅ NEW: Fetch random words from Random Word API for word puzzles
export async function fetchWordsFromAPI(count: number = 10): Promise<any[]> {
  try {
    console.log(`🌐 Fetching ${count} random words from Random Word API...`);
    
    const words: any[] = [];
    
    // Fetch words one by one (Random Word API returns one word per request)
    for (let i = 0; i < count; i++) {
      try {
        const response = await fetch('https://random-word-api.herokuapp.com/word?number=1');
        
        if (!response.ok) {
          console.error('❌ API request failed:', response.status);
          continue;
        }
        
        const data = await response.json();
        
        if (data && data.length > 0) {
          const word = data[0].toUpperCase();
          
          // Only accept words with 4-10 letters
          if (word.length >= 4 && word.length <= 10) {
            words.push({
              word: word,
              hint: `A ${word.length}-letter word`,
              difficulty: word.length <= 5 ? 'easy' : 'medium',
              category: 'Random Word'
            });
          }
        }
      } catch (error) {
        console.error('❌ Error fetching word:', error);
      }
    }
    
    console.log(`✅ Successfully fetched ${words.length} words from Random Word API`);
    return words;
    
  } catch (error) {
    console.error('❌ Error fetching from Random Word API:', error);
    return [];
  }
}

// ✅ EXPANDED NIGERIAN FACTS DATABASE (300+ facts with current affairs)
const NIGERIAN_FACTS = [
  // ... existing code ...
];

// The following object literal previously had duplicate key "PEACE". The duplicate entry has been removed.
const EMOTIONAL_DEFINITIONS = {
  'FEAR': 'Feeling of danger',
  'ANGER': 'Strong displeasure',
  'PEACE': 'Freedom from disturbance',
  'WAR': 'Armed conflict',
  'LIFE': 'State of being alive'
};

// ✅ WORD PUZZLE GENERATOR - Generate word puzzles from local database
export async function generateWordPuzzlesOnly(count: number = 10): Promise<any[]> {
  const wordCategories = [
    { word: 'LAGOS', hint: 'Commercial capital of Nigeria' },
    { word: 'ABUJA', hint: 'Capital city of Nigeria' },
    { word: 'NAIRA', hint: 'Nigerian currency' },
    { word: 'JOLLOF', hint: 'Popular West African rice dish' },
    { word: 'NOLLYWOOD', hint: 'Nigerian film industry' },
    { word: 'AFROBEAT', hint: 'Music genre pioneered by Fela Kuti' },
    { word: 'NIGER', hint: 'Major river in West Africa' },
    { word: 'SAHARA', hint: 'Largest hot desert in the world' },
    { word: 'FOOTBALL', hint: 'Most popular sport in Nigeria' },
    { word: 'INDEPENDENCE', hint: 'Nigeria gained this in 1960' },
    { word: 'DEMOCRACY', hint: 'System of government in Nigeria' },
    { word: 'EDUCATION', hint: 'Key to national development' },
    { word: 'TECHNOLOGY', hint: 'Driving force of modern innovation' },
    { word: 'AGRICULTURE', hint: 'Farming and cultivation' },
    { word: 'PETROLEUM', hint: 'Major Nigerian export' },
    { word: 'CULTURE', hint: 'Traditions and customs of a people' },
    { word: 'UNITY', hint: 'Being together as one' },
    { word: 'PEACE', hint: 'Freedom from disturbance' },
    { word: 'PROGRESS', hint: 'Forward movement' },
    { word: 'DEVELOPMENT', hint: 'Growth and advancement' }
  ];
  
  // Shuffle and select random words
  const shuffled = wordCategories.sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, Math.min(count, wordCategories.length));
  
  return selected.map((item, index) => ({
    word: item.word,
    hint: item.hint,
    difficulty: item.word.length <= 6 ? 'easy' : 'medium',
    category: 'Nigerian Theme'
  }));
}

/* ... rest of file unchanged ... */

// Comprehensive Word Puzzles Database with Nigerian and International Words
export interface WordPuzzle {
  word: string;
  scrambled: string;
  hint: string;
  category: string;
}

// Nigerian-themed words (Expanded)
const nigerianWords = [
  { word: 'LAGOS', hint: 'Nigeria\'s commercial capital', category: 'Nigerian Cities' },
  { word: 'ABUJA', hint: 'Capital city of Nigeria', category: 'Nigerian Cities' },
  { word: 'NAIRA', hint: 'Nigerian currency', category: 'Nigerian Economy' },
  { word: 'JOLLOF', hint: 'Popular West African rice dish', category: 'Nigerian Food' },
  { word: 'NOLLYWOOD', hint: 'Nigerian film industry', category: 'Nigerian Entertainment' },
  { word: 'AFROBEAT', hint: 'Music genre pioneered by Fela Kuti', category: 'Nigerian Music' },
  { word: 'YORUBA', hint: 'One of Nigeria\'s major ethnic groups', category: 'Nigerian Culture' },
  { word: 'IGBO', hint: 'Major ethnic group in Eastern Nigeria', category: 'Nigerian Culture' },
  { word: 'HAUSA', hint: 'Major ethnic group in Northern Nigeria', category: 'Nigerian Culture' },
  { word: 'SUYA', hint: 'Popular Nigerian street food', category: 'Nigerian Food' },
  { word: 'ANKARA', hint: 'Colorful African print fabric', category: 'Nigerian Fashion' },
  { word: 'BURNA', hint: 'African Giant musician (first name)', category: 'Nigerian Music' },
  { word: 'WIZKID', hint: 'Starboy musician', category: 'Nigerian Music' },
  { word: 'ENUGU', hint: 'Coal City of Nigeria', category: 'Nigerian Cities' },
  { word: 'KANO', hint: 'Ancient city in Northern Nigeria', category: 'Nigerian Cities' },
  { word: 'IBADAN', hint: 'City in Oyo State', category: 'Nigerian Cities' },
  { word: 'KADUNA', hint: 'Northern Nigerian city', category: 'Nigerian Cities' },
  { word: 'WARRI', hint: 'City in Delta State', category: 'Nigerian Cities' },
  { word: 'BENIN', hint: 'City in Edo State', category: 'Nigerian Cities' },
  { word: 'SOKOTO', hint: 'Northwestern Nigerian city', category: 'Nigerian Cities' },
  { word: 'MAIDUGURI', hint: 'Capital of Borno State', category: 'Nigerian Cities' },
  { word: 'CALABAR', hint: 'City in Cross River State', category: 'Nigerian Cities' },
  { word: 'UMUAHIA', hint: 'Capital of Abia State', category: 'Nigerian Cities' },
  { word: 'OWERRI', hint: 'Capital of Imo State', category: 'Nigerian Cities' },
  { word: 'AWKA', hint: 'Capital of Anambra State', category: 'Nigerian Cities' },
  { word: 'ASABA', hint: 'Capital of Delta State', category: 'Nigerian Cities' },
  { word: 'MAKURDI', hint: 'Capital of Benue State', category: 'Nigerian Cities' },
  { word: 'YENAGOA', hint: 'Capital of Bayelsa State', category: 'Nigerian Cities' },
  { word: 'ABEOKUTA', hint: 'Capital of Ogun State', category: 'Nigerian Cities' },
  { word: 'ILORIN', hint: 'Capital of Kwara State', category: 'Nigerian Cities' },
  { word: 'AKURE', hint: 'Capital of Ondo State', category: 'Nigerian Cities' },
  { word: 'ADO', hint: 'Capital of Ekiti State', category: 'Nigerian Cities' },
  { word: 'OSOGBO', hint: 'Capital of Osun State', category: 'Nigerian Cities' },
  { word: 'KOBO', hint: 'Nigerian currency subdivision', category: 'Nigerian Economy' },
  { word: 'EGUSI', hint: 'Popular Nigerian soup', category: 'Nigerian Food' },
  { word: 'AMALA', hint: 'Nigerian food made from yam', category: 'Nigerian Food' },
  { word: 'FUFU', hint: 'Nigerian staple food', category: 'Nigerian Food' },
  { word: 'GARRI', hint: 'Nigerian food from cassava', category: 'Nigerian Food' },
  { word: 'PLANTAIN', hint: 'Popular Nigerian fruit', category: 'Nigerian Food' },
  { word: 'PEPPER', hint: 'Essential Nigerian spice', category: 'Nigerian Food' },
  { word: 'OKRA', hint: 'Green vegetable used in Nigerian soup', category: 'Nigerian Food' },
  { word: 'YAM', hint: 'Popular Nigerian tuber', category: 'Nigerian Food' },
  { word: 'CASSAVA', hint: 'Root vegetable used to make garri', category: 'Nigerian Food' },
  { word: 'RICE', hint: 'Main ingredient in jollof', category: 'Nigerian Food' },
  { word: 'BEANS', hint: 'Protein-rich Nigerian food', category: 'Nigerian Food' },
  { word: 'PALM', hint: 'Tree that produces oil used in cooking', category: 'Nigerian Food' },
  { word: 'MEAT', hint: 'Protein added to Nigerian dishes', category: 'Nigerian Food' },
  { word: 'FISH', hint: 'Common protein in Nigerian cuisine', category: 'Nigerian Food' },
  { word: 'DAVIDO', hint: 'Popular Nigerian musician (OBO)', category: 'Nigerian Music' },
  { word: 'TIWA', hint: 'Nigerian female music star', category: 'Nigerian Music' },
  { word: 'OLAMIDE', hint: 'Baddo - Nigerian rapper', category: 'Nigerian Music' },
  { word: 'FALZ', hint: 'Nigerian rapper and actor', category: 'Nigerian Music' },
  { word: 'SIMI', hint: 'Nigerian female singer', category: 'Nigerian Music' },
  { word: 'TENI', hint: 'Nigerian entertainer', category: 'Nigerian Music' },
  { word: 'ADEKUNLE', hint: 'Nigerian musician (AG Baby)', category: 'Nigerian Music' },
  { word: 'REMA', hint: 'Young Nigerian superstar', category: 'Nigerian Music' },
  { word: 'FIREBOY', hint: 'Nigerian musician (DML)', category: 'Nigerian Music' },
  { word: 'OXLADE', hint: 'Nigerian singer', category: 'Nigerian Music' },
  { word: 'GELE', hint: 'Nigerian head wrap', category: 'Nigerian Fashion' },
  { word: 'AGBADA', hint: 'Traditional Nigerian male outfit', category: 'Nigerian Fashion' },
  { word: 'BUBA', hint: 'Traditional Nigerian top', category: 'Nigerian Fashion' },
  { word: 'IRO', hint: 'Yoruba wrapper', category: 'Nigerian Fashion' },
  { word: 'KAFTAN', hint: 'Flowing Nigerian garment', category: 'Nigerian Fashion' },
  { word: 'LACE', hint: 'Popular fabric for Nigerian events', category: 'Nigerian Fashion' },
  { word: 'GEORGE', hint: 'Expensive Nigerian fabric', category: 'Nigerian Fashion' },
  { word: 'ADIRE', hint: 'Traditional Yoruba tie-dye fabric', category: 'Nigerian Fashion' }
];

// International words (Greatly Expanded)
const internationalWords = [
  // Technology
  { word: 'COMPUTER', hint: 'Electronic device for processing data', category: 'Technology' },
  { word: 'INTERNET', hint: 'Global computer network', category: 'Technology' },
  { word: 'TELEPHONE', hint: 'Device for voice communication', category: 'Technology' },
  { word: 'KEYBOARD', hint: 'Computer input device', category: 'Technology' },
  { word: 'MONITOR', hint: 'Computer display screen', category: 'Technology' },
  { word: 'LAPTOP', hint: 'Portable computer', category: 'Technology' },
  { word: 'TABLET', hint: 'Touchscreen computing device', category: 'Technology' },
  { word: 'SMARTPHONE', hint: 'Mobile phone with internet', category: 'Technology' },
  { word: 'CAMERA', hint: 'Device for taking pictures', category: 'Technology' },
  { word: 'PRINTER', hint: 'Device that prints documents', category: 'Technology' },
  { word: 'SCANNER', hint: 'Device that digitizes documents', category: 'Technology' },
  { word: 'ROUTER', hint: 'Network connection device', category: 'Technology' },
  { word: 'MODEM', hint: 'Internet connection device', category: 'Technology' },
  { word: 'SPEAKER', hint: 'Audio output device', category: 'Technology' },
  { word: 'MICROPHONE', hint: 'Audio input device', category: 'Technology' },
  { word: 'SOFTWARE', hint: 'Computer programs', category: 'Technology' },
  { word: 'HARDWARE', hint: 'Physical computer parts', category: 'Technology' },
  { word: 'DATABASE', hint: 'Organized data storage', category: 'Technology' },
  { word: 'WEBSITE', hint: 'Internet page collection', category: 'Technology' },
  { word: 'EMAIL', hint: 'Electronic mail', category: 'Technology' },
  
  // Animals
  { word: 'ELEPHANT', hint: 'Large animal with trunk', category: 'Animals' },
  { word: 'BUTTERFLY', hint: 'Insect with colorful wings', category: 'Animals' },
  { word: 'PENGUIN', hint: 'Flightless bird from Antarctica', category: 'Animals' },
  { word: 'DOLPHIN', hint: 'Intelligent marine mammal', category: 'Animals' },
  { word: 'GIRAFFE', hint: 'Tallest land animal', category: 'Animals' },
  { word: 'KANGAROO', hint: 'Australian hopping animal', category: 'Animals' },
  { word: 'CROCODILE', hint: 'Large reptile in water', category: 'Animals' },
  { word: 'TIGER', hint: 'Striped big cat', category: 'Animals' },
  { word: 'ZEBRA', hint: 'Black and white striped animal', category: 'Animals' },
  { word: 'MONKEY', hint: 'Primate that swings on trees', category: 'Animals' },
  { word: 'GORILLA', hint: 'Large powerful ape', category: 'Animals' },
  { word: 'CHEETAH', hint: 'Fastest land animal', category: 'Animals' },
  { word: 'HIPPOPOTAMUS', hint: 'Large water-loving mammal', category: 'Animals' },
  { word: 'RHINOCEROS', hint: 'Animal with horn on nose', category: 'Animals' },
  { word: 'CHIMPANZEE', hint: 'Human-like ape', category: 'Animals' },
  { word: 'OCTOPUS', hint: 'Sea creature with eight arms', category: 'Animals' },
  { word: 'JELLYFISH', hint: 'Transparent sea creature', category: 'Animals' },
  { word: 'SHARK', hint: 'Predatory fish with sharp teeth', category: 'Animals' },
  { word: 'WHALE', hint: 'Largest marine mammal', category: 'Animals' },
  { word: 'EAGLE', hint: 'Large bird of prey', category: 'Animals' },
  
  // Food
  { word: 'CHOCOLATE', hint: 'Sweet brown treat', category: 'Food' },
  { word: 'SANDWICH', hint: 'Food between two bread slices', category: 'Food' },
  { word: 'PINEAPPLE', hint: 'Tropical spiky fruit', category: 'Food' },
  { word: 'STRAWBERRY', hint: 'Red berry fruit', category: 'Food' },
  { word: 'WATERMELON', hint: 'Large green fruit with red inside', category: 'Food' },
  { word: 'BANANA', hint: 'Yellow curved fruit', category: 'Food' },
  { word: 'ORANGE', hint: 'Citrus fruit', category: 'Food' },
  { word: 'APPLE', hint: 'Red or green crunchy fruit', category: 'Food' },
  { word: 'MANGO', hint: 'Tropical sweet fruit', category: 'Food' },
  { word: 'GRAPE', hint: 'Small round fruit in bunches', category: 'Food' },
  { word: 'PIZZA', hint: 'Italian flatbread with toppings', category: 'Food' },
  { word: 'BURGER', hint: 'Meat patty in a bun', category: 'Food' },
  { word: 'PASTA', hint: 'Italian noodles', category: 'Food' },
  { word: 'SALAD', hint: 'Mixed vegetables dish', category: 'Food' },
  { word: 'SOUP', hint: 'Liquid meal', category: 'Food' },
  { word: 'BREAD', hint: 'Baked staple food', category: 'Food' },
  { word: 'CHEESE', hint: 'Dairy product', category: 'Food' },
  { word: 'MILK', hint: 'White liquid from cows', category: 'Food' },
  { word: 'BUTTER', hint: 'Spread made from cream', category: 'Food' },
  { word: 'HONEY', hint: 'Sweet substance made by bees', category: 'Food' },
  
  // Nature
  { word: 'RAINBOW', hint: 'Colorful arc in the sky', category: 'Nature' },
  { word: 'MOUNTAIN', hint: 'Tall natural elevation', category: 'Nature' },
  { word: 'VOLCANO', hint: 'Mountain that erupts lava', category: 'Nature' },
  { word: 'OCEAN', hint: 'Large body of salt water', category: 'Nature' },
  { word: 'RIVER', hint: 'Flowing water body', category: 'Nature' },
  { word: 'FOREST', hint: 'Area with many trees', category: 'Nature' },
  { word: 'DESERT', hint: 'Dry sandy region', category: 'Nature' },
  { word: 'BEACH', hint: 'Sandy shore by water', category: 'Nature' },
  { word: 'CLOUD', hint: 'White fluffy thing in sky', category: 'Nature' },
  { word: 'THUNDER', hint: 'Loud sound during storms', category: 'Nature' },
  { word: 'LIGHTNING', hint: 'Electric flash in sky', category: 'Nature' },
  { word: 'SUNSHINE', hint: 'Light from the sun', category: 'Nature' },
  { word: 'MOONLIGHT', hint: 'Light from the moon', category: 'Nature' },
  { word: 'STARLIGHT', hint: 'Light from stars', category: 'Nature' },
  { word: 'FLOWER', hint: 'Colorful plant bloom', category: 'Nature' },
  { word: 'GRASS', hint: 'Green ground cover', category: 'Nature' },
  { word: 'TREE', hint: 'Tall woody plant', category: 'Nature' },
  { word: 'LEAF', hint: 'Green part of plants', category: 'Nature' },
  { word: 'SEED', hint: 'Plant reproduction unit', category: 'Nature' },
  { word: 'BRANCH', hint: 'Part of a tree', category: 'Nature' },
  
  // Sports
  { word: 'FOOTBALL', hint: 'World\'s most popular sport', category: 'Sports' },
  { word: 'BASKETBALL', hint: 'Sport with hoops and dribbling', category: 'Sports' },
  { word: 'TENNIS', hint: 'Racket sport with net', category: 'Sports' },
  { word: 'SWIMMING', hint: 'Water sport', category: 'Sports' },
  { word: 'RUNNING', hint: 'Moving fast on foot', category: 'Sports' },
  { word: 'CYCLING', hint: 'Sport with bicycles', category: 'Sports' },
  { word: 'BOXING', hint: 'Fighting sport with gloves', category: 'Sports' },
  { word: 'WRESTLING', hint: 'Grappling combat sport', category: 'Sports' },
  { word: 'BASEBALL', hint: 'American sport with bat and ball', category: 'Sports' },
  { word: 'VOLLEYBALL', hint: 'Net sport with spiking', category: 'Sports' },
  { word: 'GOLF', hint: 'Sport with clubs and holes', category: 'Sports' },
  { word: 'HOCKEY', hint: 'Sport with sticks and puck', category: 'Sports' },
  { word: 'CRICKET', hint: 'British sport with wickets', category: 'Sports' },
  { word: 'RUGBY', hint: 'Contact sport with oval ball', category: 'Sports' },
  { word: 'BADMINTON', hint: 'Racket sport with shuttlecock', category: 'Sports' },
  { word: 'ARCHERY', hint: 'Sport with bow and arrows', category: 'Sports' },
  { word: 'GYMNASTICS', hint: 'Sport with flips and balance', category: 'Sports' },
  { word: 'ATHLETICS', hint: 'Track and field sports', category: 'Sports' },
  { word: 'MARATHON', hint: 'Long distance running race', category: 'Sports' },
  { word: 'SOCCER', hint: 'Another name for football', category: 'Sports' },
  
  // Transportation
  { word: 'AIRPLANE', hint: 'Flying vehicle', category: 'Transportation' },
  { word: 'BICYCLE', hint: 'Two-wheeled vehicle', category: 'Transportation' },
  { word: 'HELICOPTER', hint: 'Flying machine with rotors', category: 'Transportation' },
  { word: 'MOTORCYCLE', hint: 'Two-wheeled motor vehicle', category: 'Transportation' },
  { word: 'AUTOMOBILE', hint: 'Four-wheeled motor vehicle', category: 'Transportation' },
  { word: 'TRUCK', hint: 'Large cargo vehicle', category: 'Transportation' },
  { word: 'TRAIN', hint: 'Railway transportation', category: 'Transportation' },
  { word: 'SUBWAY', hint: 'Underground railway', category: 'Transportation' },
  { word: 'BOAT', hint: 'Water transportation vessel', category: 'Transportation' },
  { word: 'SHIP', hint: 'Large water vessel', category: 'Transportation' },
  { word: 'ROCKET', hint: 'Space transportation', category: 'Transportation' },
  { word: 'SKATEBOARD', hint: 'Board with wheels for riding', category: 'Transportation' },
  { word: 'SCOOTER', hint: 'Small wheeled vehicle', category: 'Transportation' },
  { word: 'TAXI', hint: 'For-hire vehicle', category: 'Transportation' },
  { word: 'BUS', hint: 'Public transportation vehicle', category: 'Transportation' },
  
  // Objects
  { word: 'UMBRELLA', hint: 'Protection from rain', category: 'Objects' },
  { word: 'CALENDAR', hint: 'Shows days and months', category: 'Objects' },
  { word: 'DIAMOND', hint: 'Precious gemstone', category: 'Objects' },
  { word: 'MIRROR', hint: 'Reflective surface', category: 'Objects' },
  { word: 'PILLOW', hint: 'Soft cushion for head', category: 'Objects' },
  { word: 'BLANKET', hint: 'Covering for warmth', category: 'Objects' },
  { word: 'CANDLE', hint: 'Wax light source', category: 'Objects' },
  { word: 'SCISSORS', hint: 'Cutting tool', category: 'Objects' },
  { word: 'HAMMER', hint: 'Tool for hitting nails', category: 'Objects' },
  { word: 'SCREWDRIVER', hint: 'Tool for screws', category: 'Objects' },
  { word: 'PAINTBRUSH', hint: 'Tool for applying paint', category: 'Objects' },
  { word: 'PENCIL', hint: 'Writing instrument', category: 'Objects' },
  { word: 'NOTEBOOK', hint: 'Book for writing', category: 'Objects' },
  { word: 'BACKPACK', hint: 'Bag carried on back', category: 'Objects' },
  { word: 'WALLET', hint: 'Holder for money and cards', category: 'Objects' },
  
  // Music
  { word: 'GUITAR', hint: 'Musical instrument with strings', category: 'Music' },
  { word: 'PIANO', hint: 'Keyboard musical instrument', category: 'Music' },
  { word: 'VIOLIN', hint: 'String instrument played with bow', category: 'Music' },
  { word: 'DRUMS', hint: 'Percussion instruments', category: 'Music' },
  { word: 'TRUMPET', hint: 'Brass wind instrument', category: 'Music' },
  { word: 'SAXOPHONE', hint: 'Woodwind instrument', category: 'Music' },
  { word: 'FLUTE', hint: 'High-pitched wind instrument', category: 'Music' },
  { word: 'MICROPHONE', hint: 'Device for amplifying voice', category: 'Music' },
  { word: 'HEADPHONES', hint: 'Personal audio device', category: 'Music' },
  { word: 'ORCHESTRA', hint: 'Large group of musicians', category: 'Music' },
  
  // Education
  { word: 'LIBRARY', hint: 'Place with many books', category: 'Education' },
  { word: 'SCHOOL', hint: 'Place of learning', category: 'Education' },
  { word: 'UNIVERSITY', hint: 'Higher education institution', category: 'Education' },
  { word: 'TEACHER', hint: 'Person who educates', category: 'Education' },
  { word: 'STUDENT', hint: 'Person who learns', category: 'Education' },
  { word: 'CLASSROOM', hint: 'Room for learning', category: 'Education' },
  { word: 'TEXTBOOK', hint: 'Educational reading material', category: 'Education' },
  { word: 'HOMEWORK', hint: 'School work done at home', category: 'Education' },
  { word: 'EXAMINATION', hint: 'Test of knowledge', category: 'Education' },
  { word: 'GRADUATION', hint: 'Completion ceremony', category: 'Education' },
  
  // Geography
  { word: 'CONTINENT', hint: 'Large landmass', category: 'Geography' },
  { word: 'COUNTRY', hint: 'Political territory', category: 'Geography' },
  { word: 'CAPITAL', hint: 'Main city of a country', category: 'Geography' },
  { word: 'ISLAND', hint: 'Land surrounded by water', category: 'Geography' },
  { word: 'PENINSULA', hint: 'Land surrounded by water on three sides', category: 'Geography' },
  { word: 'EQUATOR', hint: 'Imaginary line around Earth\'s middle', category: 'Geography' },
  { word: 'ARCTIC', hint: 'Cold northern region', category: 'Geography' },
  { word: 'ANTARCTICA', hint: 'Southernmost continent', category: 'Geography' },
  { word: 'SAHARA', hint: 'World\'s largest desert', category: 'Geography' },
  { word: 'AMAZON', hint: 'World\'s largest rainforest', category: 'Geography' },
  
  // Health
  { word: 'HOSPITAL', hint: 'Place for medical treatment', category: 'Health' },
  { word: 'DOCTOR', hint: 'Medical professional', category: 'Health' },
  { word: 'NURSE', hint: 'Healthcare worker', category: 'Health' },
  { word: 'MEDICINE', hint: 'Substance for treating illness', category: 'Health' },
  { word: 'VITAMIN', hint: 'Essential nutrient', category: 'Health' },
  { word: 'EXERCISE', hint: 'Physical activity for health', category: 'Health' },
  { word: 'NUTRITION', hint: 'Science of food and health', category: 'Health' },
  { word: 'WELLNESS', hint: 'State of good health', category: 'Health' },
  { word: 'THERAPY', hint: 'Treatment for health conditions', category: 'Health' },
  { word: 'SURGERY', hint: 'Medical operation', category: 'Health' }
];

// Combine all words
const allWords = [...nigerianWords, ...internationalWords];

// Function to scramble a word
function scrambleWord(word: string): string {
  const letters = word.split('');
  let scrambled = '';
  
  // Fisher-Yates shuffle algorithm
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  
  scrambled = letters.join('');
  
  // Make sure scrambled word is different from original
  if (scrambled === word && word.length > 1) {
    // Swap first two letters if scrambled equals original
    const arr = scrambled.split('');
    [arr[0], arr[1]] = [arr[1], arr[0]];
    scrambled = arr.join('');
  }
  
  return scrambled;
}

// Function to get random word puzzles
export const getRandomWordPuzzles = (count: number = 10): WordPuzzle[] => {
  const shuffled = [...allWords].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, Math.min(count, allWords.length));
  
  return selected.map(item => ({
    word: item.word,
    scrambled: scrambleWord(item.word),
    hint: item.hint,
    category: item.category
  }));
};

// Function to get word puzzles by category
export const getWordPuzzlesByCategory = (category: string, count: number = 10): WordPuzzle[] => {
  const filtered = allWords.filter(w => w.category.includes(category));
  const shuffled = filtered.sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, Math.min(count, filtered.length));
  
  return selected.map(item => ({
    word: item.word,
    scrambled: scrambleWord(item.word),
    hint: item.hint,
    category: item.category
  }));
};

// Export default puzzles for backward compatibility
export const wordPuzzles: WordPuzzle[] = getRandomWordPuzzles(50);

// Function to get a single random puzzle (for Word Puzzle game)
export const getRandomPuzzle = (): { word: string; hint: string; category: string } => {
  const randomIndex = Math.floor(Math.random() * allWords.length);
  const selected = allWords[randomIndex];
  
  return {
    word: selected.word,
    hint: selected.hint,
    category: selected.category
  };
};

// ✅ NEW: Get total available words count
export const getTotalWordsCount = (): number => {
  return allWords.length;
};

console.log(`✅ Word Puzzles Database loaded: ${allWords.length} words available`);

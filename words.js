// Word lists for Wordle Trainer
// VALID_WORDS: All valid 5-letter words (for checking user input)
// ANSWER_WORDS: Common words used for target selection

let VALID_WORDS = [];
let ANSWER_WORDS = [];

// Load word lists from text files
async function loadWordLists() {
    try {
        const [validResponse, answerResponse] = await Promise.all([
            fetch('wordlist.txt'),
            fetch('answers.txt')
        ]);

        const validText = await validResponse.text();
        const answerText = await answerResponse.text();

        VALID_WORDS = validText.split('\n')
            .map(w => w.trim().toLowerCase())
            .filter(w => w.length === 5 && /^[a-z]+$/.test(w));

        ANSWER_WORDS = answerText.split('\n')
            .map(w => w.trim().toLowerCase())
            .filter(w => w.length === 5 && /^[a-z]+$/.test(w));

        console.log(`Loaded ${VALID_WORDS.length} valid words and ${ANSWER_WORDS.length} answer words`);
        return true;
    } catch (error) {
        console.error('Error loading word lists:', error);
        return false;
    }
}

// Check if a word is valid
function isValidWord(word) {
    return VALID_WORDS.includes(word.toLowerCase());
}

// Get a random answer word
function getRandomAnswer() {
    return ANSWER_WORDS[Math.floor(Math.random() * ANSWER_WORDS.length)];
}

// Get all words that match the given clues
function getPossibleWords(clues) {
    return VALID_WORDS.filter(word => matchesClues(word, clues));
}

// Check if a word matches all the clues
function matchesClues(word, clues) {
    word = word.toLowerCase();

    // clues is an array of { guess, result } objects
    // result is an array of 'correct', 'present', or 'absent' for each letter

    for (const clue of clues) {
        const guess = clue.guess.toLowerCase();
        const result = clue.result;

        // Track letters that must be present (from 'present' results)
        const mustContain = [];

        for (let i = 0; i < 5; i++) {
            const guessLetter = guess[i];
            const wordLetter = word[i];
            const status = result[i];

            if (status === 'correct') {
                // Letter must be in this exact position
                if (wordLetter !== guessLetter) {
                    return false;
                }
            } else if (status === 'present') {
                // Letter must be in word but NOT in this position
                if (wordLetter === guessLetter) {
                    return false;
                }
                mustContain.push(guessLetter);
            } else if (status === 'absent') {
                // This is tricky - the letter might still be in the word
                // if it appears elsewhere as 'correct' or 'present'
                // Count how many times this letter appears as correct/present in this guess
                let requiredCount = 0;
                for (let j = 0; j < 5; j++) {
                    if (guess[j] === guessLetter && (result[j] === 'correct' || result[j] === 'present')) {
                        requiredCount++;
                    }
                }

                // Count how many times the letter appears in the candidate word
                let wordCount = 0;
                for (let j = 0; j < 5; j++) {
                    if (word[j] === guessLetter) {
                        wordCount++;
                    }
                }

                // The word should have exactly requiredCount of this letter
                if (wordCount > requiredCount) {
                    return false;
                }
            }
        }

        // Check that all 'present' letters are actually in the word
        for (const letter of mustContain) {
            if (!word.includes(letter)) {
                return false;
            }
        }
    }

    return true;
}

// Generate clue result for a guess against a target word
function generateClue(guess, target) {
    guess = guess.toLowerCase();
    target = target.toLowerCase();

    const result = ['absent', 'absent', 'absent', 'absent', 'absent'];
    const targetLetters = target.split('');
    const used = [false, false, false, false, false];

    // First pass: mark correct letters
    for (let i = 0; i < 5; i++) {
        if (guess[i] === target[i]) {
            result[i] = 'correct';
            used[i] = true;
        }
    }

    // Second pass: mark present letters
    for (let i = 0; i < 5; i++) {
        if (result[i] === 'correct') continue;

        for (let j = 0; j < 5; j++) {
            if (!used[j] && guess[i] === target[j]) {
                result[i] = 'present';
                used[j] = true;
                break;
            }
        }
    }

    return result;
}

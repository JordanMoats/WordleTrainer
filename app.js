// Wordle Trainer - Main Application

// Game State
let gameState = {
    targetWord: '',
    clues: [],
    userWords: [],
    possibleWords: [],
    difficulty: 'medium',
    round: 1,
    totalScore: 0,
    gameActive: false
};

// DOM Elements
const elements = {
    startScreen: null,
    gameArea: null,
    clueGrid: null,
    keyboard: null,
    wordInput: null,
    submitWord: null,
    inputFeedback: null,
    userWordsList: null,
    wordCount: null,
    giveUpBtn: null,
    hintBtn: null,
    resultsModal: null,
    resultsContent: null,
    nextRoundBtn: null,
    newGameBtn: null,
    startBtn: null,
    difficulty: null,
    statsSection: null,
    roundNum: null,
    totalScoreEl: null
};

// Keyboard layout
const KEYBOARD_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['z', 'x', 'c', 'v', 'b', 'n', 'm']
];

// Initialize the application
async function init() {
    // Cache DOM elements
    cacheElements();

    // Load word lists
    const loaded = await loadWordLists();
    if (!loaded) {
        showFeedback('Error loading word lists. Please refresh.', 'error');
        return;
    }

    // Set up event listeners
    setupEventListeners();

    // Build keyboard
    buildKeyboard();

    console.log('Wordle Trainer initialized!');
}

function cacheElements() {
    elements.startScreen = document.getElementById('start-screen');
    elements.gameArea = document.getElementById('game-area');
    elements.clueGrid = document.getElementById('clue-grid');
    elements.keyboard = document.getElementById('keyboard');
    elements.wordInput = document.getElementById('word-input');
    elements.submitWord = document.getElementById('submit-word');
    elements.inputFeedback = document.getElementById('input-feedback');
    elements.userWordsList = document.getElementById('user-words-list');
    elements.wordCount = document.getElementById('word-count');
    elements.giveUpBtn = document.getElementById('give-up-btn');
    elements.hintBtn = document.getElementById('hint-btn');
    elements.resultsModal = document.getElementById('results-modal');
    elements.resultsContent = document.getElementById('results-content');
    elements.nextRoundBtn = document.getElementById('next-round-btn');
    elements.newGameBtn = document.getElementById('new-game-btn');
    elements.startBtn = document.getElementById('start-btn');
    elements.difficulty = document.getElementById('difficulty');
    elements.statsSection = document.getElementById('stats-section');
    elements.roundNum = document.getElementById('round-num');
    elements.totalScoreEl = document.getElementById('total-score');
}

function setupEventListeners() {
    elements.startBtn.addEventListener('click', startGame);
    elements.submitWord.addEventListener('click', submitWord);
    elements.wordInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') submitWord();
    });
    elements.wordInput.addEventListener('input', (e) => {
        e.target.value = e.target.value.toLowerCase().replace(/[^a-z]/g, '');
    });
    elements.giveUpBtn.addEventListener('click', showResults);
    elements.hintBtn.addEventListener('click', giveHint);
    elements.nextRoundBtn.addEventListener('click', nextRound);
    elements.newGameBtn.addEventListener('click', newGame);
}

function buildKeyboard() {
    elements.keyboard.innerHTML = '';
    for (const row of KEYBOARD_ROWS) {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'keyboard-row';
        for (const letter of row) {
            const key = document.createElement('div');
            key.className = 'key';
            key.textContent = letter;
            key.dataset.letter = letter;
            rowDiv.appendChild(key);
        }
        elements.keyboard.appendChild(rowDiv);
    }
}

function startGame() {
    gameState.difficulty = elements.difficulty.value;
    gameState.round = 1;
    gameState.totalScore = 0;

    elements.startScreen.style.display = 'none';
    elements.gameArea.classList.add('active');
    elements.statsSection.classList.remove('hidden');

    startRound();
}

function startRound() {
    // Reset round state
    gameState.targetWord = getRandomAnswer();
    gameState.clues = [];
    gameState.userWords = [];
    gameState.gameActive = true;

    // Generate clues based on difficulty
    const numClues = gameState.difficulty === 'easy' ? 3 :
                     gameState.difficulty === 'medium' ? 2 : 1;

    generateClues(numClues);

    // Calculate possible words
    gameState.possibleWords = getPossibleWords(gameState.clues);

    console.log('Target word:', gameState.targetWord);
    console.log('Possible words:', gameState.possibleWords.length);

    // Update UI
    updateClueGrid();
    updateKeyboard();
    updateUserWordsList();
    updateStats();

    // Clear input
    elements.wordInput.value = '';
    elements.inputFeedback.textContent = '';
    elements.wordInput.focus();
}

function generateClues(numClues) {
    // Pick random words to use as "guesses" to generate clues
    // We want to pick words that give good information
    const usedGuesses = new Set();

    for (let i = 0; i < numClues; i++) {
        // Pick a random word as a guess (not the target)
        let guessWord;
        let attempts = 0;
        do {
            guessWord = ANSWER_WORDS[Math.floor(Math.random() * ANSWER_WORDS.length)];
            attempts++;
        } while ((guessWord === gameState.targetWord || usedGuesses.has(guessWord)) && attempts < 100);

        usedGuesses.add(guessWord);

        const result = generateClue(guessWord, gameState.targetWord);
        gameState.clues.push({ guess: guessWord, result: result });
    }
}

function updateClueGrid() {
    elements.clueGrid.innerHTML = '';

    for (const clue of gameState.clues) {
        const row = document.createElement('div');
        row.className = 'clue-row';

        for (let i = 0; i < 5; i++) {
            const tile = document.createElement('div');
            tile.className = `clue-tile ${clue.result[i]}`;
            tile.textContent = clue.guess[i];
            row.appendChild(tile);
        }

        elements.clueGrid.appendChild(row);
    }
}

function updateKeyboard() {
    // Reset all keys
    const keys = elements.keyboard.querySelectorAll('.key');
    keys.forEach(key => {
        key.className = 'key';
    });

    // Track letter states
    const letterStates = {};

    for (const clue of gameState.clues) {
        for (let i = 0; i < 5; i++) {
            const letter = clue.guess[i];
            const status = clue.result[i];

            // Priority: correct > present > absent
            if (status === 'correct') {
                letterStates[letter] = 'correct';
            } else if (status === 'present' && letterStates[letter] !== 'correct') {
                letterStates[letter] = 'present';
            } else if (status === 'absent' && !letterStates[letter]) {
                letterStates[letter] = 'absent';
            }
        }
    }

    // Apply states to keyboard
    for (const [letter, state] of Object.entries(letterStates)) {
        const key = elements.keyboard.querySelector(`[data-letter="${letter}"]`);
        if (key) {
            key.classList.add(state);
        }
    }
}

function submitWord() {
    const word = elements.wordInput.value.toLowerCase().trim();

    if (word.length !== 5) {
        showFeedback('Word must be 5 letters', 'error');
        return;
    }

    if (!isValidWord(word)) {
        showFeedback('Not a valid word', 'error');
        return;
    }

    if (gameState.userWords.includes(word)) {
        showFeedback('You already entered this word', 'error');
        return;
    }

    // Check if word matches clues
    const matchesAllClues = matchesClues(word, gameState.clues);

    if (!matchesAllClues) {
        showFeedback('This word doesn\'t match the clues!', 'error');
        return;
    }

    // Valid word that matches clues
    gameState.userWords.push(word);
    updateUserWordsList();

    if (word === gameState.targetWord) {
        showFeedback('You found the target word!', 'success');
    } else {
        showFeedback('Valid word added!', 'success');
    }

    elements.wordInput.value = '';
    elements.wordInput.focus();
}

function showFeedback(message, type) {
    elements.inputFeedback.textContent = message;
    elements.inputFeedback.className = type;

    // Clear after 2 seconds
    setTimeout(() => {
        if (elements.inputFeedback.textContent === message) {
            elements.inputFeedback.textContent = '';
            elements.inputFeedback.className = '';
        }
    }, 2000);
}

function updateUserWordsList() {
    elements.userWordsList.innerHTML = '';

    for (const word of gameState.userWords) {
        const tag = document.createElement('span');
        tag.className = 'word-tag';
        tag.textContent = word;
        elements.userWordsList.appendChild(tag);
    }

    elements.wordCount.textContent = gameState.userWords.length;
}

function giveHint() {
    // Find a possible word the user hasn't guessed yet
    const unguessed = gameState.possibleWords.filter(w => !gameState.userWords.includes(w));

    if (unguessed.length === 0) {
        showFeedback('You\'ve found all possible words!', 'success');
        return;
    }

    // Give a hint about a random unguessed word
    const hintWord = unguessed[Math.floor(Math.random() * unguessed.length)];

    // Show first letter as hint
    showFeedback(`Hint: A word starting with "${hintWord[0].toUpperCase()}"...`, 'info');
}

function showResults() {
    gameState.gameActive = false;

    const total = gameState.possibleWords.length;
    const found = gameState.userWords.length;
    const foundTarget = gameState.userWords.includes(gameState.targetWord);

    // Calculate score
    const percentFound = total > 0 ? Math.round((found / total) * 100) : 0;
    const roundScore = percentFound + (foundTarget ? 50 : 0);
    gameState.totalScore += roundScore;

    // Find missed words
    const missed = gameState.possibleWords.filter(w => !gameState.userWords.includes(w));

    // Mark user words as valid/invalid and highlight target
    elements.userWordsList.innerHTML = '';
    for (const word of gameState.userWords) {
        const tag = document.createElement('span');
        tag.className = 'word-tag';
        if (word === gameState.targetWord) {
            tag.classList.add('target');
        } else {
            tag.classList.add('valid');
        }
        tag.textContent = word;
        elements.userWordsList.appendChild(tag);
    }

    // Build results content
    let resultsHTML = `
        <div class="result-stat">
            <span class="result-label">Target Word:</span>
            <span class="result-value">${gameState.targetWord.toUpperCase()}</span>
        </div>
        <div class="result-stat">
            <span class="result-label">Found Target:</span>
            <span class="result-value ${foundTarget ? 'good' : 'bad'}">${foundTarget ? 'Yes! +50 bonus' : 'No'}</span>
        </div>
        <div class="result-stat">
            <span class="result-label">Possible Words:</span>
            <span class="result-value">${total}</span>
        </div>
        <div class="result-stat">
            <span class="result-label">Words Found:</span>
            <span class="result-value">${found} (${percentFound}%)</span>
        </div>
        <div class="result-stat">
            <span class="result-label">Round Score:</span>
            <span class="result-value good">+${roundScore}</span>
        </div>
    `;

    if (missed.length > 0 && missed.length <= 50) {
        resultsHTML += `
            <div class="missed-words">
                <h4>Missed Words (${missed.length}):</h4>
                <div class="missed-words-list">
                    ${missed.map(w => `<span class="missed-word">${w}</span>`).join('')}
                </div>
            </div>
        `;
    } else if (missed.length > 50) {
        resultsHTML += `
            <div class="missed-words">
                <h4>Missed Words: ${missed.length} (showing first 50)</h4>
                <div class="missed-words-list">
                    ${missed.slice(0, 50).map(w => `<span class="missed-word">${w}</span>`).join('')}
                </div>
            </div>
        `;
    }

    elements.resultsContent.innerHTML = resultsHTML;
    elements.resultsModal.classList.remove('hidden');

    updateStats();
}

function nextRound() {
    elements.resultsModal.classList.add('hidden');
    gameState.round++;
    startRound();
}

function newGame() {
    elements.resultsModal.classList.add('hidden');
    elements.gameArea.classList.remove('active');
    elements.statsSection.classList.add('hidden');
    elements.startScreen.style.display = 'block';
}

function updateStats() {
    elements.roundNum.textContent = gameState.round;
    elements.totalScoreEl.textContent = gameState.totalScore;
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);

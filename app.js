// Wordle Trainer - Main Application

// Game constants
const MAX_GUESSES = 6;
const WORD_LENGTH = 5;

// Game State
let gameState = {
    targetWord: '',
    guesses: [],          // Array of guess objects: { word, result }
    currentGuess: '',
    currentRow: 0,
    gameOver: false,
    possibleWords: [],    // Words that still match all clues
    letterStates: {}      // Track keyboard letter states
};

// Keyboard layout
const KEYBOARD_ROWS = [
    ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    ['Enter', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '⌫']
];

// Initialize the application
async function init() {
    const loaded = await loadWordLists();
    if (!loaded) {
        showMessage('Error loading word lists. Please refresh.', 'error');
        return;
    }

    setupEventListeners();
    buildKeyboard();
    startNewGame();

    console.log('Wordle Trainer initialized!');
}

function setupEventListeners() {
    document.getElementById('new-game-btn').addEventListener('click', startNewGame);
    document.getElementById('play-again-btn').addEventListener('click', () => {
        document.getElementById('game-over-modal').classList.add('hidden');
        startNewGame();
    });

    // Physical keyboard input
    document.addEventListener('keydown', handleKeyPress);
}

function handleKeyPress(e) {
    if (gameState.gameOver) return;

    if (e.key === 'Enter') {
        submitGuess();
    } else if (e.key === 'Backspace') {
        deleteLetter();
    } else if (/^[a-zA-Z]$/.test(e.key)) {
        addLetter(e.key.toLowerCase());
    }
}

function buildKeyboard() {
    const keyboard = document.getElementById('keyboard');
    keyboard.innerHTML = '';

    for (const row of KEYBOARD_ROWS) {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'keyboard-row';

        for (const key of row) {
            const keyBtn = document.createElement('button');
            keyBtn.className = 'key';
            if (key === 'Enter' || key === '⌫') {
                keyBtn.classList.add('wide');
            }
            keyBtn.textContent = key;
            keyBtn.dataset.key = key;
            keyBtn.addEventListener('click', () => handleKeyClick(key));
            rowDiv.appendChild(keyBtn);
        }

        keyboard.appendChild(rowDiv);
    }
}

function handleKeyClick(key) {
    if (gameState.gameOver) return;

    if (key === 'Enter') {
        submitGuess();
    } else if (key === '⌫') {
        deleteLetter();
    } else {
        addLetter(key);
    }
}

function startNewGame() {
    // Reset state
    gameState = {
        targetWord: getRandomAnswer(),
        guesses: [],
        currentGuess: '',
        currentRow: 0,
        gameOver: false,
        possibleWords: [...VALID_WORDS], // Start with all words
        letterStates: {}
    };

    console.log('Target word:', gameState.targetWord);

    // Reset UI
    buildBoard();
    resetKeyboard();
    updateAnalytics();
    showMessage('');
}

function buildBoard() {
    const board = document.getElementById('board');
    board.innerHTML = '';

    for (let i = 0; i < MAX_GUESSES; i++) {
        const row = document.createElement('div');
        row.className = 'row';
        row.dataset.row = i;

        for (let j = 0; j < WORD_LENGTH; j++) {
            const tile = document.createElement('div');
            tile.className = 'tile';
            tile.dataset.col = j;
            row.appendChild(tile);
        }

        board.appendChild(row);
    }
}

function resetKeyboard() {
    const keys = document.querySelectorAll('#keyboard .key');
    keys.forEach(key => {
        key.classList.remove('correct', 'present', 'absent');
    });
}

function addLetter(letter) {
    if (gameState.currentGuess.length >= WORD_LENGTH) return;

    gameState.currentGuess += letter;
    updateCurrentRow();
}

function deleteLetter() {
    if (gameState.currentGuess.length === 0) return;

    gameState.currentGuess = gameState.currentGuess.slice(0, -1);
    updateCurrentRow();
}

function updateCurrentRow() {
    const row = document.querySelector(`[data-row="${gameState.currentRow}"]`);
    const tiles = row.querySelectorAll('.tile');

    tiles.forEach((tile, i) => {
        if (i < gameState.currentGuess.length) {
            tile.textContent = gameState.currentGuess[i];
            tile.classList.add('filled');
        } else {
            tile.textContent = '';
            tile.classList.remove('filled');
        }
    });
}

function submitGuess() {
    const guess = gameState.currentGuess.toLowerCase();

    if (guess.length !== WORD_LENGTH) {
        showMessage('Not enough letters', 'error');
        shakeRow();
        return;
    }

    if (!isValidWord(guess)) {
        showMessage('Not in word list', 'error');
        shakeRow();
        return;
    }

    // Generate result
    const result = generateClue(guess, gameState.targetWord);

    // Save guess
    gameState.guesses.push({ word: guess, result: result });

    // Reveal tiles with animation
    revealTiles(guess, result);

    // Update keyboard
    updateKeyboardColors(guess, result);

    // Update possible words
    gameState.possibleWords = gameState.possibleWords.filter(word =>
        matchesClues(word, gameState.guesses)
    );

    // Check win/lose
    if (guess === gameState.targetWord) {
        setTimeout(() => {
            gameState.gameOver = true;
            showGameOver(true);
        }, 1800);
    } else if (gameState.currentRow >= MAX_GUESSES - 1) {
        setTimeout(() => {
            gameState.gameOver = true;
            showGameOver(false);
        }, 1800);
    }

    // Move to next row
    gameState.currentGuess = '';
    gameState.currentRow++;

    // Update analytics after reveal animation
    setTimeout(() => {
        updateAnalytics();
    }, 1500);
}

function revealTiles(guess, result) {
    const row = document.querySelector(`[data-row="${gameState.currentRow}"]`);
    const tiles = row.querySelectorAll('.tile');

    tiles.forEach((tile, i) => {
        setTimeout(() => {
            tile.classList.add('reveal');
            setTimeout(() => {
                tile.classList.add(result[i]);
            }, 250);
        }, i * 300);
    });
}

function shakeRow() {
    const row = document.querySelector(`[data-row="${gameState.currentRow}"]`);
    row.style.animation = 'none';
    row.offsetHeight; // Trigger reflow
    row.style.animation = 'shake 0.5s ease';
}

function updateKeyboardColors(guess, result) {
    for (let i = 0; i < guess.length; i++) {
        const letter = guess[i];
        const status = result[i];
        const key = document.querySelector(`[data-key="${letter}"]`);

        if (!key) continue;

        // Priority: correct > present > absent
        const currentState = gameState.letterStates[letter];
        if (status === 'correct') {
            gameState.letterStates[letter] = 'correct';
        } else if (status === 'present' && currentState !== 'correct') {
            gameState.letterStates[letter] = 'present';
        } else if (status === 'absent' && !currentState) {
            gameState.letterStates[letter] = 'absent';
        }

        key.classList.remove('correct', 'present', 'absent');
        key.classList.add(gameState.letterStates[letter]);
    }
}

function showMessage(text, type = '') {
    const msg = document.getElementById('message');
    msg.textContent = text;
    msg.className = type;
}

function showGameOver(won) {
    const modal = document.getElementById('game-over-modal');
    const title = document.getElementById('modal-title');
    const message = document.getElementById('modal-message');
    const stats = document.getElementById('modal-stats');

    if (won) {
        title.textContent = 'Congratulations!';
        message.textContent = `You found the word in ${gameState.guesses.length} ${gameState.guesses.length === 1 ? 'guess' : 'guesses'}!`;
    } else {
        title.textContent = 'Game Over';
        message.textContent = `The word was: ${gameState.targetWord.toUpperCase()}`;
    }

    stats.innerHTML = `
        <p>Words remaining before final guess: <strong>${gameState.possibleWords.length + 1}</strong></p>
    `;

    modal.classList.remove('hidden');
}

// ==================== ANALYTICS ====================

function updateAnalytics() {
    updateWordCount();
    updateLetterDistribution();
    updateLetterFrequency();
    updatePositionAnalysis();
    updateStrategyHelper();
}

function updateWordCount() {
    document.getElementById('word-count').textContent = gameState.possibleWords.length;
}

function updateLetterDistribution() {
    const container = document.getElementById('letter-distribution');
    container.innerHTML = '';

    // Count words by starting letter
    const counts = {};
    for (let i = 0; i < 26; i++) {
        counts[String.fromCharCode(97 + i)] = 0;
    }

    for (const word of gameState.possibleWords) {
        counts[word[0]]++;
    }

    // Create cells
    for (let i = 0; i < 26; i++) {
        const letter = String.fromCharCode(97 + i);
        const cell = document.createElement('div');
        cell.className = 'letter-cell';
        if (counts[letter] > 0) {
            cell.classList.add('has-words');
        }
        cell.innerHTML = `
            <div class="letter">${letter.toUpperCase()}</div>
            <div class="count">${counts[letter]}</div>
        `;
        container.appendChild(cell);
    }
}

function updateLetterFrequency() {
    const container = document.getElementById('letter-frequency');
    container.innerHTML = '';

    if (gameState.possibleWords.length === 0) {
        container.textContent = 'No words remaining';
        return;
    }

    // Count letter occurrences (unique per word)
    const counts = {};
    for (const word of gameState.possibleWords) {
        const uniqueLetters = new Set(word);
        for (const letter of uniqueLetters) {
            counts[letter] = (counts[letter] || 0) + 1;
        }
    }

    // Sort by frequency
    const sorted = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

    // Filter out letters we already know about
    const unknownLetters = sorted.filter(([letter]) =>
        !gameState.letterStates[letter] || gameState.letterStates[letter] === 'present'
    );

    const total = gameState.possibleWords.length;

    for (let i = 0; i < Math.min(8, unknownLetters.length); i++) {
        const [letter, count] = unknownLetters[i];
        const pct = Math.round((count / total) * 100);

        const badge = document.createElement('span');
        badge.className = 'freq-badge';
        if (i < 3) badge.classList.add('top');
        badge.innerHTML = `
            <span class="letter">${letter.toUpperCase()}</span>
            <span class="pct">${pct}%</span>
        `;
        container.appendChild(badge);
    }
}

function updatePositionAnalysis() {
    const container = document.getElementById('position-analysis');
    container.innerHTML = '';

    if (gameState.possibleWords.length === 0) {
        container.textContent = 'No words remaining';
        return;
    }

    for (let pos = 0; pos < WORD_LENGTH; pos++) {
        // Count letters at this position
        const counts = {};
        for (const word of gameState.possibleWords) {
            const letter = word[pos];
            counts[letter] = (counts[letter] || 0) + 1;
        }

        // Get top 3 letters
        const top3 = Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([letter]) => letter.toUpperCase());

        const col = document.createElement('div');
        col.className = 'position-col';
        col.innerHTML = `
            <div class="pos-num">${pos + 1}</div>
            <div class="pos-letters">${top3.join(' ')}</div>
        `;
        container.appendChild(col);
    }
}

function updateStrategyHelper() {
    const lettersContainer = document.getElementById('suggested-letters');
    const infoContainer = document.getElementById('elimination-info');

    if (gameState.possibleWords.length === 0) {
        lettersContainer.innerHTML = '';
        infoContainer.textContent = 'No words remaining';
        return;
    }

    if (gameState.possibleWords.length === 1) {
        lettersContainer.innerHTML = '';
        infoContainer.innerHTML = `<strong>Only one word possible!</strong> You've narrowed it down completely.`;
        return;
    }

    // Find letters that would best split the remaining words
    // A good letter is one where ~50% of words contain it
    const letterScores = {};
    const total = gameState.possibleWords.length;

    for (let i = 0; i < 26; i++) {
        const letter = String.fromCharCode(97 + i);

        // Skip letters we already know are absent
        if (gameState.letterStates[letter] === 'absent') continue;
        // Skip letters we already know are correct (they won't help eliminate)
        if (gameState.letterStates[letter] === 'correct') continue;

        // Count words containing this letter
        let count = 0;
        for (const word of gameState.possibleWords) {
            if (word.includes(letter)) count++;
        }

        // Score: how close to 50% split (ideal for binary search)
        // Score of 1.0 means exactly 50% of words have the letter
        const ratio = count / total;
        const score = 1 - Math.abs(0.5 - ratio) * 2;

        if (count > 0 && count < total) {
            letterScores[letter] = {
                score: score,
                count: count,
                ratio: ratio
            };
        }
    }

    // Get top 5 letters for elimination
    const topLetters = Object.entries(letterScores)
        .sort((a, b) => b[1].score - a[1].score)
        .slice(0, 5);

    lettersContainer.innerHTML = '';
    for (const [letter, data] of topLetters) {
        const div = document.createElement('div');
        div.className = 'suggested-letter';
        div.textContent = letter;
        div.title = `${Math.round(data.ratio * 100)}% of words contain this letter`;
        lettersContainer.appendChild(div);
    }

    // Provide helpful info
    if (topLetters.length > 0) {
        const best = topLetters[0];
        const bestLetter = best[0].toUpperCase();
        const wordsWithLetter = best[1].count;
        const wordsWithout = total - wordsWithLetter;

        infoContainer.innerHTML = `
            <p>Try a word with <strong>${bestLetter}</strong>:</p>
            <p>• If it's in the word: <strong>${wordsWithLetter}</strong> possibilities remain</p>
            <p>• If it's not: <strong>${wordsWithout}</strong> possibilities remain</p>
            <p style="margin-top: 8px; font-style: italic;">
                A good guess uses multiple of these letters to eliminate the most words!
            </p>
        `;
    }
}

// Add shake animation
const style = document.createElement('style');
style.textContent = `
    @keyframes shake {
        0%, 100% { transform: translateX(0); }
        20%, 60% { transform: translateX(-5px); }
        40%, 80% { transform: translateX(5px); }
    }
`;
document.head.appendChild(style);

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);

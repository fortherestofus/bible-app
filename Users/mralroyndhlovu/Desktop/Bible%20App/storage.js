// ... existing code ...

// Key for storing the last read position in localStorage
const LAST_READ_KEY = 'lastReadPosition';

/**
 * Saves the last read book and chapter to localStorage.
 * @param {string} bookId - The ID of the book (e.g., 'GEN').
 * @param {number|string} chapter - The chapter number.
 */
function saveLastReadPosition(bookId, chapter) {
    if (bookId && chapter) {
        // Ensure chapter is stored as a number
        const position = { bookId: bookId, chapter: parseInt(chapter, 10) };
        try {
            localStorage.setItem(LAST_READ_KEY, JSON.stringify(position));
            console.log('Saved last read position:', position);
        } catch (e) {
            console.error("Error saving last read position to localStorage:", e);
            // Handle potential storage errors (e.g., quota exceeded)
        }
    } else {
        // Avoid saving invalid data
        console.warn("Attempted to save invalid last read position:", { bookId, chapter });
    }
}

/**
 * Retrieves the last read book and chapter from localStorage.
 * @returns {{bookId: string, chapter: number}|null} The last read position or null if not found/invalid.
 */
function getLastReadPosition() {
    try {
        const data = localStorage.getItem(LAST_READ_KEY);
        if (data) {
            const position = JSON.parse(data);
            // Validate the retrieved data
            if (position && typeof position.bookId === 'string' && typeof position.chapter === 'number' && !isNaN(position.chapter)) {
                console.log('Retrieved last read position:', position);
                return position;
            } else {
                // Clear invalid data from storage
                console.warn("Invalid data found in localStorage for lastReadPosition:", data);
                localStorage.removeItem(LAST_READ_KEY);
                return null;
            }
        }
    } catch (e) {
        // Handle potential JSON parsing errors or other issues
        console.error("Error retrieving last read position from localStorage:", e);
    }
    // Return null if no valid data is found
    return null;
}

function loadGenesis(bookId, chapter) {
    if (getLastReadPosition() === null) {
        getGenesis(bookId, chapter);
    } else {
        getGenesis(getLastReadPosition().bookId, getLastReadPosition().chapter);
    }
}
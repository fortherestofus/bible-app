// ... existing variable declarations (bookSelect, chapterSelect, bibleContent etc.) ...

// Assume bibleBooks is loaded from bible-data.js and available globally or imported
// Assume storage.js functions (saveLastReadPosition, getLastReadPosition, etc.) are available

document.addEventListener('DOMContentLoaded', () => {
    // Keep existing initializations
    populateBookSelect(); // Ensure books are loaded first
    initTheme();
    initHighlights();
    initContextMenu();
    initSplash(); // Make sure this hides the splash screen appropriately

    // Load initial or last read chapter *after* essential setup
    loadInitialChapter(); // New function call

    // Keep existing event listeners
    bookSelect.addEventListener('change', handleBookSelectChange);
    chapterSelect.addEventListener('change', handleChapterSelectChange); // We'll modify this handler
    themeToggle.addEventListener('click', toggleTheme);
    highlightsButton.addEventListener('click', toggleHighlightsPanel);
    closeHighlightsButton.addEventListener('click', toggleHighlightsPanel);
    bibleContent.addEventListener('mouseup', handleTextSelection);
    document.addEventListener('click', handleClickOutsideContextMenu);
    contextMenu.addEventListener('click', handleColorSelection);

    // Add any other initializations needed
});

/**
 * Loads the last read chapter from storage, or defaults to Genesis 1 on first load.
 */
async function loadInitialChapter() {
    const lastRead = getLastReadPosition(); // Use storage function
    const defaultBookId = 'GEN'; // Standard abbreviation for Genesis
    const defaultChapter = 1;

    let bookToLoad = defaultBookId;
    let chapterToLoad = defaultChapter;

    // Check if lastRead position is valid and exists in our bibleBooks data
    if (lastRead && bibleBooks[lastRead.bookId] && lastRead.chapter > 0 && lastRead.chapter <= bibleBooks[lastRead.bookId].chapters) {
        console.log('Loading last read:', lastRead);
        bookToLoad = lastRead.bookId;
        chapterToLoad = lastRead.chapter;
    } else {
        console.log('Loading default: Genesis 1');
        if (!bibleBooks[defaultBookId]) {
             console.error("Default book 'GEN' not found in bible-data.js. Cannot load default chapter.");
             displayError("Could not load default chapter. Book data missing.");
             return; // Stop if default book data is missing
        }
        // Optional: Save the default position immediately if you want it remembered even if the user doesn't navigate
        // saveLastReadPosition(defaultBookId, defaultChapter);
    }

    // Update dropdowns and load content
    try {
        bookSelect.value = bookToLoad;
        // Ensure chapter dropdown is populated for the selected book *before* setting its value
        await populateChapterSelect(bookToLoad); // Assuming this is async or handles timing
        chapterSelect.disabled = false; // Enable chapter select
        chapterSelect.value = chapterToLoad;
        await loadChapter(bookToLoad, chapterToLoad); // Load the actual content
    } catch (error) {
        console.error(`Error loading initial chapter (${bookToLoad} ${chapterToLoad}):`, error);
        displayError(`Failed to load ${bibleBooks[bookToLoad]?.name || 'chapter'}. Please try again.`);
    }
}


// Modify the handler for when the chapter selection changes
async function handleChapterSelectChange() {
    const selectedBook = bookSelect.value;
    const selectedChapter = chapterSelect.value;

    if (selectedBook && selectedChapter) {
        await loadChapter(selectedBook, selectedChapter);
        // Save the newly selected chapter as the last read position *after* loading
        saveLastReadPosition(selectedBook, selectedChapter); // Use storage function
    }
}

// Ensure loadChapter is robust (example structure)
async function loadChapter(bookId, chapter) {
    showLoadingIndicator(); // Show loading state

    try {
        // Replace with your actual function to fetch/get chapter content
        const content = await fetchChapterContent(bookId, chapter);
        // Replace with your function to format and display the content
        bibleContent.innerHTML = formatBibleContent(content, bookId, chapter);
        // Re-apply any highlights for this specific chapter
        applyExistingHighlights(bookId, chapter);
    } catch (error) {
        console.error(`Error loading chapter ${bookId} ${chapter}:`, error);
        displayError(`Failed to load ${bibleBooks[bookId]?.name || 'chapter'} ${chapter}. Please try again.`);
    } finally {
        // Hide loading indicator regardless of success or failure
        // hideLoadingIndicator(); // Implement this if you have one
    }
}

// Helper function to display loading state (example)
function showLoadingIndicator() {
     bibleContent.innerHTML = '<div class="loading-indicator"><p>Loading...</p></div>';
}

// Helper function to display errors in the content area (example)
function displayError(message) {
     bibleContent.innerHTML = `<p class="error-message">${message}</p>`;
}


// --- Make sure these functions exist and work as expected ---
// async function populateChapterSelect(bookId) { ... }
// async function fetchChapterContent(bookId, chapter) { ... }
// function formatBibleContent(content, bookId, chapter) { ... }
// function applyExistingHighlights(bookId, chapter) { ... }
// function populateBookSelect() { ... }
// function handleBookSelectChange() { ... } // Ensure this populates chapters and enables the select
// function initTheme() { ... }
// function initHighlights() { ... }
// function initContextMenu() { ... }
// function initSplash() { ... }
// function toggleTheme() { ... }
// function toggleHighlightsPanel() { ... }
// function handleTextSelection(event) { ... }
// function handleClickOutsideContextMenu(event) { ... }
// function handleColorSelection(event) { ... }

// ... rest of your existing app.js code ...
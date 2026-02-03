// DOM Elements
const elements = {
    readingView: document.getElementById('reading-view'),
    bibleContent: document.getElementById('bible-content'),
    navPill: document.getElementById('nav-pill'),
    currentRefDisplay: document.getElementById('current-ref-display'),
    // booksToggle removed
    themeToggle: document.getElementById('theme-toggle'),
    settingsToggle: document.getElementById('settings-toggle'), // Future use
    navModal: document.getElementById('nav-modal'),
    closeNavModal: document.getElementById('close-nav-modal'),
    booksList: document.getElementById('books-list'),
    chaptersGrid: document.getElementById('chapters-grid'),
    navTabs: document.querySelectorAll('.nav-tab'),
    contextMenu: document.getElementById('context-menu'),
    loadingState: document.querySelector('.loading-state'),
    readingHeader: document.getElementById('reading-header'),
    // navControls removed
    removeHighlightBtn: document.getElementById('remove-highlight'),
    copyTextBtn: document.getElementById('copy-text'),
    // Home & Nav
    homeView: document.getElementById('home-view'),
    bottomNav: document.querySelector('.bottom-nav'),
    navItems: document.querySelectorAll('.nav-item'),
    homeTabs: document.querySelectorAll('.home-tab'),
    tabContents: document.querySelectorAll('.tab-content'),
    dateDisplay: document.querySelector('.date-display')
};

// State
let state = {
    currentBook: 'Genesis',
    currentChapter: 1,
    bookData: null, // Will hold the list of books and chapter counts
    highlights: [],
    selectedVerses: new Set(), // Store verse numbers as strings
    selection: null, // { highlightId: ... } or null
    isBookListLoaded: false,
    currentView: 'bible' // 'home' or 'bible'
};

// API Constants
const API_KEY = 'e5203414570bf9213090038fd1d0acb0';
const BIBLE_ID = '06125adad2d5898a-01'; // NET Bible (or ASV/KJV if NET unavailable via this specific ID, strictly speaking ID 06125... is ASV in some docs, but we'll use what worked)

// Initialize
async function init() {
    loadTheme();
    loadHighlights();
    setupEventListeners();

    // Restore position
    const savedPos = BibleStorage.getPosition();
    if (savedPos && savedPos.book) {
        state.currentBook = savedPos.book;
        state.currentChapter = parseInt(savedPos.chapter) || 1;
    }

    // Load Initial Content
    await fetchBooks(); // We need book data for navigation
    loadChapter(state.currentBook, state.currentChapter);
}

document.addEventListener('DOMContentLoaded', init);

// --- View & Navigation Logic ---

function switchView(viewName) {
    state.currentView = viewName;

    // Update Bottom Nav UI
    elements.navItems.forEach(item => {
        if (item.dataset.view === viewName) item.classList.add('active');
        else item.classList.remove('active');
    });

    // Switch Views
    if (viewName === 'home') {
        elements.readingView.classList.add('hidden');
        elements.homeView.classList.remove('hidden');
        updateHomeDate();
    } else if (viewName === 'bible') {
        elements.homeView.classList.add('hidden');
        elements.readingView.classList.remove('hidden');
    }
}

function switchHomeTab(tabName) {
    // Update Tab UI
    elements.homeTabs.forEach(t => {
        if (t.dataset.homeTab === tabName) t.classList.add('active');
        else t.classList.remove('active');
    });

    // Show Content
    elements.tabContents.forEach(c => {
        if (c.id === `tab-${tabName}`) c.classList.remove('hidden'); // e.g. tab-today
        else c.classList.add('hidden');
    });

    if (tabName === 'bookmarks') {
        loadBookmarks();
    }
}

function updateHomeDate() {
    if (!elements.dateDisplay) return;
    const now = new Date();
    const options = { weekday: 'long', month: 'short', day: 'numeric' };
    elements.dateDisplay.textContent = now.toLocaleDateString('en-US', options);
}

function loadBookmarks() {
    const list = document.getElementById('bookmarks-list');
    if (!list) return;

    // Group highlights by bookmark/verse
    // We already have state.highlights
    // Simple list for now

    if (state.highlights.length === 0) {
        document.querySelector('.empty-state').classList.remove('hidden');
        list.innerHTML = '';
        return;
    }

    document.querySelector('.empty-state').classList.add('hidden');
    list.innerHTML = '';

    // Sort by timestamp desc
    const sorted = [...state.highlights].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    sorted.forEach(hl => {
        const item = document.createElement('div');
        item.className = 'bookmark-item';
        item.style.padding = '16px';
        item.style.borderBottom = '1px solid var(--divider)';
        item.style.cursor = 'pointer';

        item.innerHTML = `
            <div style="font-weight:600; font-family:'Merriweather'; margin-bottom:4px;">${hl.book} ${hl.chapter}</div>
            <div style="font-size:14px; color:var(--ink-secondary);">${hl.text}</div>
        `;

        item.addEventListener('click', () => {
            // Navigate to this highlight
            if (hl.book !== state.currentBook || hl.chapter !== state.currentChapter) {
                state.currentBook = hl.book;
                state.currentChapter = hl.chapter;
                loadChapter(state.currentBook, state.currentChapter);
            }
            switchView('bible');
        });

        list.appendChild(item);
    });
}

// =========================================
// Data & API
// =========================================

async function fetchBooks() {
    try {
        // Try getting from cache/window first if simple
        // For robustness, let's fetch from API to get accurate IDs and names
        const response = await fetch(`https://api.scripture.api.bible/v1/bibles/${BIBLE_ID}/books`, {
            headers: { 'api-key': API_KEY }
        });
        const data = await response.json();
        if (data.data) {
            state.bookData = data.data.map(b => ({
                id: b.id,
                name: b.name,
                chapters: 50 // Default fallback, we will fetch specific counts or rely on static data if needed.
                // Optimally we'd use bible-data.js for chapter counts to avoid N+1 requests
            }));

            // Merge chapter counts from local static data if available for speed
            if (window.bibleData) {
                state.bookData.forEach(b => {
                    const staticData = window.bibleData[b.name] || window.bibleData[b.id];
                    if (staticData) {
                        b.chapters = staticData.chapters;
                    }
                });
            }
        }
    } catch (e) {
        console.error("Failed to fetch books", e);
        // Fallback to window.bibleData
        state.bookData = Object.keys(window.bibleData).map(k => ({
            id: window.bibleData[k].id || k,
            name: k,
            chapters: window.bibleData[k].chapters
        }));
    }
}

async function loadChapter(bookName, chapterNum) {
    // Show Loading
    elements.bibleContent.innerHTML = '';
    elements.bibleContent.appendChild(elements.loadingState.cloneNode(true));

    // Update State & UI
    state.currentBook = bookName;
    state.currentChapter = parseInt(chapterNum);
    elements.currentRefDisplay.textContent = `${bookName} ${chapterNum}`;
    BibleStorage.savePosition(bookName, chapterNum);

    try {
        const bookObj = state.bookData.find(b => b.name === bookName || b.id === bookName);
        const bookId = bookObj ? bookObj.id : bookName;

        // Check Cache
        const cached = BibleStorage.getCachedChapter(bookName, chapterNum);
        let content = '';

        if (cached) {
            content = cached.content;
        } else {
            const response = await fetch(`https://api.scripture.api.bible/v1/bibles/${BIBLE_ID}/passages/${bookId}.${chapterNum}`, {
                headers: { 'api-key': API_KEY }
            });
            const data = await response.json();
            if (!data.data) throw new Error("No data");
            content = data.data.content;
            BibleStorage.cacheChapter(bookName, chapterNum, content);
        }

        renderContent(content, bookName, chapterNum);

        // Show/Hide Nav Controls based on position (simple logic)
        // elements.navControls.classList.add('visible'); // Removed floating nav

    } catch (error) {
        elements.bibleContent.innerHTML = `<div class="error-state">
            <p>Could not load content.</p>
            <button onclick="location.reload()" class="nav-pill" style="margin:20px auto">Retry</button>
        </div>`;
        console.error(error);
    }
}

function renderContent(htmlContent, book, chapter) {
    elements.bibleContent.innerHTML = '';

    // Create passage header
    const header = document.createElement('h2');
    header.className = 'passage-header';
    header.textContent = `${book} ${chapter}`;
    elements.bibleContent.appendChild(header);

    // Process HTML
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlContent;

    // Enhance Verse Numbers for Interaction
    // API.Bible usually uses <span data-number="1" class="v">1</span>
    const verseNums = tempDiv.querySelectorAll('span[data-number], span.v');
    verseNums.forEach(span => {
        span.classList.add('verse-number');
        // Ensure data-number is set if missing (parsing text content)
        if (!span.dataset.number) {
            span.dataset.number = span.textContent.trim();
        }
    });

    elements.bibleContent.appendChild(tempDiv);

    // Apply Highlights
    applyHighlights(book, chapter);
}

function changeChapter(delta) {
    const currentBookObj = state.bookData.find(b => b.name === state.currentBook);
    if (!currentBookObj) return;

    let newChapter = state.currentChapter + delta;
    let newBook = state.currentBook;

    if (newChapter > currentBookObj.chapters) {
        // Next book?
        const currentIdx = state.bookData.findIndex(b => b.name === state.currentBook);
        if (currentIdx < state.bookData.length - 1) {
            newBook = state.bookData[currentIdx + 1].name;
            newChapter = 1;
        } else {
            return; // End of Bible
        }
    } else if (newChapter < 1) {
        // Prev book?
        const currentIdx = state.bookData.findIndex(b => b.name === state.currentBook);
        if (currentIdx > 0) {
            const prevBook = state.bookData[currentIdx - 1];
            newBook = prevBook.name;
            newChapter = prevBook.chapters;
        } else {
            return; // Start of Bible
        }
    }

    loadChapter(newBook, newChapter);
}

// =========================================
// UI Logic: Navigation & Modals
// =========================================

function setupEventListeners() {
    // Toggles
    // elements.booksToggle.addEventListener('click', openNavModal); // Removed
    elements.navPill.addEventListener('click', openNavModal);
    elements.closeNavModal.addEventListener('click', closeNavModal);
    elements.themeToggle.addEventListener('click', toggleTheme);

    // Header Auto-Hide
    let lastScrollY = window.scrollY;
    window.addEventListener('scroll', () => {
        if (state.currentView !== 'bible') return;

        const currentScrollY = window.scrollY;
        // Threshold of 10px to avoid jitter
        if (Math.abs(currentScrollY - lastScrollY) < 10) return;

        if (currentScrollY > lastScrollY && currentScrollY > 60) {
            // Scrolling Down
            elements.readingHeader.classList.add('hidden-header');
        } else {
            // Scrolling Up
            elements.readingHeader.classList.remove('hidden-header');
        }
        lastScrollY = currentScrollY;
    }, { passive: true });

    // Nav Controls (Removed from UI but keeping function if needed later?)
    // elements.prevChapterBtn.addEventListener('click', (e) => { e.stopPropagation(); changeChapter(-1); });
    // elements.nextChapterBtn.addEventListener('click', (e) => { e.stopPropagation(); changeChapter(1); });

    // Tabs
    elements.navTabs.forEach(tab => {
        tab.addEventListener('click', () => switchNavTab(tab.dataset.tab));
    });

    // Highlighting - Verse Click Interaction
    // We delegate click events on bibleContent to handle verse numbers/text
    elements.bibleContent.addEventListener('click', handleBibleContentClick);

    // Context Menu
    document.querySelectorAll('.color-option').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            addHighlight(btn.dataset.color);
        });
    });

    elements.removeHighlightBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeHighlight();
    });

    elements.copyTextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        copyToClipboard();
    });

    // Bottom Nav Switching
    elements.navItems.forEach(item => {
        item.addEventListener('click', () => {
            const view = item.dataset.view;
            if (view === 'home' || view === 'bible') {
                switchView(view);
            }
            // Plans/Discover placeholders
        });
    });

    // Home Tabs Switching
    elements.homeTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.homeTab;
            switchHomeTab(target);
        });
    });

    // Close things when clicking outside
    document.addEventListener('click', (e) => {
        if (!elements.contextMenu.contains(e.target) && !elements.contextMenu.classList.contains('hidden')) {
            // Note: Clicks inside bibleContent are handled by handleBibleContentClick
            // If we clicked elsewhere, close menu
            if (!elements.bibleContent.contains(e.target)) {
                hideContextMenu();
            }
        }
    });
}

function handleBibleContentClick(e) {
    // 1. Check for existing highlight click (Edit Mode) via bubbling
    const existingHighlight = e.target.closest('.highlighted');
    if (existingHighlight) {
        handleHighlightClick(e);
        return; // Don't toggle selection if clicking an existing highlight to edit
    }

    // 2. Determine Verse Number from Click
    let target = e.target;
    let verseNumber = null;
    let verseSpan = null;

    // A. Clicked Number directly
    if (target.dataset.number) {
        verseNumber = target.dataset.number;
        verseSpan = target;
    }
    // B. Clicked Text -> Find preceding verse number
    else {
        // Robust strategy:
        // 1. Get all verse numbers.
        // 2. Find the one that is physically consistent with the clicked target.
        // Since text flows [Number] [Text] [Number] [Text]...
        // We find the last number that PRECEDES the target in document order.

        const verses = Array.from(elements.bibleContent.querySelectorAll('[data-number]'));

        // Binary search or linear scan (linear is fine for <200 items)
        let bestMatch = null;
        for (let i = 0; i < verses.length; i++) {
            const v = verses[i];
            const position = v.compareDocumentPosition(target);

            // If v precedes target (DOCUMENT_POSITION_FOLLOWING bit set on return value)
            if (position & Node.DOCUMENT_POSITION_FOLLOWING) {
                bestMatch = v;
            } else if (position & Node.DOCUMENT_POSITION_PRECEDING) {
                // v follows target, so we've passed the potential match
                break;
            }
        }

        if (bestMatch) {
            verseNumber = bestMatch.dataset.number;
            verseSpan = bestMatch;
        }
    }

    if (verseNumber) {
        // If clicking text, make sure we aren't clicking whitespace between verses (rare but possible)
        // But generally, mapping to the preceding number is correct for this layout.
        toggleVerseSelection(verseNumber, verseSpan);
    }
}

// =========================================
// Unified Selection & Highlighting (Robust)
// =========================================

function toggleVerseSelection(verseNum, startSpan) {
    // Initialize Set if needed (Use Set for simple storage of unique verse numbers)
    if (!state.selectedVerses) {
        state.selectedVerses = new Set();
    }

    if (state.selectedVerses.has(verseNum)) {
        state.selectedVerses.delete(verseNum);
    } else {
        state.selectedVerses.add(verseNum);
    }

    // Re-render text overlays (highlights + selections)
    applyHighlights(state.currentBook, state.currentChapter);

    // Update Context Menu
    if (state.selectedVerses.size > 0) {
        // Find the most recently added or just the first selected verse to position menu
        // Since we only store verseNums, we can't easily get the element unless we query.
        // Let's use the startSpan passed in if available, or query for the verseNum.
        let anchorEl = startSpan;
        if (!anchorEl || !document.body.contains(anchorEl)) {
            anchorEl = elements.bibleContent.querySelector(`[data-number="${verseNum}"]`);
        }

        if (anchorEl) {
            const rect = anchorEl.getBoundingClientRect();
            // Position menu below the verse number, centered
            showContextMenu(rect.left, rect.bottom + 5);
        }
    } else {
        hideContextMenu();
    }
}

function clearVerseSelections() {
    if (state.selectedVerses) {
        state.selectedVerses.clear();
        applyHighlights(state.currentBook, state.currentChapter);
    }
}

function openNavModal() {
    elements.navModal.classList.remove('hidden');
    requestAnimationFrame(() => {
        elements.navModal.classList.add('active');
    });

    if (!state.isBookListLoaded) {
        renderBooksList();
        state.isBookListLoaded = true;
    }

    switchNavTab('books');
}

function closeNavModal() {
    elements.navModal.classList.remove('active');
    setTimeout(() => {
        elements.navModal.classList.add('hidden');
    }, 300);
}

function switchNavTab(tabName) {
    elements.navTabs.forEach(t => {
        if (t.dataset.tab === tabName) t.classList.add('active');
        else t.classList.remove('active');
    });

    if (tabName === 'books') {
        elements.booksList.classList.remove('hidden');
        elements.booksList.classList.add('active');
        elements.chaptersGrid.classList.add('hidden');
        elements.chaptersGrid.classList.remove('active');
    } else {
        elements.booksList.classList.add('hidden');
        elements.booksList.classList.remove('active');
        elements.chaptersGrid.classList.remove('hidden');
        elements.chaptersGrid.classList.add('active');
        renderChaptersGrid(state.currentBook);
    }
}

function renderBooksList() {
    elements.booksList.innerHTML = '';
    state.bookData.forEach(book => {
        const item = document.createElement('div');
        item.className = 'book-item';
        item.textContent = book.name;
        item.onclick = () => {
            state.currentBook = book.name;
            renderChaptersGrid(book.name);
            switchNavTab('chapters');
        };
        elements.booksList.appendChild(item);
    });
}

function renderChaptersGrid(bookName) {
    elements.chaptersGrid.innerHTML = '';
    const book = state.bookData.find(b => b.name === bookName);
    const count = book ? book.chapters : 50;

    for (let i = 1; i <= count; i++) {
        const item = document.createElement('div');
        item.className = 'chapter-item';
        if (i === state.currentChapter && state.currentBook === bookName) {
            item.classList.add('active');
        }
        item.textContent = i;
        item.onclick = () => {
            loadChapter(bookName, i);
            closeNavModal();
        };
        elements.chaptersGrid.appendChild(item);
    }
}

function toggleTheme() {
    const isLight = document.body.classList.contains('light-theme');
    if (isLight) {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        BibleStorage.saveTheme('dark');
        elements.themeToggle.querySelector('span').textContent = 'light_mode';
    } else {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        BibleStorage.saveTheme('light');
        elements.themeToggle.querySelector('span').textContent = 'dark_mode';
    }
}

function loadTheme() {
    const t = BibleStorage.getTheme();
    if (t === 'dark') {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        elements.themeToggle.querySelector('span').textContent = 'light_mode';
    }
}

function loadHighlights() {
    state.highlights = BibleStorage.getHighlights() || [];
}

function showContextMenu(x, y) {
    const menuWidth = 260;
    if (x + menuWidth > window.innerWidth) x = window.innerWidth - menuWidth - 20;
    if (x < 10) x = 10;

    elements.contextMenu.style.left = `${x}px`;
    elements.contextMenu.style.top = `${y}px`;
    elements.contextMenu.classList.remove('hidden');

    // Manage visibility of buttons based on state
    // Always show coloring options.
    // Show 'Remove' if we are in Edit Mode OR if we have selections that are highlighted?
    // User wants ability to remove highlight from Verse Selection too.
    // We can assume if Selection > 0, we can show Remove (it will remove overlapping).
    // Show Copy always.

    elements.removeHighlightBtn.style.display = 'flex'; // Always allowed now per user request
    elements.copyTextBtn.style.display = 'flex';
}

function hideContextMenu() {
    elements.contextMenu.classList.add('hidden');
    // Don't clear selections here automatically, usually wait for specific action or click-off
    // But per typical behavior, clicking off should clear.
}

// Consolidated Highlight Handler
function handleHighlightClick(e) {
    const highlightedEl = e.target.closest('.highlighted');
    if (highlightedEl) {
        const hlId = highlightedEl.dataset.id;
        state.selection = { highlightId: hlId }; // Mark for potential edit

        // Also add this verse to selectedVerses so we can "Select to Remove" or "Select to Change"
        // Find which verse this highlight belongs to.
        // highlight object has book/chapter/start/end.
        // It's easier to just use the UI context menu for the specific highlight first.

        const rect = highlightedEl.getBoundingClientRect();
        showContextMenu(rect.left, rect.bottom + 10);
        elements.removeHighlightBtn.style.display = 'flex';
    }
}

function addHighlight(color) {
    // Strategy: Apply to ALL selected verses.
    // AND Replace any existing highlights for those verses.

    // 1. Handle single Edit Mode (if exclusively editing a highlight via click)
    if (state.selection && state.selection.highlightId && state.selectedVerses.size === 0) {
        const hl = state.highlights.find(h => h.id == state.selection.highlightId);
        if (hl) {
            hl.color = color;
            BibleStorage.saveHighlights(state.highlights);
            applyHighlights(state.currentBook, state.currentChapter);
            hideContextMenu();
        }
        return;
    }

    if (!state.selectedVerses || state.selectedVerses.size === 0) return;

    // 2. Multi-Verse Highlight Application
    const versesToHighlight = Array.from(state.selectedVerses);

    // First, REMOVE existing highlights that overlap with these verses to prevent stacking
    // Optimization: Filter out highlights that are within the ranges of these verses.
    // Simpler: Remove all highlights for these specific verses if we can identify them?
    // Or just look at the highlights array and filter out any that 'belong' to these verses?
    // Since highlights store offsets, we'd need to check intersections.

    // Robust approach: For each selected verse, find its range, and remove any highlight intersecting that range.
    versesToHighlight.forEach(vNum => {
        const range = getVerseRange(vNum);
        if (!range) return;

        // Remove overlapping
        state.highlights = state.highlights.filter(h => {
            // Keep if: highlight end <= verse start OR highlight start >= verse end
            // Or different book/chapter
            if (h.book !== state.currentBook || h.chapter !== state.currentChapter) return true;

            const distinct = (h.end <= range.start || h.start >= range.end);
            return distinct;
        });

        // Add new
        state.highlights.push({
            id: Date.now() + Math.random(),
            book: state.currentBook,
            chapter: state.currentChapter,
            start: range.start,
            end: range.end,
            text: 'VERSE ' + vNum,
            color: color,
            timestamp: new Date().toISOString()
        });
    });

    BibleStorage.saveHighlights(state.highlights);
    state.selectedVerses.clear();
    state.selection = null; // Clear edit selection too
    applyHighlights(state.currentBook, state.currentChapter);
    hideContextMenu();
}

function removeHighlight() {
    // 1. Remove specific highlight (Edit Mode)
    if (state.selection && state.selection.highlightId) {
        state.highlights = state.highlights.filter(h => h.id != state.selection.highlightId);
    }

    // 2. Remove highlights from Selected Verses (Bulk Remove)
    if (state.selectedVerses && state.selectedVerses.size > 0) {
        const versesToRemove = Array.from(state.selectedVerses);
        versesToRemove.forEach(vNum => {
            const range = getVerseRange(vNum);
            if (!range) return;
            state.highlights = state.highlights.filter(h => {
                if (h.book !== state.currentBook || h.chapter !== state.currentChapter) return true;
                const distinct = (h.end <= range.start || h.start >= range.end);
                return distinct;
            });
        });
        state.selectedVerses.clear();
    }

    BibleStorage.saveHighlights(state.highlights);
    state.selection = null;
    applyHighlights(state.currentBook, state.currentChapter);
    hideContextMenu();
}

function copyToClipboard() {
    let textToCopy = "";
    let reference = "";

    const versesToCopy = [];

    // 1. If currently in "Edit Mode" (single highlight clicked)
    if (state.selection && state.selection.highlightId) {
        const h = state.highlights.find(x => x.id == state.selection.highlightId);
        if (h) {
            // We need to parse the text or find the range again.
            // Stored highlight has 'text' but it might be just "VERSE X".
            // Let's get actual text from DOM.
            // Or rely on Selected Verses if we populated it?
            // In handleHighlightClick we didn't fully populate selectedVerses map...
            // Let's try to identify the verse number from the highlight or surrounding.
            // Actually, simplest is: if highlight object has text content? 
            // Currently getting 'VERSE X'.
            // We need real text.
            // Let's assume user selected via Verse Selection (which populates selectedVerses).
        }
    }

    // 2. Use selectedVerses
    if (state.selectedVerses && state.selectedVerses.size > 0) {
        const sortedVerses = Array.from(state.selectedVerses).sort((a, b) => parseInt(a) - parseInt(b));

        sortedVerses.forEach(vNum => {
            // Get text from DOM
            const range = getVerseRange(vNum);
            if (range) {
                // Clone range to get text
                // Wait, getVerseRange returns offsets.
                // Need to extract text from those offsets.
                // This is expensive. 
                // Simpler: Find the `startSpan` (verse number) and iterate text siblings until next verse.
                const allVerses = Array.from(elements.bibleContent.querySelectorAll('[data-number]'));
                const vSpan = allVerses.find(v => v.dataset.number === vNum);
                if (vSpan) {
                    let vText = "";
                    let sib = vSpan.nextSibling;
                    while (sib) {
                        if (sib.nodeType === 3) vText += sib.textContent; // Text
                        else if (sib.dataset && sib.dataset.number) break; // Next verse
                        else if (sib.nodeType === 1) vText += sib.textContent; // Other elements (red letter etc)

                        sib = sib.nextSibling;
                    }

                    // Clean up text
                    vText = vText.replace(/\s+/g, ' ').trim();
                    if (textToCopy) textToCopy += "\n";
                    textToCopy += `[${vNum}] ${vText}`;
                }
            }
        });

        // Format Reference
        if (sortedVerses.length > 0) {
            const vRange = (sortedVerses.length > 1)
                ? `${sortedVerses[0]}-${sortedVerses[sortedVerses.length - 1]}`
                : sortedVerses[0];
            reference = `${state.currentBook} ${state.currentChapter}:${vRange}`;
        }
    }

    if (textToCopy) {
        const fullText = `${textToCopy}\n\n${reference}`;
        navigator.clipboard.writeText(fullText).then(() => {
            // Optional: Show "Copied" toast
            console.log("Copied:", fullText);
            hideContextMenu();
        }).catch(err => {
            console.error('Failed to copy text: ', err);
        });
    }
}

// Core Rendering Logic
function getVerseRange(verseNum) {
    // Finds global start/end offsets for a verse
    const allVerses = Array.from(elements.bibleContent.querySelectorAll('[data-number]'));
    const startSpan = allVerses.find(v => v.dataset.number === verseNum);
    if (!startSpan) return null;

    const walker = document.createTreeWalker(elements.bibleContent, NodeFilter.SHOW_TEXT, null, false);
    let currentOffset = 0;
    let startFound = false;
    let start = -1;
    let end = -1;

    let node;
    while (node = walker.nextNode()) {
        const len = node.length;

        // Logic:
        // We want to capture text that belongs to the verse.
        // The verse starts immediately AFTER the startSpan (verse number).
        // If the text node is INSIDE the startSpan, it's the verse number itself -> SKIP (or include if user wants, but usually we skip underlining number).
        // Let's SKIP the number itself for cleaner aesthetics.

        const isInsideStartSpan = startSpan.contains(node);

        // Check if we are past the startSpan
        // If we are NOT inside startSpan, AND startSpan precedes node -> We are in verse text.
        const isAfterStartSpan = (startSpan.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);

        if (!startFound) {
            if (isAfterStartSpan && !isInsideStartSpan) {
                startFound = true;
                start = currentOffset;
            }
        }

        if (startFound) {
            // Check boundaries for Next Verse
            const idx = allVerses.indexOf(startSpan);
            const nextSpan = (idx < allVerses.length - 1) ? allVerses[idx + 1] : null;

            if (nextSpan) {
                // If we hit the next verse number (inside or after)
                if (nextSpan.contains(node) || (nextSpan.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) {
                    end = currentOffset;
                    return { start, end };
                }
            }
        }

        currentOffset += len;
    }

    if (startFound && end === -1) return { start, end: currentOffset };
    return null;
}

function getVerseOverlays(book, chapter) {
    // Returns array of {start, end, type: 'highlight'|'selection', color?}
    const overlays = [];

    // 1. Existing Highlights
    const currentHighlights = state.highlights.filter(h => h.book === book && h.chapter === chapter);
    currentHighlights.forEach(h => {
        overlays.push({ start: h.start, end: h.end, type: 'highlight', color: h.color, id: h.id });
    });

    // 2. Active Selections
    if (state.selectedVerses) {
        state.selectedVerses.forEach(vNum => {
            const range = getVerseRange(vNum);
            if (range) {
                overlays.push({ start: range.start, end: range.end, type: 'selection' });
            }
        });
    }

    return overlays;
}

function applyHighlights(book, chapter) {
    // 1. Flatten DOM (Remove existing spans)
    const spans = elements.bibleContent.querySelectorAll('.highlighted, .verse-selected');
    spans.forEach(span => {
        const parent = span.parentNode;
        while (span.firstChild) parent.insertBefore(span.firstChild, span);
        parent.removeChild(span);
        parent.normalize();
    });

    // 2. Get overlays to apply
    let overlays = getVerseOverlays(book, chapter);
    if (overlays.length === 0) return;

    // Sort by start desc
    overlays.sort((a, b) => b.start - a.start);

    // 3. Map Text Nodes
    const walker = document.createTreeWalker(elements.bibleContent, NodeFilter.SHOW_TEXT, null, false);
    let node;
    let currentGlobalOffset = 0;
    const textNodes = [];
    while ((node = walker.nextNode())) {
        textNodes.push({ node: node, start: currentGlobalOffset, end: currentGlobalOffset + node.length });
        currentGlobalOffset += node.length;
    }

    // 4. Apply Overlays
    overlays.forEach(overlay => {
        // Find relevant nodes
        const affected = textNodes.filter(tn => (overlay.start < tn.end && overlay.end > tn.start));
        if (affected.length === 0) return;

        // Wrap
        const nodesToWrap = [];

        // Calculate ranges inside nodes
        affected.forEach(tn => {
            const s = Math.max(tn.start, overlay.start) - tn.start;
            const e = Math.min(tn.end, overlay.end) - tn.start;
            if (e > s) {
                nodesToWrap.push({ node: tn.node, start: s, end: e });
            }
        });

        nodesToWrap.forEach(segment => {
            try {
                const r = document.createRange();
                r.setStart(segment.node, segment.start);
                r.setEnd(segment.node, segment.end);

                const span = document.createElement('span');
                if (overlay.type === 'highlight') {
                    span.className = 'highlighted';
                    span.style.backgroundColor = overlay.color;
                    span.dataset.id = overlay.id;
                } else {
                    span.className = 'verse-selected';
                }

                r.surroundContents(span);
            } catch (e) {
                console.warn("Overlay wrap error", e);
            }
        });
    });
}
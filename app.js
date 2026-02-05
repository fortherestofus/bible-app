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

// Mock Quotes Data
const quotes = [
    { text: "He is no fool who gives what he cannot keep to gain what he cannot lose.", author: "Jim Elliot" },
    { text: "Faith does not eliminate questions. But faith knows where to take them.", author: "Elisabeth Elliot" },
    { text: "God never said that the journey would be easy, but He did say that the arrival would be worthwhile.", author: "Max Lucado" },
    { text: "The will of God will not take you where the grace of God will not protect you.", author: "Billy Graham" },
    { text: "True humility is not thinking less of yourself; it is thinking of yourself less.", author: "C.S. Lewis" },
    { text: "Darkness cannot drive out darkness: only light can do that. Hate cannot drive out hate: only love can do that.", author: "Martin Luther King Jr." },
    { text: "Aim at heaven and you will get earth thrown in. Aim at earth and you get neither.", author: "C.S. Lewis" }
];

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
    loadHomeContent();
    updateHomeDate(); // Ensure date is fresh

    // Hide Splash Screen (After delay for branding)

    // Hide Splash Screen (After delay for branding)
    setTimeout(() => {
        const splash = document.getElementById('splash-screen');
        if (splash) {
            splash.classList.add('hidden');
            // Optional: Remove from DOM after transition
            setTimeout(() => splash.remove(), 800); 
        }
    }, 2500);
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
             navigateToHighlight(hl);
        });

        list.appendChild(item);
    });
}

function navigateToHighlight(hl) {
    if (hl.book !== state.currentBook || hl.chapter !== state.currentChapter) {
        state.currentBook = hl.book;
        state.currentChapter = hl.chapter;
        loadChapter(state.currentBook, state.currentChapter);
    }
    switchView('bible');
}

function loadHomeContent() {
    // 1. Random Quote
    const quoteContainer = document.getElementById('daily-quote-container');
    if (quoteContainer) {
        const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
        quoteContainer.innerHTML = `
            <p class="quote-text">"${randomQuote.text}"</p>
            <span class="quote-author">${randomQuote.author}</span>
        `;
    }

    // 2. Recent Highlights (Mini List)
    const hlList = document.getElementById('home-highlights-list');
    if (hlList && state.highlights.length > 0) {
        hlList.innerHTML = '';
        // Take top 3 most recent
        const recent = [...state.highlights]
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 3);
        
        recent.forEach(hl => {
            const card = document.createElement('div');
            card.className = 'highlight-mini-card';
            card.onclick = () => navigateToHighlight(hl);
            card.innerHTML = `
                <div class="highlight-ref">${hl.book} ${hl.chapter}</div>
                <div class="highlight-snippet">${hl.text}</div>
            `;
            hlList.appendChild(card);
        });
    } else if (hlList) {
         hlList.innerHTML = `
             <div class="empty-state" style="padding: 20px;">
                <p style="font-size: 13px;">No highlights yet. Start reading!</p>
            </div>
         `;
    }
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
    if (!state.selectedVerses || state.selectedVerses.size === 0) return;

    const verses = Array.from(state.selectedVerses).sort((a,b) => parseInt(a) - parseInt(b));
    let fullText = `${state.currentBook} ${state.currentChapter}\n`;
    
    verses.forEach(vNum => {
         const range = getVerseRange(vNum);
         if (range) {
             fullText += `[${vNum}] ${range.text}\n`;
         }
    });

    navigator.clipboard.writeText(fullText).then(() => {
        alert("Verses copied to clipboard!");
        state.selectedVerses.clear();
        applyHighlights(state.currentBook, state.currentChapter);
        hideContextMenu();
    });
}

function getVerseRange(vNum) {
    const verseNumEl = elements.bibleContent.querySelector(`[data-number="${vNum}"]`);
    if (!verseNumEl) return null;

    // API.Bible HTML structure:
    // The text for verse N is everything until the next verse number (or end of container)
    // We can simulate this by getting all text nodes until the next .verse-number

    let text = "";
    let curr = verseNumEl.nextSibling;
    while(curr && ! (curr.nodeType === 1 && curr.classList.contains('verse-number'))) {
        text += curr.textContent;
        curr = curr.nextSibling;
    }

    // Offset in current passage (very simple/hacky for now, better to use character offsets if available)
    // But since we just need to identify the verse, this is okay for mock/simple implementation.
    return {
        start: vNum, // Use verse number as logical index
        end: vNum,
        text: text.trim()
    };
}

function applyHighlights(book, chapter) {
    // 1. Clear UI Selections first (The dotted underlines)
    const elementsToClear = elements.bibleContent.querySelectorAll('.verse-selected, .selected');
    elementsToClear.forEach(el => {
        el.classList.remove('verse-selected', 'selected');
        el.style.textDecoration = 'none';
    });

    // 2. Clear Existing Highlight Wrappers
    // To re-render highlights cleanly, we might need to strip existing wrappers if we use them.
    // However, for this version, we will dynamically apply styles to the existing DOM.

    // 3. Apply Saved Highlights
    const currentHighlights = state.highlights.filter(h => h.book === book && h.chapter === chapter);
    currentHighlights.forEach(hl => {
        // hl.start is the verse number in our simplified logic
        const target = elements.bibleContent.querySelector(`[data-number="${hl.start}"]`);
        if (target) {
            // Apply background to the following text nodes
            // Simplified: Highlight the verse number itself and the container?
            // Better: Find the text following the number.
            
            // For now, let's wrap the verse text or just set background on the parent?
            // API.Bible usually has things in <p> tags.
            // Let's just color the verse number and next sibling for now.
            target.style.backgroundColor = hl.color;
            target.classList.add('highlighted');
            target.dataset.id = hl.id;
        }
    });

    // 4. Apply Current Selection Visuals
    if (state.selectedVerses) {
        state.selectedVerses.forEach(vNum => {
            const el = elements.bibleContent.querySelector(`[data-number="${vNum}"]`);
            if (el) {
                el.classList.add('verse-selected');
                el.style.textDecoration = 'underline dotted var(--text-primary) 2px';
                el.style.textUnderlineOffset = '4px';
            }
        });
    }
}

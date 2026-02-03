// Local Storage Utility for Bible App

const BibleStorage = {
    // Keys for localStorage
    KEYS: {
        HIGHLIGHTS: 'bibleHighlights',
        THEME: 'bibleAppTheme',
        LAST_POSITION: 'bibleLastPosition',
        OFFLINE_CHAPTERS: 'bibleOfflineChapters'
    },
    
    // Save highlights to localStorage
    saveHighlights: function(highlights) {
        try {
            localStorage.setItem(this.KEYS.HIGHLIGHTS, JSON.stringify(highlights));
            return true;
        } catch (error) {
            console.error('Error saving highlights:', error);
            return false;
        }
    },
    
    // Get highlights from localStorage
    getHighlights: function() {
        try {
            const highlights = localStorage.getItem(this.KEYS.HIGHLIGHTS);
            return highlights ? JSON.parse(highlights) : [];
        } catch (error) {
            console.error('Error getting highlights:', error);
            return [];
        }
    },
    
    // Save theme preference
    saveTheme: function(isDark) {
        localStorage.setItem(this.KEYS.THEME, isDark ? 'dark' : 'light');
    },
    
    // Get theme preference
    getTheme: function() {
        return localStorage.getItem(this.KEYS.THEME) || 'light';
    },
    
    // Save last reading position
    savePosition: function(book, chapter) {
        localStorage.setItem(this.KEYS.LAST_POSITION, JSON.stringify({ book, chapter }));
    },
    
    // Get last reading position
    getPosition: function() {
        const position = localStorage.getItem(this.KEYS.LAST_POSITION);
        return position ? JSON.parse(position) : null;
    },
    
    // Cache chapter content for offline use
    cacheChapter: function(book, chapter, content) {
        try {
            const key = `${book}.${chapter}`;
            const offlineChapters = this.getCachedChapters();
            offlineChapters[key] = {
                content: content,
                timestamp: new Date().toISOString()
            };
            localStorage.setItem(this.KEYS.OFFLINE_CHAPTERS, JSON.stringify(offlineChapters));
            return true;
        } catch (error) {
            console.error('Error caching chapter:', error);
            return false;
        }
    },
    
    // Get cached chapter content
    getCachedChapter: function(book, chapter) {
        const offlineChapters = this.getCachedChapters();
        const key = `${book}.${chapter}`;
        return offlineChapters[key] || null;
    },
    
    // Get all cached chapters
    getCachedChapters: function() {
        try {
            const chapters = localStorage.getItem(this.KEYS.OFFLINE_CHAPTERS);
            return chapters ? JSON.parse(chapters) : {};
        } catch (error) {
            console.error('Error getting cached chapters:', error);
            return {};
        }
    },
    
    // Clear all cached data
    clearCache: function() {
        localStorage.removeItem(this.KEYS.OFFLINE_CHAPTERS);
    }
};
/**
 * LocalStorage Manager for learning progress and settings
 */
const Storage = {
    KEYS: {
        THEME: 'forklift_theme',
        PROGRESS: 'forklift_progress',
        MOCK_HISTORY: 'forklift_mock_history'
    },

    /**
     * Get theme preference
     */
    getTheme() {
        return localStorage.getItem(this.KEYS.THEME) || 'light';
    },

    /**
     * Save theme preference
     */
    setTheme(theme) {
        localStorage.setItem(this.KEYS.THEME, theme);
    },

    /**
     * Get learning progress for all categories
     */
    getProgress() {
        try {
            return JSON.parse(localStorage.getItem(this.KEYS.PROGRESS)) || {};
        } catch {
            return {};
        }
    },

    /**
     * Record a question as answered correctly
     */
    markCorrect(categoryId, questionId) {
        const progress = this.getProgress();
        if (!progress[categoryId]) {
            progress[categoryId] = { correct: [], attempted: [] };
        }
        if (!progress[categoryId].correct.includes(questionId)) {
            progress[categoryId].correct.push(questionId);
        }
        if (!progress[categoryId].attempted.includes(questionId)) {
            progress[categoryId].attempted.push(questionId);
        }
        localStorage.setItem(this.KEYS.PROGRESS, JSON.stringify(progress));
    },

    /**
     * Record a question as attempted (wrong)
     */
    markAttempted(categoryId, questionId) {
        const progress = this.getProgress();
        if (!progress[categoryId]) {
            progress[categoryId] = { correct: [], attempted: [] };
        }
        if (!progress[categoryId].attempted.includes(questionId)) {
            progress[categoryId].attempted.push(questionId);
        }
        localStorage.setItem(this.KEYS.PROGRESS, JSON.stringify(progress));
    },

    /**
     * Get progress stats for a category
     */
    getCategoryStats(categoryId, totalQuestions) {
        const progress = this.getProgress();
        const cat = progress[categoryId] || { correct: 0, attempted: 0 };
        const correctCount = Array.isArray(cat.correct) ? cat.correct.length : 0;
        const attemptedCount = Array.isArray(cat.attempted) ? cat.attempted.length : 0;
        return {
            correct: correctCount,
            attempted: attemptedCount,
            total: totalQuestions,
            percent: totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0
        };
    },

    /**
     * Save mock exam result
     */
    saveMockResult(result) {
        try {
            const history = JSON.parse(localStorage.getItem(this.KEYS.MOCK_HISTORY)) || [];
            result.timestamp = new Date().toISOString();
            history.push(result);
            // Keep only the last 10 results
            if (history.length > 10) history.shift();
            localStorage.setItem(this.KEYS.MOCK_HISTORY, JSON.stringify(history));
        } catch {
            // Ignore storage errors
        }
    },

    /**
     * Get mock exam history
     */
    getMockHistory() {
        try {
            return JSON.parse(localStorage.getItem(this.KEYS.MOCK_HISTORY)) || [];
        } catch {
            return [];
        }
    },

    /**
     * Reset all progress
     */
    resetProgress() {
        localStorage.removeItem(this.KEYS.PROGRESS);
        localStorage.removeItem(this.KEYS.MOCK_HISTORY);
    }
};

/**
 * Question data loader and manager
 */
const Questions = {
    data: {},
    categories: [
        { id: 'driving', name: '走行装置の構造及び取扱い', file: 'data/driving.json' },
        { id: 'cargo', name: '荷役装置の構造及び取扱い', file: 'data/cargo.json' },
        { id: 'mechanics', name: '力学に関する知識', file: 'data/mechanics.json' },
        { id: 'laws', name: '関係法令', file: 'data/laws.json' }
    ],

    /**
     * Load all question data
     */
    async loadAll() {
        const promises = this.categories.map(async cat => {
            try {
                const res = await fetch(cat.file);
                if (!res.ok) throw new Error(`Failed to load ${cat.file}`);
                const json = await res.json();
                this.data[cat.id] = json;
            } catch (err) {
                console.error(`Error loading ${cat.id}:`, err);
                this.data[cat.id] = { category: cat.name, categoryId: cat.id, questions: [] };
            }
        });
        await Promise.all(promises);
    },

    /**
     * Get questions for a single category
     */
    getByCategory(categoryId) {
        return this.data[categoryId]?.questions || [];
    },

    /**
     * Get category name
     */
    getCategoryName(categoryId) {
        return this.data[categoryId]?.category || categoryId;
    },

    /**
     * Get total question count for a category
     */
    getCategoryCount(categoryId) {
        return this.getByCategory(categoryId).length;
    },

    /**
     * Get all questions across all categories (with category info)
     */
    getAll() {
        const all = [];
        for (const cat of this.categories) {
            const questions = this.getByCategory(cat.id);
            questions.forEach(q => {
                all.push({ ...q, categoryId: cat.id, categoryName: cat.name });
            });
        }
        return all;
    },

    /**
     * Get random questions for mock exam (balanced across categories)
     */
    getMockQuestions(totalCount = 30) {
        const all = [];
        const catQuestions = {};

        // Group by category
        for (const cat of this.categories) {
            catQuestions[cat.id] = [...this.getByCategory(cat.id)].map(q => ({
                ...q,
                categoryId: cat.id,
                categoryName: cat.name
            }));
        }

        // Calculate per-category count (proportional)
        const totalAvailable = Object.values(catQuestions).reduce((sum, qs) => sum + qs.length, 0);
        const target = Math.min(totalCount, totalAvailable);

        for (const cat of this.categories) {
            const qs = catQuestions[cat.id];
            const proportion = qs.length / totalAvailable;
            const count = Math.max(1, Math.round(target * proportion));

            // Shuffle and pick
            this.shuffle(qs);
            all.push(...qs.slice(0, count));
        }

        // Trim to exact target if needed
        this.shuffle(all);
        return all.slice(0, target);
    },

    /**
     * Get a random question from all categories
     */
    getRandomQuestion() {
        const all = this.getAll();
        if (all.length === 0) return null;
        return all[Math.floor(Math.random() * all.length)];
    },

    /**
     * Fisher-Yates shuffle
     */
    shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }
};

/**
 * Forklift Exam Study App - Main Application
 */
(function () {
    'use strict';

    // ======================================
    // State
    // ======================================
    const state = {
        currentPage: 'top',
        currentMode: null, // 'subject', 'quick', 'mock'
        currentCategory: null,
        questions: [],
        currentIndex: 0,
        answers: [], // { questionIndex, selectedAnswer, isCorrect }
        correctCount: 0,
        totalAnswered: 0,
        // Mock exam
        mockTimer: null,
        mockTimeLeft: 30 * 60, // 30 minutes in seconds
        mockAnswers: [], // indexed by question index
    };

    // ======================================
    // DOM Elements
    // ======================================
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    // ======================================
    // Initialize
    // ======================================
    async function init() {
        // Theme
        const savedTheme = Storage.getTheme();
        document.documentElement.setAttribute('data-theme', savedTheme);

        // Load questions
        await Questions.loadAll();

        // Bind events
        bindEvents();

        // Render progress
        renderProgress();
    }

    // ======================================
    // Event Bindings
    // ======================================
    function bindEvents() {
        // Theme toggle
        $('#theme-toggle').addEventListener('click', toggleTheme);

        // Logo -> top
        $('#logo-link').addEventListener('click', (e) => {
            e.preventDefault();
            navigateTo('top');
        });

        // Mode buttons
        $('#btn-subject').addEventListener('click', () => navigateTo('subject'));
        $('#btn-mock').addEventListener('click', () => startMockExam());
        $('#btn-quick').addEventListener('click', () => startQuickMode());

        // Back buttons
        $('#btn-back-subject').addEventListener('click', () => navigateTo('top'));
        $('#btn-back-quiz').addEventListener('click', () => {
            if (state.currentMode === 'quick') {
                navigateTo('top');
            } else {
                navigateTo('subject');
            }
        });
        $('#btn-back-mock').addEventListener('click', () => {
            if (confirm('模擬試験を中断しますか？進捗は失われます。')) {
                clearMockTimer();
                navigateTo('top');
            }
        });
        $('#btn-back-results').addEventListener('click', () => navigateTo('top'));

        // Subject cards
        $$('.subject-card').forEach(card => {
            card.addEventListener('click', () => {
                const category = card.dataset.category;
                startSubjectMode(category);
            });
        });

        // Quiz navigation
        $('#btn-prev-question').addEventListener('click', prevQuestion);
        $('#btn-next-question').addEventListener('click', nextQuestion);
        $('#btn-finish-quiz').addEventListener('click', finishQuiz);

        // Mock navigation
        $('#btn-mock-prev').addEventListener('click', mockPrevQuestion);
        $('#btn-mock-next').addEventListener('click', mockNextQuestion);
        $('#btn-mock-submit').addEventListener('click', submitMockExam);
    }

    // ======================================
    // Theme
    // ======================================
    function toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        Storage.setTheme(next);
    }

    // ======================================
    // Navigation
    // ======================================
    function navigateTo(pageId) {
        // Hide all pages
        $$('.page').forEach(p => p.classList.remove('active'));

        // Show target page
        const page = $(`#page-${pageId}`);
        if (page) {
            page.classList.add('active');
            state.currentPage = pageId;
        }

        // Update progress when going to top
        if (pageId === 'top') {
            renderProgress();
            state.currentMode = null;
        }

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ======================================
    // Progress Rendering
    // ======================================
    function renderProgress() {
        const grid = $('#progress-grid');
        grid.innerHTML = '';

        Questions.categories.forEach(cat => {
            const total = Questions.getCategoryCount(cat.id);
            const stats = Storage.getCategoryStats(cat.id, total);

            const card = document.createElement('div');
            card.className = 'progress-card';
            card.innerHTML = `
                <div class="progress-card-header">
                    <span class="progress-card-title">${cat.name}</span>
                    <span class="progress-card-percent">${stats.percent}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-bar-fill" style="width: ${stats.percent}%"></div>
                </div>
            `;
            grid.appendChild(card);
        });
    }

    // ======================================
    // Subject Mode
    // ======================================
    function startSubjectMode(categoryId) {
        state.currentMode = 'subject';
        state.currentCategory = categoryId;
        state.questions = [...Questions.getByCategory(categoryId)];
        state.currentIndex = 0;
        state.correctCount = 0;
        state.totalAnswered = 0;
        state.answers = [];

        // Set title
        $('#quiz-title').textContent = Questions.getCategoryName(categoryId);

        // Setup quiz
        setupQuiz();
        navigateTo('quiz');
    }

    // ======================================
    // Quick Mode (One-by-one)
    // ======================================
    function startQuickMode() {
        state.currentMode = 'quick';
        state.currentCategory = null;
        state.questions = [];
        state.currentIndex = 0;
        state.correctCount = 0;
        state.totalAnswered = 0;
        state.answers = [];

        // Get random question
        const q = Questions.getRandomQuestion();
        if (!q) return;
        state.questions = [q];

        // Set title
        $('#quiz-title').textContent = '一問一答';
        
        setupQuiz();
        navigateTo('quiz');
    }

    // ======================================
    // Quiz Logic
    // ======================================
    function setupQuiz() {
        renderQuizQuestion();
        updateQuizStatus();
    }

    function renderQuizQuestion() {
        const question = state.questions[state.currentIndex];
        if (!question) return;

        const isQuick = state.currentMode === 'quick';
        const questionNum = isQuick ? state.totalAnswered + 1 : state.currentIndex + 1;

        $('#quiz-question-number').textContent = `第${questionNum}問`;
        $('#quiz-question').textContent = question.question;

        // Choices
        const choicesContainer = $('#quiz-choices');
        choicesContainer.innerHTML = '';

        const labels = ['A', 'B', 'C', 'D'];
        question.choices.forEach((choice, i) => {
            const btn = document.createElement('button');
            btn.className = 'choice-btn';
            btn.innerHTML = `
                <span class="choice-label">${labels[i]}</span>
                <span class="choice-text">${choice}</span>
            `;
            btn.addEventListener('click', () => selectAnswer(i));
            choicesContainer.appendChild(btn);
        });

        // Check if already answered
        const existingAnswer = state.answers[state.currentIndex];
        if (existingAnswer !== undefined) {
            showAnswerResult(existingAnswer.selectedAnswer, false);
        } else {
            // Hide explanation
            $('#quiz-explanation').classList.add('hidden');
            $('#quiz-explanation').className = 'quiz-explanation hidden';
        }

        // Update action buttons
        updateQuizActions();
    }

    function selectAnswer(selectedIndex) {
        const question = state.questions[state.currentIndex];

        // Already answered
        if (state.answers[state.currentIndex] !== undefined) return;

        const isCorrect = selectedIndex === question.answer;

        state.answers[state.currentIndex] = {
            selectedAnswer: selectedIndex,
            isCorrect
        };

        if (isCorrect) {
            state.correctCount++;
        }
        state.totalAnswered++;

        // Save progress
        const catId = question.categoryId || state.currentCategory;
        if (catId) {
            if (isCorrect) {
                Storage.markCorrect(catId, question.id);
            } else {
                Storage.markAttempted(catId, question.id);
            }
        }

        showAnswerResult(selectedIndex, true);
        updateQuizStatus();
        updateQuizActions();
    }

    function showAnswerResult(selectedIndex, animate) {
        const question = state.questions[state.currentIndex];
        const isCorrect = selectedIndex === question.answer;
        const choiceBtns = $$('#quiz-choices .choice-btn');

        choiceBtns.forEach((btn, i) => {
            btn.classList.add('disabled');
            if (i === question.answer) {
                btn.classList.add('correct');
            }
            if (i === selectedIndex && !isCorrect) {
                btn.classList.add('wrong');
            }
        });

        // Show explanation
        const explanationEl = $('#quiz-explanation');
        const resultEl = $('#quiz-result');
        const textEl = $('#quiz-explanation-text');

        explanationEl.classList.remove('hidden', 'correct-bg', 'wrong-bg');
        explanationEl.classList.add(isCorrect ? 'correct-bg' : 'wrong-bg');

        resultEl.className = `quiz-result ${isCorrect ? 'correct' : 'wrong'}`;
        resultEl.textContent = isCorrect ? '正解！' : '不正解';

        textEl.textContent = question.explanation;
    }

    function updateQuizStatus() {
        const isQuick = state.currentMode === 'quick';
        const total = isQuick ? state.totalAnswered + (state.answers[state.currentIndex] !== undefined ? 0 : 1) : state.questions.length;
        const current = isQuick ? state.totalAnswered + (state.answers[state.currentIndex] !== undefined ? 0 : 1) : state.currentIndex + 1;

        $('#quiz-current').textContent = current;
        $('#quiz-total').textContent = isQuick ? state.totalAnswered : total;

        const percent = state.totalAnswered > 0 ? Math.round((state.correctCount / state.totalAnswered) * 100) : 0;
        $('#quiz-score').textContent = percent;

        // Progress bar
        const progressPercent = isQuick ? 100 : (current / total * 100);
        $('#quiz-progress-fill').style.width = `${progressPercent}%`;
    }

    function updateQuizActions() {
        const isQuick = state.currentMode === 'quick';
        const isAnswered = state.answers[state.currentIndex] !== undefined;
        const isFirst = state.currentIndex === 0;
        const isLast = state.currentIndex === state.questions.length - 1;

        const prevBtn = $('#btn-prev-question');
        const nextBtn = $('#btn-next-question');
        const finishBtn = $('#btn-finish-quiz');

        if (isQuick) {
            prevBtn.classList.add('hidden');
            finishBtn.classList.add('hidden');
            if (isAnswered) {
                nextBtn.classList.remove('hidden');
                nextBtn.textContent = '次の問題';
                nextBtn.innerHTML = '次の問題 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><polyline points="9 18 15 12 9 6"/></svg>';
            } else {
                nextBtn.classList.add('hidden');
            }
        } else {
            // Subject mode
            prevBtn.classList.toggle('hidden', isFirst);
            
            if (isAnswered) {
                if (isLast) {
                    nextBtn.classList.add('hidden');
                    finishBtn.classList.remove('hidden');
                } else {
                    nextBtn.classList.remove('hidden');
                    finishBtn.classList.add('hidden');
                }
            } else {
                nextBtn.classList.add('hidden');
                finishBtn.classList.add('hidden');
            }
        }
    }

    function nextQuestion() {
        if (state.currentMode === 'quick') {
            // Get new random question
            const q = Questions.getRandomQuestion();
            if (!q) return;
            state.questions = [q];
            state.currentIndex = 0;
            state.answers = [];
            renderQuizQuestion();
            updateQuizStatus();
        } else {
            if (state.currentIndex < state.questions.length - 1) {
                state.currentIndex++;
                renderQuizQuestion();
                updateQuizStatus();
            }
        }
    }

    function prevQuestion() {
        if (state.currentIndex > 0) {
            state.currentIndex--;
            renderQuizQuestion();
            updateQuizStatus();
        }
    }

    function finishQuiz() {
        showSubjectResults();
    }

    // ======================================
    // Mock Exam
    // ======================================
    function startMockExam() {
        state.currentMode = 'mock';
        state.questions = Questions.getMockQuestions(30);
        state.currentIndex = 0;
        state.mockAnswers = new Array(state.questions.length).fill(null);
        state.mockTimeLeft = 30 * 60;

        // Setup navigation grid
        renderMockNavigation();
        renderMockQuestion();
        startMockTimer();

        navigateTo('mock');
    }

    function renderMockNavigation() {
        const nav = $('#mock-navigation');
        nav.innerHTML = '';

        state.questions.forEach((_, i) => {
            const btn = document.createElement('button');
            btn.className = 'mock-nav-btn' + (i === state.currentIndex ? ' active' : '');
            btn.textContent = i + 1;
            btn.addEventListener('click', () => {
                state.currentIndex = i;
                renderMockQuestion();
                updateMockNavigation();
            });
            nav.appendChild(btn);
        });
    }

    function updateMockNavigation() {
        const btns = $$('.mock-nav-btn');
        btns.forEach((btn, i) => {
            btn.className = 'mock-nav-btn';
            if (i === state.currentIndex) btn.classList.add('active');
            if (state.mockAnswers[i] !== null) btn.classList.add('answered');
        });

        const answeredCount = state.mockAnswers.filter(a => a !== null).length;
        $('#mock-answered').textContent = answeredCount;
        $('#mock-total').textContent = state.questions.length;

        // Show submit button when all answered
        const submitBtn = $('#btn-mock-submit');
        if (answeredCount === state.questions.length) {
            submitBtn.classList.remove('hidden');
        }
    }

    function renderMockQuestion() {
        const question = state.questions[state.currentIndex];
        if (!question) return;

        $('#mock-question-number').textContent = `第${state.currentIndex + 1}問`;
        $('#mock-category-badge').textContent = question.categoryName;
        $('#mock-question').textContent = question.question;

        // Choices
        const choicesContainer = $('#mock-choices');
        choicesContainer.innerHTML = '';

        const labels = ['A', 'B', 'C', 'D'];
        question.choices.forEach((choice, i) => {
            const btn = document.createElement('button');
            btn.className = 'choice-btn';
            if (state.mockAnswers[state.currentIndex] === i) {
                btn.classList.add('selected');
            }
            btn.innerHTML = `
                <span class="choice-label">${labels[i]}</span>
                <span class="choice-text">${choice}</span>
            `;
            btn.addEventListener('click', () => selectMockAnswer(i));
            choicesContainer.appendChild(btn);
        });

        // Navigation buttons
        $('#btn-mock-prev').style.visibility = state.currentIndex === 0 ? 'hidden' : 'visible';

        const isLast = state.currentIndex === state.questions.length - 1;
        const mockNextBtn = $('#btn-mock-next');
        if (isLast) {
            mockNextBtn.classList.add('hidden');
        } else {
            mockNextBtn.classList.remove('hidden');
        }
    }

    function selectMockAnswer(selectedIndex) {
        state.mockAnswers[state.currentIndex] = selectedIndex;

        // Update choice buttons
        const choiceBtns = $$('#mock-choices .choice-btn');
        choiceBtns.forEach((btn, i) => {
            btn.classList.toggle('selected', i === selectedIndex);
        });

        updateMockNavigation();
    }

    function mockNextQuestion() {
        if (state.currentIndex < state.questions.length - 1) {
            state.currentIndex++;
            renderMockQuestion();
            updateMockNavigation();
        }
    }

    function mockPrevQuestion() {
        if (state.currentIndex > 0) {
            state.currentIndex--;
            renderMockQuestion();
            updateMockNavigation();
        }
    }

    function startMockTimer() {
        clearMockTimer();
        updateTimerDisplay();

        state.mockTimer = setInterval(() => {
            state.mockTimeLeft--;

            if (state.mockTimeLeft <= 0) {
                clearMockTimer();
                submitMockExam();
                return;
            }

            updateTimerDisplay();
        }, 1000);
    }

    function updateTimerDisplay() {
        const minutes = Math.floor(state.mockTimeLeft / 60);
        const seconds = state.mockTimeLeft % 60;
        const text = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        $('#mock-timer-text').textContent = text;

        // Warning when < 5 minutes
        const timerEl = $('#mock-timer');
        if (state.mockTimeLeft < 300) {
            timerEl.classList.add('warning');
        } else {
            timerEl.classList.remove('warning');
        }
    }

    function clearMockTimer() {
        if (state.mockTimer) {
            clearInterval(state.mockTimer);
            state.mockTimer = null;
        }
    }

    function submitMockExam() {
        clearMockTimer();

        // Check unanswered
        const unanswered = state.mockAnswers.filter(a => a === null).length;
        if (unanswered > 0) {
            if (!confirm(`未回答の問題が${unanswered}問あります。このまま採点しますか？`)) {
                return;
            }
        }

        showMockResults();
    }

    // ======================================
    // Results
    // ======================================
    function showSubjectResults() {
        const container = $('#results-container');
        const totalQuestions = state.questions.length;
        const percent = totalQuestions > 0 ? Math.round((state.correctCount / totalQuestions) * 100) : 0;
        const passed = percent >= 60;

        let html = `
            <div class="results-header">
                <div class="results-verdict ${passed ? 'pass' : 'fail'}">${passed ? '🎉 合格ライン到達！' : '😢 もう少し頑張ろう！'}</div>
                <div class="results-total-score">${percent}%</div>
                <div class="results-total-label">${state.correctCount} / ${totalQuestions} 問正解</div>
            </div>
        `;

        // Wrong questions review
        const wrongQuestions = state.answers
            .map((ans, i) => ({ ...ans, index: i }))
            .filter(a => a && !a.isCorrect);

        if (wrongQuestions.length > 0) {
            html += `<div class="results-review">
                <div class="results-review-title">📝 間違えた問題 (${wrongQuestions.length}問)</div>`;

            wrongQuestions.forEach(wa => {
                const q = state.questions[wa.index];
                const labels = ['A', 'B', 'C', 'D'];
                html += `
                    <div class="review-item">
                        <div class="review-item-header">
                            <span class="review-item-badge wrong-badge">不正解</span>
                        </div>
                        <div class="review-item-question">${q.question}</div>
                        <div class="review-item-answer">
                            あなたの回答: <strong>${q.choices[wa.selectedAnswer]}</strong><br>
                            正解: <strong>${q.choices[q.answer]}</strong>
                        </div>
                        <div class="review-item-explanation">${q.explanation}</div>
                    </div>
                `;
            });

            html += `</div>`;
        }

        html += `
            <div class="results-actions">
                <button class="btn btn-primary" onclick="document.getElementById('btn-back-results').click()">トップに戻る</button>
            </div>
        `;

        container.innerHTML = html;
        navigateTo('results');
    }

    function showMockResults() {
        const container = $('#results-container');

        // Calculate scores per category
        const categoryScores = {};
        Questions.categories.forEach(cat => {
            categoryScores[cat.id] = { name: cat.name, correct: 0, total: 0 };
        });

        let totalCorrect = 0;
        state.questions.forEach((q, i) => {
            const catId = q.categoryId;
            if (!categoryScores[catId]) {
                categoryScores[catId] = { name: q.categoryName, correct: 0, total: 0 };
            }
            categoryScores[catId].total++;

            const answer = state.mockAnswers[i];
            if (answer !== null && answer === q.answer) {
                categoryScores[catId].correct++;
                totalCorrect++;
            }
        });

        const totalQuestions = state.questions.length;
        const totalPercent = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

        // Check pass/fail: each subject >= 40% AND total >= 60%
        let allSubjectsPassed = true;
        Object.values(categoryScores).forEach(cs => {
            if (cs.total > 0) {
                const pct = cs.correct / cs.total * 100;
                if (pct < 40) allSubjectsPassed = false;
            }
        });

        const passed = allSubjectsPassed && totalPercent >= 60;

        // Save result
        Storage.saveMockResult({
            totalCorrect,
            totalQuestions,
            totalPercent,
            passed,
            categoryScores
        });

        let html = `
            <div class="results-header">
                <div class="results-verdict ${passed ? 'pass' : 'fail'}">${passed ? '🎉 合格！' : '😢 不合格'}</div>
                <div class="results-total-score">${totalPercent}%</div>
                <div class="results-total-label">${totalCorrect} / ${totalQuestions} 問正解</div>
                <p style="margin-top: 8px; font-size: 0.85rem; color: var(--text-secondary)">
                    合格基準: 各科目40%以上 かつ 全体60%以上
                </p>
            </div>
        `;

        // Category scores
        html += `<div class="results-scores">`;
        Object.entries(categoryScores).forEach(([catId, cs]) => {
            if (cs.total === 0) return;
            const pct = Math.round((cs.correct / cs.total) * 100);
            const catPassed = pct >= 40;
            html += `
                <div class="result-score-card ${catPassed ? 'pass-card' : 'fail-card'}">
                    <div class="result-score-title">${cs.name}</div>
                    <div class="result-score-value ${catPassed ? 'pass-text' : 'fail-text'}">${pct}%</div>
                    <div class="result-score-detail">${cs.correct} / ${cs.total} 問正解</div>
                </div>
            `;
        });
        html += `</div>`;

        // Wrong questions review
        const wrongQuestions = [];
        state.questions.forEach((q, i) => {
            const answer = state.mockAnswers[i];
            if (answer === null || answer !== q.answer) {
                wrongQuestions.push({ question: q, selectedAnswer: answer, index: i });
            }
        });

        if (wrongQuestions.length > 0) {
            html += `<div class="results-review">
                <div class="results-review-title">📝 間違えた問題・未回答 (${wrongQuestions.length}問)</div>`;

            wrongQuestions.forEach(wa => {
                const q = wa.question;
                const yourAnswer = wa.selectedAnswer !== null ? q.choices[wa.selectedAnswer] : '未回答';
                html += `
                    <div class="review-item">
                        <div class="review-item-header">
                            <span class="review-item-badge wrong-badge">${wa.selectedAnswer !== null ? '不正解' : '未回答'}</span>
                            <span style="font-size: 0.75rem; color: var(--text-tertiary)">${q.categoryName}</span>
                        </div>
                        <div class="review-item-question">${q.question}</div>
                        <div class="review-item-answer">
                            あなたの回答: <strong>${yourAnswer}</strong><br>
                            正解: <strong>${q.choices[q.answer]}</strong>
                        </div>
                        <div class="review-item-explanation">${q.explanation}</div>
                    </div>
                `;
            });

            html += `</div>`;
        }

        html += `
            <div class="results-actions">
                <button class="btn btn-primary" onclick="document.getElementById('btn-back-results').click()">トップに戻る</button>
                <button class="btn btn-accent" onclick="location.reload(); setTimeout(() => document.getElementById('btn-mock').click(), 500)">もう一度挑戦</button>
            </div>
        `;

        container.innerHTML = html;
        navigateTo('results');
    }

    // ======================================
    // Start
    // ======================================
    document.addEventListener('DOMContentLoaded', init);
})();

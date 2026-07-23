/**
 * UI Renderer, DOM Event Handlers, Canvas Drawing & Game Flow Manager
 */
class GomokuUI {
    constructor() {
        this.game = new GomokuGame();
        this.ai = gomokuAI;
        
        // Settings
        this.mode = 'ai'; // 'pvp' or 'ai'
        this.aiDifficulty = 'medium';
        this.userColor = BLACK; // Default user is Black
        this.timerSeconds = 30;
        this.currentTimer = 30;
        this.timerInterval = null;

        // Scores
        this.scores = { black: 0, white: 0 };

        // DOM elements
        this.boardCanvas = document.getElementById('boardCanvas');
        this.ctx = this.boardCanvas.getContext('2d');
        this.stonesLayer = document.getElementById('stonesLayer');
        this.hintLayer = document.getElementById('hintLayer');
        this.boardContainer = document.getElementById('boardContainer');

        this.labelsTop = document.getElementById('labelsTop');
        this.labelsLeft = document.getElementById('labelsLeft');

        // Hover preview element
        this.hoverPreview = document.createElement('div');
        this.hoverPreview.className = 'hover-preview';
        this.boardContainer.appendChild(this.hoverPreview);

        // Canvas dimensions & grid metrics
        this.gridPadding = 25;
        this.cellSize = 0;

        this.initEventListeners();
        this.setupBoard();
        this.startNewGame();
    }

    setupBoard() {
        // Resize canvas to match container
        const rect = this.boardContainer.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        
        this.boardCanvas.width = rect.width * dpr;
        this.boardCanvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);

        this.gridPadding = Math.min(rect.width, rect.height) * 0.05;
        this.cellSize = (rect.width - this.gridPadding * 2) / (this.game.size - 1);

        this.drawBoardGrid();
        this.renderLabels();
        this.renderStones();
    }

    drawBoardGrid() {
        const size = this.game.size;
        const width = this.boardCanvas.width / (window.devicePixelRatio || 1);
        const height = this.boardCanvas.height / (window.devicePixelRatio || 1);

        this.ctx.clearRect(0, 0, width, height);

        // Get board colors based on current theme
        const isCyber = document.body.getAttribute('data-theme') === 'cyber';
        const lineStyle = isCyber ? '#334155' : '#5c3c1e';
        const starStyle = isCyber ? '#38bdf8' : '#4a2f16';

        this.ctx.strokeStyle = lineStyle;
        this.ctx.lineWidth = 1.5;

        // Draw grid lines
        for (let i = 0; i < size; i++) {
            const pos = this.gridPadding + i * this.cellSize;

            // Horizontal line
            this.ctx.beginPath();
            this.ctx.moveTo(this.gridPadding, pos);
            this.ctx.lineTo(width - this.gridPadding, pos);
            this.ctx.stroke();

            // Vertical line
            this.ctx.beginPath();
            this.ctx.moveTo(pos, this.gridPadding);
            this.ctx.lineTo(pos, height - this.gridPadding);
            this.ctx.stroke();
        }

        // Draw star points (화점) for 15x15 (positions: (3,3), (3,11), (7,7), (11,3), (11,11))
        const starPoints = [
            { r: 3, c: 3 }, { r: 3, c: 11 },
            { r: 7, c: 7 },
            { r: 11, c: 3 }, { r: 11, c: 11 }
        ];

        this.ctx.fillStyle = starStyle;
        for (const pt of starPoints) {
            const x = this.gridPadding + pt.c * this.cellSize;
            const y = this.gridPadding + pt.r * this.cellSize;
            this.ctx.beginPath();
            this.ctx.arc(x, y, 4, 0, Math.PI * 2);
            this.ctx.fill();
        }
    }

    renderLabels() {
        const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'O', 'P'];
        this.labelsTop.innerHTML = '';
        this.labelsLeft.innerHTML = '';

        for (let i = 0; i < this.game.size; i++) {
            const topSpan = document.createElement('span');
            topSpan.textContent = letters[i] || (i + 1);
            this.labelsTop.appendChild(topSpan);

            const leftSpan = document.createElement('span');
            leftSpan.textContent = 15 - i;
            this.labelsLeft.appendChild(leftSpan);
        }
    }

    renderStones() {
        this.stonesLayer.innerHTML = '';
        const size = this.game.size;
        const lastMove = this.game.history[this.game.history.length - 1];

        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                const player = this.game.board[r][c];
                if (player !== EMPTY) {
                    const stone = document.createElement('div');
                    stone.className = `stone ${player === BLACK ? 'black' : 'white'}`;
                    
                    if (lastMove && lastMove.r === r && lastMove.c === c) {
                        stone.classList.add('last-move');
                    }

                    // Check if part of winning line
                    if (this.game.winningLine && this.game.winningLine.some(pt => pt.r === r && pt.c === c)) {
                        stone.classList.add('winning-stone');
                    }

                    const stoneSize = this.cellSize * 0.88;
                    stone.style.width = `${stoneSize}px`;
                    stone.style.height = `${stoneSize}px`;
                    stone.style.left = `${this.gridPadding + c * this.cellSize}px`;
                    stone.style.top = `${this.gridPadding + r * this.cellSize}px`;

                    this.stonesLayer.appendChild(stone);
                }
            }
        }
    }

    initEventListeners() {
        window.addEventListener('resize', () => this.setupBoard());

        // Board interaction
        this.boardContainer.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.boardContainer.addEventListener('mouseleave', () => this.handleMouseLeave());
        this.boardContainer.addEventListener('click', (e) => this.handleBoardClick(e));

        // Action Buttons
        document.getElementById('newGameBtn').addEventListener('click', () => {
            soundEngine.playClickSound();
            this.startNewGame();
        });
        document.getElementById('undoBtn').addEventListener('click', () => this.handleUndo());
        document.getElementById('redoBtn').addEventListener('click', () => this.handleRedo());
        document.getElementById('hintBtn').addEventListener('click', () => this.showHint());
        document.getElementById('surrenderBtn').addEventListener('click', () => this.handleSurrender());

        // Header controls
        document.getElementById('themeToggleBtn').addEventListener('click', () => this.toggleTheme());
        document.getElementById('soundToggleBtn').addEventListener('click', () => this.toggleSound());
        document.getElementById('rulesModalBtn').addEventListener('click', () => this.openSettingsModal());

        // Modal Controls
        document.getElementById('closeSettingsModal').addEventListener('click', () => this.closeSettingsModal());
        document.getElementById('saveSettingsBtn').addEventListener('click', () => this.saveSettings());
        document.getElementById('rematchBtn').addEventListener('click', () => {
            document.getElementById('victoryModal').classList.remove('active');
            this.startNewGame();
        });

        // Mode Radio Toggle in Settings
        const modeRadios = document.getElementsByName('gameMode');
        modeRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                const isAI = e.target.value === 'ai';
                document.getElementById('aiDifficultyGroup').style.display = isAI ? 'flex' : 'none';
                document.getElementById('firstTurnGroup').style.display = isAI ? 'flex' : 'none';
            });
        });
    }

    getGridPosFromEvent(e) {
        const rect = this.boardContainer.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const c = Math.round((x - this.gridPadding) / this.cellSize);
        const r = Math.round((y - this.gridPadding) / this.cellSize);

        if (r >= 0 && r < this.game.size && c >= 0 && c < this.game.size) {
            return { r, c };
        }
        return null;
    }

    handleMouseMove(e) {
        if (this.game.isGameOver) {
            this.hoverPreview.style.display = 'none';
            return;
        }

        // If AI's turn, hide preview
        if (this.mode === 'ai' && this.game.turn !== this.userColor) {
            this.hoverPreview.style.display = 'none';
            return;
        }

        const pos = this.getGridPosFromEvent(e);
        if (pos && this.game.board[pos.r][pos.c] === EMPTY) {
            const stoneSize = this.cellSize * 0.88;
            this.hoverPreview.style.width = `${stoneSize}px`;
            this.hoverPreview.style.height = `${stoneSize}px`;
            this.hoverPreview.style.left = `${this.gridPadding + pos.c * this.cellSize}px`;
            this.hoverPreview.style.top = `${this.gridPadding + pos.r * this.cellSize}px`;
            
            const isForbidden = (this.game.turn === BLACK && this.game.doubleThreeRule && this.game.isDoubleThree(pos.r, pos.c));
            
            this.hoverPreview.className = `hover-preview ${this.game.turn === BLACK ? 'black' : 'white'} ${isForbidden ? 'forbidden' : ''}`;
            this.hoverPreview.style.display = 'block';
        } else {
            this.hoverPreview.style.display = 'none';
        }
    }

    handleMouseLeave() {
        this.hoverPreview.style.display = 'none';
    }

    handleBoardClick(e) {
        if (this.game.isGameOver) return;
        
        // Block user clicking during AI turn
        if (this.mode === 'ai' && this.game.turn !== this.userColor) return;

        const pos = this.getGridPosFromEvent(e);
        if (pos) {
            this.makeMove(pos.r, pos.c);
        }
    }

    makeMove(r, c) {
        const result = this.game.makeMove(r, c);
        if (result.success) {
            soundEngine.playStoneSound();
            this.hintLayer.innerHTML = ''; // Clear hints
            this.renderStones();
            this.updatePlayerCards();
            this.resetTurnTimer();

            if (result.isGameOver) {
                this.handleGameOver(result.winner);
            } else {
                // If next turn is AI, trigger AI move
                if (this.mode === 'ai' && this.game.turn !== this.userColor) {
                    setTimeout(() => this.triggerAIMove(), 400);
                }
            }
        } else {
            if (result.reason === 'double_three') {
                this.setStatusMessage('3-3 금수 위치에는 흑돌을 둘 수 없습니다!', true);
            }
        }
    }

    triggerAIMove() {
        if (this.game.isGameOver) return;

        this.setStatusMessage('AI가 생각 중입니다...', false);
        const bestMove = this.ai.getBestMove(this.game, this.aiDifficulty);
        this.makeMove(bestMove.r, bestMove.c);
    }

    handleUndo() {
        if (this.game.history.length === 0 || this.game.isGameOver) return;

        soundEngine.playClickSound();

        // In AI mode, undo 2 moves (AI move + User move)
        if (this.mode === 'ai') {
            this.game.undo();
            this.game.undo();
        } else {
            this.game.undo();
        }

        this.hintLayer.innerHTML = '';
        this.renderStones();
        this.updatePlayerCards();
        this.resetTurnTimer();
        this.setStatusMessage(`${this.game.turn === BLACK ? '흑돌' : '백돌'} 차례입니다.`);
    }

    handleRedo() {
        if (this.game.redoStack.length === 0 || this.game.isGameOver) return;

        soundEngine.playClickSound();
        
        if (this.mode === 'ai') {
            this.game.redo();
            this.game.redo();
        } else {
            this.game.redo();
        }

        this.renderStones();
        this.updatePlayerCards();
        this.resetTurnTimer();
    }

    showHint() {
        if (this.game.isGameOver) return;
        soundEngine.playClickSound();

        const hint = this.ai.getBestMove(this.game, 'hard');
        if (hint) {
            this.hintLayer.innerHTML = '';
            const marker = document.createElement('div');
            marker.className = 'hint-marker';
            marker.style.left = `${this.gridPadding + hint.c * this.cellSize}px`;
            marker.style.top = `${this.gridPadding + hint.r * this.cellSize}px`;
            this.hintLayer.appendChild(marker);

            this.setStatusMessage(`AI 추천 수: (${['A','B','C','D','E','F','G','H','J','K','L','M','N','O','P'][hint.c]}, ${15 - hint.r})`);
        }
    }

    handleSurrender() {
        if (this.game.isGameOver) return;
        soundEngine.playClickSound();

        const winner = this.game.turn === BLACK ? WHITE : BLACK;
        this.game.isGameOver = true;
        this.game.winner = winner;
        this.handleGameOver(winner, true);
    }

    startNewGame() {
        this.game.reset();
        this.renderStones();
        this.updatePlayerCards();
        this.resetTurnTimer();
        this.hintLayer.innerHTML = '';
        document.getElementById('victoryModal').classList.remove('active');

        // Check if AI plays first
        if (this.mode === 'ai' && this.userColor === WHITE) {
            setTimeout(() => this.triggerAIMove(), 400);
        } else {
            this.setStatusMessage('흑돌(선공)의 차례입니다.');
        }
    }

    updatePlayerCards() {
        const cardBlack = document.getElementById('playerBlackCard');
        const cardWhite = document.getElementById('playerWhiteCard');

        if (this.game.turn === BLACK) {
            cardBlack.classList.add('active');
            cardWhite.classList.remove('active');
            this.setStatusMessage('흑돌의 차례입니다.');
        } else {
            cardWhite.classList.add('active');
            cardBlack.classList.remove('active');
            this.setStatusMessage('백돌의 차례입니다.');
        }
    }

    setStatusMessage(msg, isWarning = false) {
        const el = document.getElementById('statusMessage');
        el.textContent = msg;
        el.style.color = isWarning ? '#ef4444' : 'var(--text-main)';
    }

    resetTurnTimer() {
        clearInterval(this.timerInterval);
        if (this.timerSeconds <= 0 || this.game.isGameOver) {
            document.getElementById('timerDisplay').textContent = '--';
            return;
        }

        this.currentTimer = this.timerSeconds;
        this.updateTimerDisplay();

        this.timerInterval = setInterval(() => {
            this.currentTimer--;
            this.updateTimerDisplay();

            if (this.currentTimer <= 5 && this.currentTimer > 0) {
                soundEngine.playTickSound();
            }

            if (this.currentTimer <= 0) {
                clearInterval(this.timerInterval);
                // Time out: Auto random move or pass turn
                this.handleTimeout();
            }
        }, 1000);
    }

    updateTimerDisplay() {
        document.getElementById('timerDisplay').textContent = `${this.currentTimer}s`;
    }

    handleTimeout() {
        if (this.game.isGameOver) return;
        this.setStatusMessage('시간이 초과되어 무작위 수가 둘어집니다!');
        
        const validMoves = this.game.getValidMoves();
        if (validMoves.length > 0) {
            const randMove = validMoves[Math.floor(Math.random() * validMoves.length)];
            this.makeMove(randMove.r, randMove.c);
        }
    }

    handleGameOver(winner, isSurrender = false) {
        clearInterval(this.timerInterval);
        this.renderStones(); // Highlight winning line

        if (winner === BLACK) this.scores.black++;
        if (winner === WHITE) this.scores.white++;

        document.getElementById('blackScore').textContent = `${this.scores.black} 승`;
        document.getElementById('whiteScore').textContent = `${this.scores.white} 승`;

        soundEngine.playVictorySound();

        const title = document.getElementById('victoryTitle');
        const subtitle = document.getElementById('victorySubtitle');
        const totalMoves = document.getElementById('totalMovesStat');
        const duration = document.getElementById('gameDurationStat');

        const durationSec = Math.floor((Date.now() - this.game.startTime) / 1000);
        const mins = Math.floor(durationSec / 60).toString().padStart(2, '0');
        const secs = (durationSec % 60).toString().padStart(2, '0');

        totalMoves.textContent = `${this.game.history.length}수`;
        duration.textContent = `${mins}:${secs}`;

        if (winner === EMPTY) {
            title.textContent = '무승부!';
            subtitle.textContent = '모든 칸이 채워져 무승부로 종료되었습니다.';
        } else if (winner === BLACK) {
            title.textContent = isSurrender ? '백돌 기권 승!' : '흑돌 승리!';
            subtitle.textContent = this.mode === 'ai' && this.userColor === BLACK ? 'AI를 상대로 승리하셨습니다!' : '흑돌 플레이어가 5목을 완성했습니다.';
        } else {
            title.textContent = isSurrender ? '흑돌 기권 승!' : '백돌 승리!';
            subtitle.textContent = this.mode === 'ai' && this.userColor === WHITE ? 'AI를 상대로 승리하셨습니다!' : '백돌 플레이어가 5목을 완성했습니다.';
        }

        document.getElementById('victoryModal').classList.add('active');
        this.triggerConfetti();
    }

    triggerConfetti() {
        const canvas = document.getElementById('confettiCanvas');
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const particles = Array.from({ length: 80 }, () => ({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height - canvas.height,
            size: Math.random() * 8 + 4,
            color: ['#e5b95c', '#38bdf8', '#ef4444', '#10b981', '#a855f7'][Math.floor(Math.random() * 5)],
            vy: Math.random() * 3 + 2,
            vx: Math.random() * 2 - 1
        }));

        let frame = 0;
        function anim() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            particles.forEach(p => {
                p.y += p.vy;
                p.x += p.vx;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
            });

            if (frame++ < 150) {
                requestAnimationFrame(anim);
            } else {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        }
        anim();
    }

    toggleTheme() {
        const currentTheme = document.body.getAttribute('data-theme');
        const nextTheme = currentTheme === 'wood' ? 'cyber' : 'wood';
        document.body.setAttribute('data-theme', nextTheme);
        soundEngine.playClickSound();
        this.setupBoard();
    }

    toggleSound() {
        const isMuted = soundEngine.toggleMute();
        const btn = document.getElementById('soundToggleBtn');
        btn.innerHTML = isMuted ? '<i class="fa-solid fa-volume-xmark"></i>' : '<i class="fa-solid fa-volume-high"></i>';
    }

    openSettingsModal() {
        soundEngine.playClickSound();
        document.getElementById('settingsModal').classList.add('active');
    }

    closeSettingsModal() {
        document.getElementById('settingsModal').classList.remove('active');
    }

    saveSettings() {
        soundEngine.playClickSound();
        
        const modeVal = document.querySelector('input[name="gameMode"]:checked').value;
        const diffVal = document.querySelector('input[name="aiDifficulty"]:checked').value;
        const turnVal = document.querySelector('input[name="firstTurn"]:checked').value;
        const doubleThreeVal = document.getElementById('ruleDoubleThree').checked;
        const timerVal = parseInt(document.getElementById('timerSelect').value, 10);

        this.mode = modeVal;
        this.aiDifficulty = diffVal;
        this.userColor = turnVal === 'user' ? BLACK : WHITE;
        this.game.doubleThreeRule = doubleThreeVal;
        this.timerSeconds = timerVal;

        // Update player names
        const whiteName = document.getElementById('playerWhiteName');
        const whiteRole = document.getElementById('playerWhiteRole');
        const blackName = document.getElementById('playerBlackName');
        const blackRole = document.getElementById('playerBlackRole');

        if (this.mode === 'ai') {
            if (this.userColor === BLACK) {
                blackName.textContent = '플레이어 (나)';
                blackRole.textContent = '흑돌 (선공)';
                whiteName.textContent = `AI (${diffVal === 'easy' ? '쉬움' : diffVal === 'medium' ? '보통' : '어려움'})`;
                whiteRole.textContent = '백돌 (후공)';
            } else {
                blackName.textContent = `AI (${diffVal === 'easy' ? '쉬움' : diffVal === 'medium' ? '보통' : '어려움'})`;
                blackRole.textContent = '흑돌 (선공)';
                whiteName.textContent = '플레이어 (나)';
                whiteRole.textContent = '백돌 (후공)';
            }
        } else {
            blackName.textContent = '플레이어 1';
            blackRole.textContent = '흑돌 (선공)';
            whiteName.textContent = '플레이어 2';
            whiteRole.textContent = '백돌 (후공)';
        }

        this.closeSettingsModal();
        this.startNewGame();
    }
}

// Start Application on Load
window.addEventListener('DOMContentLoaded', () => {
    window.gomokuUI = new GomokuUI();
});

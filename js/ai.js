/**
 * Gomoku AI Engine with Pattern Evaluation & Multi-level Heuristics
 */
class GomokuAI {
    constructor() {
        this.SCORES = {
            FIVE: 10000000,
            OPEN_FOUR: 1000000,
            FOUR: 100000,
            OPEN_THREE: 10000,
            THREE: 1000,
            OPEN_TWO: 100,
            TWO: 10
        };
    }

    // Main entry point to calculate AI move
    getBestMove(game, difficulty = 'medium') {
        const board = game.board;
        const size = game.size;
        const aiPlayer = game.turn;
        const opponent = aiPlayer === BLACK ? WHITE : BLACK;

        // Candidate moves near existing stones
        const candidates = this.getCandidateMoves(board, size);

        // First move: if board is empty, play center (7, 7)
        if (candidates.length === 0) {
            return { r: Math.floor(size / 2), c: Math.floor(size / 2) };
        }

        // Easy Mode: Random candidate or basic 1-ply block
        if (difficulty === 'easy') {
            if (Math.random() < 0.3) {
                const randIndex = Math.floor(Math.random() * candidates.length);
                return candidates[randIndex];
            }
        }

        let bestScore = -Infinity;
        let bestMoves = [];

        for (const move of candidates) {
            const { r, c } = move;

            // Skip forbidden moves for Black if AI is Black
            if (aiPlayer === BLACK && game.doubleThreeRule && game.isDoubleThree(r, c)) {
                continue;
            }

            // Evaluate move score
            let score = 0;

            // Offense score (AI playing here)
            board[r][c] = aiPlayer;
            const offenseScore = this.evaluatePosition(board, size, r, c, aiPlayer);
            board[r][c] = EMPTY;

            // Defense score (Opponent playing here)
            board[r][c] = opponent;
            const defenseScore = this.evaluatePosition(board, size, r, c, opponent);
            board[r][c] = EMPTY;

            // Weight calculation based on difficulty
            if (difficulty === 'hard') {
                // Defensive priority in hard mode if opponent has major threat
                if (defenseScore >= this.SCORES.OPEN_FOUR || defenseScore >= this.SCORES.FOUR) {
                    score = defenseScore * 1.3 + offenseScore;
                } else {
                    score = offenseScore * 1.1 + defenseScore;
                }
            } else if (difficulty === 'medium') {
                score = offenseScore + defenseScore * 0.9;
            } else {
                score = offenseScore * 0.7 + defenseScore * 0.5 + Math.random() * 50;
            }

            // Positional bias towards center
            const centerDist = Math.abs(r - Math.floor(size / 2)) + Math.abs(c - Math.floor(size / 2));
            score -= centerDist * 2;

            if (score > bestScore) {
                bestScore = score;
                bestMoves = [move];
            } else if (score === bestScore) {
                bestMoves.push(move);
            }
        }

        if (bestMoves.length === 0) {
            return candidates[0] || { r: 7, c: 7 };
        }

        // Pick randomly among top tied moves for natural feel
        const chosen = bestMoves[Math.floor(Math.random() * bestMoves.length)];
        return chosen;
    }

    // Get candidate cells (cells within distance 2 of existing stones)
    getCandidateMoves(board, size) {
        const candidates = [];
        const visited = Array.from({ length: size }, () => Array(size).fill(false));
        let hasStones = false;

        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (board[r][c] !== EMPTY) {
                    hasStones = true;
                    // Add surrounding cells in radius 2
                    for (let dr = -2; dr <= 2; dr++) {
                        for (let dc = -2; dc <= 2; dc++) {
                            const nr = r + dr;
                            const nc = c + dc;
                            if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr][nc] === EMPTY && !visited[nr][nc]) {
                                visited[nr][nc] = true;
                                candidates.push({ r: nr, c: nc });
                            }
                        }
                    }
                }
            }
        }

        if (!hasStones) return [];
        return candidates;
    }

    // Heuristic pattern scoring for a placed stone at (r, c)
    evaluatePosition(board, size, r, c, player) {
        let totalScore = 0;
        const directions = [
            [0, 1],  // Horizontal
            [1, 0],  // Vertical
            [1, 1],  // Diagonal \
            [1, -1]  // Diagonal /
        ];

        for (const [dr, dc] of directions) {
            let count = 1;
            let openEnds = 0;

            // Positive direction
            let step = 1;
            while (true) {
                const nr = r + dr * step;
                const nc = c + dc * step;
                if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
                if (board[nr][nc] === player) {
                    count++;
                    step++;
                } else {
                    if (board[nr][nc] === EMPTY) openEnds++;
                    break;
                }
            }

            // Negative direction
            step = 1;
            while (true) {
                const nr = r - dr * step;
                const nc = c - dc * step;
                if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
                if (board[nr][nc] === player) {
                    count++;
                    step++;
                } else {
                    if (board[nr][nc] === EMPTY) openEnds++;
                    break;
                }
            }

            // Score matching pattern
            if (count >= 5) {
                totalScore += this.SCORES.FIVE;
            } else if (count === 4) {
                if (openEnds === 2) totalScore += this.SCORES.OPEN_FOUR;
                else if (openEnds === 1) totalScore += this.SCORES.FOUR;
            } else if (count === 3) {
                if (openEnds === 2) totalScore += this.SCORES.OPEN_THREE;
                else if (openEnds === 1) totalScore += this.SCORES.THREE;
            } else if (count === 2) {
                if (openEnds === 2) totalScore += this.SCORES.OPEN_TWO;
                else if (openEnds === 1) totalScore += this.SCORES.TWO;
            }
        }

        return totalScore;
    }
}

const gomokuAI = new GomokuAI();

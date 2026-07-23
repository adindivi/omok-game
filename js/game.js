/**
 * Gomoku Core Game Logic & Rules Engine
 */
const EMPTY = 0;
const BLACK = 1;
const WHITE = 2;

class GomokuGame {
    constructor(size = 15, doubleThreeRule = true) {
        this.size = size;
        this.doubleThreeRule = doubleThreeRule;
        this.reset();
    }

    reset() {
        this.board = Array.from({ length: this.size }, () => Array(this.size).fill(EMPTY));
        this.turn = BLACK; // Black plays first
        this.history = [];
        this.redoStack = [];
        this.isGameOver = false;
        this.winner = null;
        this.winningLine = null;
        this.startTime = Date.now();
        this.moveTimes = [];
    }

    // Attempt to make a move at (r, c)
    makeMove(r, c) {
        if (this.isGameOver || r < 0 || r >= this.size || c < 0 || c >= this.size) {
            return { success: false, reason: 'invalid_pos' };
        }

        if (this.board[r][c] !== EMPTY) {
            return { success: false, reason: 'occupied' };
        }

        // Check 3-3 restriction for Black if rule is enabled
        if (this.turn === BLACK && this.doubleThreeRule && this.isDoubleThree(r, c)) {
            return { success: false, reason: 'double_three' };
        }

        // Place stone
        this.board[r][c] = this.turn;
        const move = { r, c, player: this.turn, timestamp: Date.now() };
        this.history.push(move);
        this.redoStack = []; // clear redo on new move

        // Check for Win
        const winResult = this.checkWin(r, c, this.turn);
        if (winResult.win) {
            this.isGameOver = true;
            this.winner = this.turn;
            this.winningLine = winResult.line;
        } else if (this.history.length === this.size * this.size) {
            this.isGameOver = true;
            this.winner = EMPTY; // Draw
        } else {
            // Switch Turn
            this.turn = this.turn === BLACK ? WHITE : BLACK;
        }

        return { success: true, move, isGameOver: this.isGameOver, winner: this.winner, winningLine: this.winningLine };
    }

    // Undo last move
    undo() {
        if (this.history.length === 0) return null;
        
        const lastMove = this.history.pop();
        this.board[lastMove.r][lastMove.c] = EMPTY;
        this.redoStack.push(lastMove);
        
        this.isGameOver = false;
        this.winner = null;
        this.winningLine = null;
        this.turn = lastMove.player;
        
        return lastMove;
    }

    // Redo move
    redo() {
        if (this.redoStack.length === 0) return null;
        
        const move = this.redoStack.pop();
        return this.makeMove(move.r, move.c);
    }

    // Check if (r, c) completes 5 or more stones in a row for player
    checkWin(r, c, player) {
        const directions = [
            [[0, 1], [0, -1]],   // Horizontal
            [[1, 0], [-1, 0]],   // Vertical
            [[1, 1], [-1, -1]],   // Diagonal \
            [[1, -1], [-1, 1]]   // Diagonal /
        ];

        for (const dirPair of directions) {
            let line = [{ r, c }];
            
            for (const [dr, dc] of dirPair) {
                let nr = r + dr;
                let nc = c + dc;
                while (nr >= 0 && nr < this.size && nc >= 0 && nc < this.size && this.board[nr][nc] === player) {
                    line.push({ r: nr, c: nc });
                    nr += dr;
                    nc += dc;
                }
            }

            if (line.length >= 5) {
                return { win: true, line };
            }
        }

        return { win: false, line: null };
    }

    // Double-Three (3-3) Forbidden Move Detection for Black
    isDoubleThree(r, c) {
        // Temporarily place black stone
        this.board[r][c] = BLACK;
        
        let openThreeCount = 0;
        const directions = [
            [0, 1],  // Horizontal
            [1, 0],  // Vertical
            [1, 1],  // Diagonal \
            [1, -1]  // Diagonal /
        ];

        for (const [dr, dc] of directions) {
            if (this.isOpenThreeInDir(r, c, dr, dc)) {
                openThreeCount++;
            }
        }

        // Revert temporary move
        this.board[r][c] = EMPTY;

        return openThreeCount >= 2;
    }

    isOpenThreeInDir(r, c, dr, dc) {
        // Check 6-cell window around (r, c) along direction (dr, dc)
        // An open-three is a pattern that can form an unblocked open-four in one move.
        // E.g., .XXX. or .X.XX. or .XX.X.
        
        const line = [];
        for (let i = -4; i <= 4; i++) {
            const nr = r + dr * i;
            const nc = c + dc * i;
            if (nr >= 0 && nr < this.size && nc >= 0 && nc < this.size) {
                line.push({ idx: i, val: this.board[nr][nc] });
            } else {
                line.push({ idx: i, val: -1 }); // Out of bounds
            }
        }

        // Test if placing an additional black stone anywhere on this line creates a perfect open-four (.XXXX.)
        // where (r, c) (idx 0) is part of it.
        for (let i = -3; i <= 3; i++) {
            if (i === 0) continue;
            const target = line.find(cell => cell.idx === i);
            if (target && target.val === EMPTY) {
                // Temporarily place black at target
                const targetNr = r + dr * i;
                const targetNc = c + dc * i;
                this.board[targetNr][targetNc] = BLACK;

                const isOpenFour = this.isOpenFourInDir(r, c, dr, dc);
                
                // Revert
                this.board[targetNr][targetNc] = EMPTY;

                if (isOpenFour) {
                    return true;
                }
            }
        }

        return false;
    }

    isOpenFourInDir(r, c, dr, dc) {
        // Check if there is an unblocked 4-in-a-row with empty spaces on BOTH ends (.XXXX.)
        let count = 1;
        let posEnd = 1;
        let negEnd = 1;

        // Positive direction
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < this.size && nc >= 0 && nc < this.size && this.board[nr][nc] === BLACK) {
            count++;
            nr += dr;
            nc += dc;
        }
        const posEmpty = (nr >= 0 && nr < this.size && nc >= 0 && nc < this.size && this.board[nr][nc] === EMPTY);

        // Negative direction
        nr = r - dr;
        nc = c - dc;
        while (nr >= 0 && nr < this.size && nc >= 0 && nc < this.size && this.board[nr][nc] === BLACK) {
            count++;
            nr -= dr;
            nc -= dc;
        }
        const negEmpty = (nr >= 0 && nr < this.size && nc >= 0 && nc < this.size && this.board[nr][nc] === EMPTY);

        return count === 4 && posEmpty && negEmpty;
    }

    getValidMoves() {
        const moves = [];
        for (let r = 0; r < this.size; r++) {
            for (let c = 0; c < this.size; c++) {
                if (this.board[r][c] === EMPTY) {
                    if (this.turn === BLACK && this.doubleThreeRule && this.isDoubleThree(r, c)) {
                        continue; // Forbidden move
                    }
                    moves.push({ r, c });
                }
            }
        }
        return moves;
    }
}

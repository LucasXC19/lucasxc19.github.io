/* =========================================================================
 * SCRIPT.JS - JOGO CAMPO MINADO
 * ========================================================================= */

// --- PRESETS CONTROLADOS (SEM DIGITAÇÃO LIVRE) ---
// A chance no 1º clique é exatamente mines / (rows * cols).
const PRESETS = [
    { id: 'leve', label: 'Leve (10×10 • 10💣)', rows: 10, cols: 10, mines: 10 },
    { id: 'classico', label: 'Clássico (8×8 • 10💣)', rows: 8, cols: 8, mines: 10 },
    { id: 'tatico', label: 'Tático (12×10 • 18💣)', rows: 12, cols: 10, mines: 18 },
    { id: 'desafiador', label: 'Desafiador (16×12 • 36💣)', rows: 16, cols: 12, mines: 36 },
    { id: 'pressao', label: 'Pressão (16×16 • 56💣)', rows: 16, cols: 16, mines: 56 }
];

// --- CONFIGURAÇÕES ATIVAS DO TABULEIRO ---
let activePresetId = 'classico';
let ROW = 8;
let COL = 8;
let MINES = 10;

// --- ESTADO GLOBAL DO JOGO ---
let board = [];
let minesLocation = [];
let gameOver = false;
let gameWon = false;
let timerStarted = false;
let elapsedSeconds = 0;
let timerInterval = null;

// --- UTILITÁRIOS DE DIFICULDADE E ORIENTAÇÃO ---
function getFirstClickChancePercent(rows, cols, mines) {
    const total = rows * cols;
    if (!total) return '0,0%';
    return `${((mines / total) * 100).toFixed(1).replace('.', ',')}%`;
}

function orientDimensionsForViewport(rows, cols) {
    if (rows === cols) return { rows, cols };
    const prefersPortrait = window.innerWidth < 768;
    const isCurrentlyPortrait = rows > cols;
    return prefersPortrait === isCurrentlyPortrait
        ? { rows, cols }
        : { rows: cols, cols: rows };
}

// --- ELEMENTOS DE INTERFACE (MENU SUSPENSO, TRANSPOR, TIMER E MODAL) ---
function getOrCreateHeaderUI() {
    const boardElement = document.getElementById('board');
    if (!boardElement || !boardElement.parentElement) return;

    let toolbar = document.getElementById('controlsToolbar');
    if (!toolbar) {
        toolbar = document.createElement('div');
        toolbar.id = 'controlsToolbar';
        toolbar.className = 'controls-toolbar';
        toolbar.innerHTML = `
            <select id="presetSelect" class="preset-select" aria-label="Selecionar dificuldade"></select>
            <button id="btnTransposeBoard" class="btn-transpose" type="button"></button>
            <div id="timer" class="game-timer" aria-live="polite">00:00</div>
        `;
        boardElement.parentElement.insertBefore(toolbar, boardElement);

        const selectEl = document.getElementById('presetSelect');
        PRESETS.forEach((preset) => {
            const option = document.createElement('option');
            option.value = preset.id;
            option.textContent = preset.label;
            selectEl.appendChild(option);
        });

        selectEl.addEventListener('change', (e) => {
            selectPreset(e.target.value);
        });

        document.getElementById('btnTransposeBoard').addEventListener('click', () => {
            if (ROW === COL) return;
            const prevRow = ROW;
            ROW = COL;
            COL = prevRow;
            startGame();
        });
    }

    let statusRow = document.getElementById('statusRow');
    if (!statusRow) {
        statusRow = document.createElement('div');
        statusRow.id = 'statusRow';
        statusRow.className = 'status-row';
        statusRow.innerHTML = `
            <span id="modeSummaryText"></span>
            <div id="postGameActions" class="post-game-actions">
                <button id="btnShowSummaryAgain" class="btn-secondary-sm" type="button">Resultado</button>
                <button id="btnQuickRestart" class="btn-primary-sm" type="button">Reiniciar</button>
            </div>
        `;
        boardElement.parentElement.insertBefore(statusRow, boardElement);

        document.getElementById('btnShowSummaryAgain').addEventListener('click', () => {
            showEndModal(gameWon);
        });
        document.getElementById('btnQuickRestart').addEventListener('click', () => {
            startGame();
        });
    }

    updateControlsUI();
}

function updateControlsUI() {
    const selectEl = document.getElementById('presetSelect');
    if (selectEl) {
        selectEl.value = activePresetId;
    }

    const summaryEl = document.getElementById('modeSummaryText');
    if (summaryEl) {
        const shapeLabel = ROW === COL ? 'Quadrado' : (ROW > COL ? 'Vertical' : 'Horizontal');
        const chance = getFirstClickChancePercent(ROW, COL, MINES);
        summaryEl.textContent = `${ROW}×${COL} (${shapeLabel}) • ${MINES}💣 • Risco inicial: ${chance}`;
    }

    const transposeBtn = document.getElementById('btnTransposeBoard');
    if (transposeBtn) {
        const isRectangular = ROW !== COL;
        transposeBtn.disabled = !isRectangular;
        transposeBtn.textContent = isRectangular ? 'Transpor ↔' : 'Quadrado';
        transposeBtn.title = isRectangular
            ? `Alternar de ${ROW}×${COL} para ${COL}×${ROW}`
            : 'Disponível apenas para grades retangulares';
    }
}

function selectPreset(presetId) {
    const chosen = PRESETS.find((p) => p.id === presetId);
    if (!chosen) return;

    activePresetId = chosen.id;
    const oriented = orientDimensionsForViewport(chosen.rows, chosen.cols);
    ROW = oriented.rows;
    COL = oriented.cols;
    MINES = chosen.mines;

    startGame();
}

function setPostGameActionsVisible(visible) {
    const actionsBar = document.getElementById('postGameActions');
    if (actionsBar) {
        actionsBar.classList.toggle('visible', visible);
    }
}

function getOrCreateEndOverlay() {
    let overlay = document.getElementById('endGameOverlay');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'endGameOverlay';
    overlay.className = 'end-game-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
        <div class="end-game-card">
            <h2 id="endGameTitle" class="end-game-title"></h2>
            <p id="endGameMessage" class="end-game-message"></p>
            <div class="end-game-actions">
                <button id="btnViewBoard" class="btn-modal-secondary" type="button">Ver tabuleiro</button>
                <button id="btnRestartGame" class="btn-modal-primary" type="button">Jogar novamente</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById('btnViewBoard').addEventListener('click', () => {
        hideEndModal();
        setPostGameActionsVisible(true);
    });

    document.getElementById('btnRestartGame').addEventListener('click', () => {
        startGame();
    });

    return overlay;
}

function formatTime(totalSeconds) {
    const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const secs = String(totalSeconds % 60).padStart(2, '0');
    return `${mins}:${secs}`;
}

function updateTimerDisplay() {
    const timerEl = document.getElementById('timer');
    if (timerEl) {
        timerEl.textContent = formatTime(elapsedSeconds);
    }
}

function startTimer() {
    if (timerStarted || timerInterval !== null) return;
    timerStarted = true;
    timerInterval = setInterval(() => {
        elapsedSeconds++;
        updateTimerDisplay();
    }, 1000);
}

function stopTimer() {
    if (timerInterval !== null) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function resetTimer() {
    stopTimer();
    timerStarted = false;
    elapsedSeconds = 0;
    updateTimerDisplay();
}

function showEndModal(isVictory) {
    const overlay = getOrCreateEndOverlay();
    const titleEl = document.getElementById('endGameTitle');
    const msgEl = document.getElementById('endGameMessage');

    if (isVictory) {
        titleEl.textContent = 'Vitória!';
        msgEl.textContent = `Você limpou todas as áreas seguras em ${formatTime(elapsedSeconds)}.`;
    } else {
        titleEl.textContent = 'Game Over!';
        msgEl.textContent = `Você acertou uma mina após ${formatTime(elapsedSeconds)}.`;
    }

    overlay.classList.add('visible');
}

function hideEndModal() {
    const overlay = document.getElementById('endGameOverlay');
    if (overlay) {
        overlay.classList.remove('visible');
    }
}

/**
 * INICIALIZAÇÃO E RESET DO JOGO
 */
function startGame() {
    const boardElement = document.getElementById('board');
    if (!boardElement) return;

    boardElement.style.gridTemplateColumns = `repeat(${COL}, minmax(0, 1fr))`;
    boardElement.style.gridTemplateRows = '';
    boardElement.innerHTML = '';

    board = [];
    minesLocation = [];
    gameOver = false;
    gameWon = false;

    getOrCreateHeaderUI();
    setPostGameActionsVisible(false);
    hideEndModal();
    resetTimer();

    // 1. CRIAÇÃO DA ESTRUTURA DE DADOS E ELEMENTOS VISUAIS
    for (let r = 0; r < ROW; r++) {
        let row = [];
        for (let c = 0; c < COL; c++) {
            let cell = {
                r, c,
                mine: false,
                revealed: false,
                flagged: false,
                neighborMines: 0
            };
            row.push(cell);

            let cellElement = document.createElement('div');
            cellElement.id = `${r}-${c}`;
            cellElement.classList.add('cell');

            cellElement.addEventListener('click', () => revealCell(r, c));
            cellElement.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                toggleFlag(r, c);
            });
            boardElement.appendChild(cellElement);
        }
        board.push(row);
    }

    // 2. DISTRIBUIÇÃO ALEATÓRIA DE MINAS (SEM REALOCAÇÃO)
    let minesPlanted = 0;
    while (minesPlanted < MINES) {
        let r = Math.floor(Math.random() * ROW);
        let c = Math.floor(Math.random() * COL);
        if (!board[r][c].mine) {
            board[r][c].mine = true;
            minesLocation.push(`${r}-${c}`);
            minesPlanted++;
        }
    }

    // 3. PROCESSAMENTO DE VIZINHANÇA
    for (let r = 0; r < ROW; r++) {
        for (let c = 0; c < COL; c++) {
            if (board[r][c].mine) continue;

            let mines = 0;
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    let nr = r + dr;
                    let nc = c + dc;
                    if (nr >= 0 && nr < ROW && nc >= 0 && nc < COL) {
                        if (board[nr][nc].mine) mines++;
                    }
                }
            }
            board[r][c].neighborMines = mines;
        }
    }
}

function checkVictory() {
    const totalSafeCells = ROW * COL - MINES;
    let revealedSafeCells = 0;

    for (let r = 0; r < ROW; r++) {
        for (let c = 0; c < COL; c++) {
            if (!board[r][c].mine && board[r][c].revealed) {
                revealedSafeCells++;
            }
        }
    }

    if (revealedSafeCells === totalSafeCells) {
        gameWon = true;
        gameOver = true;
        stopTimer();
        setTimeout(() => showEndModal(true), 120);
    }
}

function revealAllMines() {
    for (let r = 0; r < ROW; r++) {
        for (let c = 0; c < COL; c++) {
            let cell = board[r][c];
            if (cell && cell.mine) {
                const element = document.getElementById(`${r}-${c}`);
                if (element) {
                    element.classList.remove('flagged');
                    element.classList.add('mine');
                    element.innerText = '💣';
                }
            }
        }
    }

    setTimeout(() => showEndModal(false), 150);
}

function revealCell(r, c) {
    if (gameOver || gameWon) return;

    let cell = board[r][c];
    if (cell.revealed || cell.flagged) return;

    startTimer();

    cell.revealed = true;
    let element = document.getElementById(`${r}-${c}`);
    element.classList.add('revealed');

    if (cell.mine) {
        gameOver = true;
        stopTimer();
        revealAllMines();
        return;
    }

    if (cell.neighborMines > 0) {
        element.innerText = cell.neighborMines;
    } else {
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                let nr = r + dr;
                let nc = c + dc;
                if (nr >= 0 && nr < ROW && nc >= 0 && nc < COL) {
                    revealCell(nr, nc);
                }
            }
        }
    }

    if (!gameOver && !gameWon) {
        checkVictory();
    }
}

function toggleFlag(r, c) {
    if (gameOver || gameWon) return;

    let cell = board[r][c];
    if (cell.revealed) return;

    startTimer();

    cell.flagged = !cell.flagged;
    let element = document.getElementById(`${r}-${c}`);
    element.classList.toggle('flagged');
    element.innerText = cell.flagged ? '🚩' : '';
}

// --- INICIALIZAÇÃO AUTOMÁTICA ---
startGame();
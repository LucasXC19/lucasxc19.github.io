/* =========================================================================
 * SCRIPT.JS - JOGO CAMPO MINADO
 * =========================================================================
 * Este arquivo contém toda a lógica de controle do jogo, incluindo a geração do tabuleiro, distribuição de minas, cálculo de proximidade e interação com o usuário.
 ========================================================================= */

// --- CONFIGURAÇÕES GERAIS DO TABULEIRO ---
const ROW = 8;       // Número de linhas
const COL = 8;       // Número de colunas
const MINES = 10;    // Quantidade total de minas escondidas

// --- ESTADO GLOBAL DO JOGO ---
let board = [];          // Matriz bidimensional que armazena os objetos das células
let minesLocation = [];  // Array auxiliar com as coordenadas das minas (formato "linha-coluna")

/**
 * INICIALIZAÇÃO E RESET DO JOGO
 * Função responsável por limpar o tabuleiro anterior,
 * resetar as variáveis de estado e reconstruir a interface.
 */
function startGame() {
    const boardElement = document.getElementById('board');
    // Ajusta o grid CSS dinamicamente com base no número de colunas e espaço disponível
    boardElement.style.gridTemplateColumns = `repeat(${COL}, minmax(0, 1fr))`;
    boardElement.style.gridTemplateRows = `repeat(${ROW}, minmax(0, 1fr))`;
    boardElement.innerHTML = ''; // Limpa os elementos visuais antigos
    board = [];
    minesLocation = [];

    // 1. CRIAÇÃO DA ESTRUTURA DE DADOS E ELEMENTOS VISUAIS
    for (let r = 0; r < ROW; r++) {
        let row = [];
        for (let c = 0; c < COL; c++) {
            // Objeto que define o estado lógico de cada célula
            let cell = {
                r, c,
                mine: false,          // Define se há uma mina
                revealed: false,      // Define se a célula já foi clicada/revelada
                flagged: false,       // Define se o jogador colocou uma bandeira
                neighborMines: 0      // Contador de minas adjacentes
            };
            row.push(cell);

            // Criação do elemento HTML da célula
            let cellElement = document.createElement('div');
            cellElement.id = `${r}-${c}`; // ID único para fácil recuperação no DOM
            cellElement.classList.add('cell');

            // Associação de eventos de mouse (Click Esquerdo para revelar, Direito para bandeira)
            cellElement.addEventListener('click', () => revealCell(r, c));
            cellElement.addEventListener('contextmenu', (e) => {
                e.preventDefault(); // Bloqueia o menu de contexto padrão do navegador
                toggleFlag(r, c);
            });
            boardElement.appendChild(cellElement);
        }
        board.push(row);
    }

    // 2. DISTRIBUIÇÃO ALEATÓRIA DE MINAS
    let minesPlanted = 0;
    while (minesPlanted < MINES) {
        let r = Math.floor(Math.random() * ROW);
        let c = Math.floor(Math.random() * COL);
        // Garante que não será colocada mais de uma mina na mesma posição
        if (!board[r][c].mine) {
            board[r][c].mine = true;
            minesLocation.push(`${r}-${c}`);
            minesPlanted++;
        }
    }

    // 3. PROCESSAMENTO DE VIZINHANÇA (CÁLCULO DE PROXIMIDADE)
    // Varre o tabuleiro para contar quantas minas cercam cada célula segura
    for (let r = 0; r < ROW; r++) {
        for (let c = 0; c < COL; c++) {
            if (board[r][c].mine) continue; // Pula o cálculo se a própria célula for uma mina

            let mines = 0;
            // Verifica as 8 células ao redor (redor imediato)
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    let nr = r + dr;
                    let nc = c + dc;
                    // Verifica se a coordenada vizinha está dentro dos limites do tabuleiro
                    if (nr >= 0 && nr < ROW && nc >= 0 && nc < COL) {
                        if (board[nr][nc].mine) mines++;
                    }
                }
            }
            board[r][c].neighborMines = mines;
        }
    }
}

// Função responsável por percorrer todo o tabuleiro ao final do jogo para expor a posição de todas as bombas na tela.
function revealAllMines() {
    let minesFound = 0;
    for (let r = 0; r < ROW; r++) {
        for (let c = 0; c < COL; c++) {
            let cell = board[r][c];

            // Verifica se a célula existe e é uma mina
            if (cell && cell.mine) {
                minesFound++;
                console.log(`Mina encontrada na posição (${r}, ${c})`);

                const element = document.getElementById(`${r}-${c}`);
                console.log('Elemento em', r, c, ':', element);
                if (element) {
                    element.classList.remove('flagged');
                    element.classList.add('mine');
                    element.innerText = '💣';
                } else {
                    console.warn(`Elemento visual não encontrado para a mina em (${r}, ${c})`);
                }
            }
        }
    }
    console.log(`Total de minas processadas: ${minesFound}`);

    setTimeout(() => {
        alert('Game Over!');
        startGame();
    }, 50);
}

/**
 * LÓGICA DE REVELAÇÃO DE CÉLULAS
 * Processa a ação do jogador ao clicar em uma célula.
 * Inclui propagação em cascata para áreas vazias.
 */
function revealCell(r, c) {
    let cell = board[r][c];
    // Impede a ação se a célula já estiver aberta ou marcada com bandeira
    if (cell.revealed || cell.flagged) return;

    cell.revealed = true;
    let element = document.getElementById(`${r}-${c}`);
    element.classList.add('revealed');

    // Condição de Derrota: O jogador clicou em uma mina
    if (cell.mine) {
        revealAllMines();
        return;
    }

    // Exibe o número de minas vizinhas, se houver
    if (cell.neighborMines > 0) {
        element.innerText = cell.neighborMines;
    } else {
        // Condição de Propagação (Flood Fill): Se for uma célula vazia (0 minas),
        // revela automaticamente todas as células vizinhas não reveladas.
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                let nr = r + dr;
                let nc = c + dc;
                if (nr >= 0 && nr < ROW && nc >= 0 && nc < COL) {
                    revealCell(nr, nc); // Chamada recursiva para espalhar a revelação
                }
            }
        }
    }
}

/**
 * GERENCIAMENTO DE BANDEIRAS (FLAG)
 * Alterna o estado de marcação de uma célula para auxiliar o jogador.
 */
function toggleFlag(r, c) {
    let cell = board[r][c];
    // Não é possível colocar bandeira em células que já foram reveladas
    if (cell.revealed) return;

    cell.flagged = !cell.flagged; // Inverte o estado booleano
    let element = document.getElementById(`${r}-${c}`);
    element.classList.toggle('flagged');
    element.innerText = cell.flagged ? '🚩' : ''; // Aplica ou remove o emoji visual
}

// --- INICIALIZAÇÃO AUTOMÁTICA ---
// Inicia a primeira partida assim que o script é carregado
startGame();

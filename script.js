// Lista de projetos. Para adicionar novos minissites, basta acrescentar um objeto aqui.
const PROJETOS = [
  {
    imagem: "./assets/card_rotina-2-minutos.jpeg",
    icone: "⏱️",
    badge: "Utilitário",
    titulo: "Rotina 2 Minutos",
    descricao: "Acompanhe hábitos diários divididos entre Corpo, Mente e Ambiente sem pressão.",
    url: "./rotina-2-minutos/",
    acao: "Abrir minissite →"
  },
  {
    imagem: "./assets/card_campo-minado.jpeg",
    icone: "💣",
    badge: "Jogo Web",
    titulo: "Campo Minado",
    descricao: "Jogue Campo Minado diretamente no navegador de forma clássica.",
    url: "./campo-minado/",
    acao: "Jogar agora →"
  },
  {
    imagem: "./assets/card_tabuleirinho-web.png",
    icone: "🎲",
    badge: "Jogo Web",
    titulo: "Tabuleirinho Web",
    descricao: "Jogo Match-3 ambientado em Salvador, com fases, obstáculos, combos e retorno ao hub.",
    url: "./tabuleirinho-web/",
    acao: "Jogar agora →"
  },
  {
    imagem: "./assets/card_tabuleirinho.jpeg",
    icone: "📱",
    badge: "Android • APK",
    titulo: "Tabuleirinho (APK)",
    descricao: "Versão empacotada para instalação direta no Android.",
    url: "./tabuleirinho/",
    acao: "Baixar APK →"
  },
  {
    imagem: "./assets/card_qr-code.jpeg",
    icone: "📷",
    badge: "Utilitário",
    titulo: "QR Code",
    descricao: "Leia códigos pela câmera ou imagem, ou gere um QR Code e baixe em PNG.",
    url: "./leitor-qr-code/",
    acao: "Abrir ferramenta →"
  }
];

const grid = document.getElementById("cardsGrid");

if (grid) {
  grid.innerHTML = PROJETOS.map((item) => `
    <a class="card" href="${item.url}">
      <div class="card-img-wrapper">
        <img class="card-img" src="${item.imagem}" alt="${item.titulo}" loading="lazy" />
      </div>
      <div class="card-content">
        <div class="card-top">
          <span class="icon" aria-hidden="true">${item.icone}</span>
          <span class="badge">${item.badge}</span>
        </div>
        <h2>${item.titulo}</h2>
        <p>${item.descricao}</p>
        <div class="card-footer">
          <span>${item.acao}</span>
        </div>
      </div>
    </a>
  `).join("");
}

const themeBtn = document.getElementById("themeToggle");
const savedTheme = localStorage.getItem("hub_theme");

if (savedTheme === "light") {
  document.body.classList.add("light");
  if (themeBtn) themeBtn.textContent = "Tema: Claro";
}

themeBtn?.addEventListener("click", () => {
  const isLight = document.body.classList.toggle("light");
  localStorage.setItem("hub_theme", isLight ? "light" : "dark");
  themeBtn.textContent = isLight ? "Tema: Claro" : "Tema: Escuro";
});

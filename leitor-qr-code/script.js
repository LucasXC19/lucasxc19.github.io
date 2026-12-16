// --- ELEMENTOS DE NAVEGAÇÃO ENTRE ABAS ---
const tabRead = document.getElementById("tabRead");
const tabGenerate = document.getElementById("tabGenerate");
const panelRead = document.getElementById("panelRead");
const panelGenerate = document.getElementById("panelGenerate");

// --- ELEMENTOS DA ABA LER ---
const btnStart = document.getElementById("btnStart");
const btnStop = document.getElementById("btnStop");
const fileInput = document.getElementById("fileInput");
const statusText = document.getElementById("statusText");
const resultText = document.getElementById("resultText");
const btnCopy = document.getElementById("btnCopy");
const btnOpenLink = document.getElementById("btnOpenLink");

// --- ELEMENTOS DA ABA GERAR ---
const generateForm = document.getElementById("generateForm");
const qrInput = document.getElementById("qrInput");
const btnClearGenerate = document.getElementById("btnClearGenerate");
const genStatusText = document.getElementById("genStatusText");
const qrCanvasBox = document.getElementById("qrCanvasBox");
const btnDownloadQr = document.getElementById("btnDownloadQr");

let html5QrCode = null;
let isScanning = false;
let qrInstance = null;

// =========================================================================
// TROCA DE ABAS
// =========================================================================
async function switchTab(target) {
  const isRead = target === "read";

  if (tabRead && tabGenerate) {
    tabRead.classList.toggle("active", isRead);
    tabGenerate.classList.toggle("active", !isRead);
    tabRead.setAttribute("aria-selected", String(isRead));
    tabGenerate.setAttribute("aria-selected", String(!isRead));
  }

  if (panelRead && panelGenerate) {
    panelRead.classList.toggle("active", isRead);
    panelGenerate.classList.toggle("active", !isRead);
    panelRead.hidden = !isRead;
    panelGenerate.hidden = isRead;
  }

  if (!isRead && isScanning) {
    try {
      await stopCamera();
    } catch (err) {
      console.error("Erro ao parar câmera na troca de aba:", err);
    }
  }
}

tabRead?.addEventListener("click", () => {
  switchTab("read");
});

tabGenerate?.addEventListener("click", (e) => {
  e.preventDefault();
  switchTab("generate");
});

// =========================================================================
// LEITURA DE QR CODE (CÂMERA E IMAGEM)
// =========================================================================
function isValidHttpUrl(value) {
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function handleDecodedText(decodedText) {
  const clean = (decodedText || "").trim();
  resultText.value = clean;
  btnCopy.disabled = !clean;

  if (isValidHttpUrl(clean)) {
    btnOpenLink.href = clean;
    btnOpenLink.classList.remove("disabled-link");
  } else {
    btnOpenLink.href = "#";
    btnOpenLink.classList.add("disabled-link");
  }

  statusText.textContent = clean ? "QR Code lido com sucesso." : "Nenhum conteúdo encontrado.";
}

async function startCamera() {
  if (isScanning) return;
  if (!window.Html5Qrcode) {
    statusText.textContent = "Biblioteca de leitura não carregou. Verifique sua conexão.";
    return;
  }

  try {
    html5QrCode = html5QrCode || new Html5Qrcode("reader");
    statusText.textContent = "Solicitando permissão da câmera...";

    await html5QrCode.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 230, height: 230 } },
      (decodedText) => {
        handleDecodedText(decodedText);
      },
      () => {}
    );

    isScanning = true;
    btnStart.disabled = true;
    btnStop.disabled = false;
    statusText.textContent = "Câmera ativa. Aponte para um QR Code.";
  } catch (err) {
    statusText.textContent = "Não foi possível abrir a câmera. Verifique a permissão do navegador ou use HTTPS/localhost.";
  }
}

async function stopCamera() {
  if (!html5QrCode || !isScanning) return;
  try {
    await html5QrCode.stop();
    await html5QrCode.clear();
  } catch (err) {
    // Ignora falhas ao encerrar fluxo já parado
  } finally {
    isScanning = false;
    btnStart.disabled = false;
    btnStop.disabled = true;
    statusText.textContent = "Câmera desligada.";
  }
}

function createPaddedImageFile(file, paddingRatio = 0.2) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      try {
        const padX = Math.round(img.width * paddingRatio);
        const padY = Math.round(img.height * paddingRatio);
        const canvas = document.createElement("canvas");
        canvas.width = img.width + padX * 2;
        canvas.height = img.height + padY * 2;

        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, padX, padY, img.width, img.height);

        canvas.toBlob((blob) => {
          URL.revokeObjectURL(objectUrl);
          if (!blob) {
            reject(new Error("Falha ao gerar imagem com margem."));
            return;
          }
          resolve(new File([blob], "qr-padded.png", { type: "image/png" }));
        }, "image/png");
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Falha ao carregar imagem."));
    };

    img.src = objectUrl;
  });
}

fileInput?.addEventListener("change", async (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file || !window.Html5Qrcode) return;

  if (isScanning) {
    await stopCamera();
  }

  html5QrCode = html5QrCode || new Html5Qrcode("reader");
  try {
    statusText.textContent = "Lendo imagem...";
    let decodedText = "";

    try {
      decodedText = await html5QrCode.scanFile(file, true);
    } catch {
      const paddedFile = await createPaddedImageFile(file, 0.22);
      decodedText = await html5QrCode.scanFile(paddedFile, true);
    }

    handleDecodedText(decodedText);
  } catch (err) {
    console.error("Erro ao ler imagem de QR Code:", err);
    statusText.textContent = "Não foi possível ler um QR Code válido nessa imagem.";
  } finally {
    e.target.value = "";
  }
});

btnCopy?.addEventListener("click", async () => {
  if (!resultText.value) return;
  try {
    await navigator.clipboard.writeText(resultText.value);
    statusText.textContent = "Conteúdo copiado para a área de transferência.";
  } catch {
    resultText.select();
    document.execCommand("copy");
    statusText.textContent = "Conteúdo selecionado para cópia.";
  }
});

btnStart?.addEventListener("click", startCamera);
btnStop?.addEventListener("click", stopCamera);

// =========================================================================
// GERAÇÃO DE QR CODE
// =========================================================================
function setDownloadLinkFromCanvasBox() {
  const canvas = qrCanvasBox.querySelector("canvas");
  const img = qrCanvasBox.querySelector("img");

  if (canvas && canvas.width > 0 && canvas.height > 0) {
    const quietMargin = 28;
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = canvas.width + quietMargin * 2;
    exportCanvas.height = canvas.height + quietMargin * 2;

    const ctx = exportCanvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    ctx.drawImage(canvas, quietMargin, quietMargin, canvas.width, canvas.height);

    btnDownloadQr.href = exportCanvas.toDataURL("image/png");
    btnDownloadQr.classList.remove("disabled-link");
    return;
  }

  if (img && img.src) {
    btnDownloadQr.href = img.src;
    btnDownloadQr.classList.remove("disabled-link");
  }
}

function generateQrCode(text) {
  const cleanText = text.trim();
  if (!cleanText) {
    genStatusText.textContent = "Digite algum link ou texto antes de gerar.";
    return;
  }

  if (!window.QRCode) {
    genStatusText.textContent = "Biblioteca de geração não carregou. Verifique sua conexão.";
    return;
  }

  qrCanvasBox.innerHTML = "";
  btnDownloadQr.href = "#";
  btnDownloadQr.classList.add("disabled-link");

  try {
    qrInstance = new QRCode(qrCanvasBox, {
      text: cleanText,
      width: 280,
      height: 280,
      colorDark: "#0f172a",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });

    setTimeout(() => {
      setDownloadLinkFromCanvasBox();
      genStatusText.textContent = "QR Code gerado com sucesso.";
    }, 120);
  } catch (err) {
    console.error("Erro ao gerar QR Code:", err);
    genStatusText.textContent = "Não foi possível gerar o QR Code. Tente um texto menor.";
  }
}

generateForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  generateQrCode(qrInput.value);
});

btnClearGenerate?.addEventListener("click", () => {
  qrInput.value = "";
  qrCanvasBox.innerHTML = "";
  btnDownloadQr.href = "#";
  btnDownloadQr.classList.add("disabled-link");
  genStatusText.textContent = "Digite um texto ou link e clique em Gerar QR Code.";
  qrInput.focus();
});

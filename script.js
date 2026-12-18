// === CONFIGURAÇÕES FÁCEIS DE MUDAR ===
// Foto que aparece no cheat code "murilo" (sem extensão; o código tenta .jpeg, .jpg, .png, .webp...)
const FOTO_MURILO_BASE = "img/murilo";
const FOTO_GRAZI = "img/8.jpeg";

// Mosaico do cheat code "euteamo" (digitar "euteamo" no PC ou tocar 10x no texto no celular)
// Dados do embed do Picture Mosaics (o <script src=".../mosaicEmbed.js"> já está no index.html)
const MOSAICO_EMBED = {
    element: "pictureMosaicsEmbed",
    uid: "M1484961",
    pid: "p0",
    stor: "s7/v136"
};

// === VARIÁVEIS GLOBAIS ===
const photos = [
    "img/meu_amor.jpeg", "img/nois.jpeg", "img/2.jpeg",
    "img/3.jpeg", "img/4.jpeg", "img/5.jpeg", "img/7.jpeg",
    "img/9.jpeg", "img/10.jpeg", "img/11.jpeg", "img/12.jpeg"
];
let currentPhotoIndex = 0;
let clickCount = 0;
let eggActive = false;

// Atenção: Mês 3 no JS é ABRIL. Se o namoro começou em Março, mude para 2.
const startDate = new Date(2026, 3, 16, 22, 0, 0);

const message = "fiz esse site enquanto vc tava na aula da USP só pra lembrar o quanto você é especial pra mim.";
let messageIndex = 0;
const typingSpeed = 35;

// === FUNÇÕES PRINCIPAIS ===
function typeWriter() {
    if (messageIndex < message.length) {
        document.getElementById("typewriter").innerHTML += message.charAt(messageIndex);
        messageIndex++;
        setTimeout(typeWriter, typingSpeed);
    }
}

function updateTimer() {
    const now = new Date();
    const diff = now - startDate;

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / 1000 / 60) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    document.getElementById("days").innerText = days;
    document.getElementById("hours").innerText = hours;
    document.getElementById("minutes").innerText = minutes;
    document.getElementById("seconds").innerText = seconds;
}

function togglePhoto() {
    const imgElement = document.getElementById("mainPhoto");
    imgElement.classList.add("fade-out");

    setTimeout(() => {
        currentPhotoIndex = (currentPhotoIndex + 1) % photos.length;
        imgElement.src = photos[currentPhotoIndex];
        imgElement.classList.remove("fade-out");
    }, 200);
}

function createHearts() {
    for (let i = 0; i < 15; i++) {
        setTimeout(() => {
            const heart = document.createElement("div");
            heart.classList.add("heart-particle");
            heart.innerHTML = ["❤️", "💖", "✨", "💕"][Math.floor(Math.random() * 4)];
            heart.style.left = Math.random() * 100 + "vw";
            heart.style.animationDuration = (Math.random() * 2 + 3) + "s";
            document.body.appendChild(heart);

            setTimeout(() => {
                heart.remove();
            }, 5000);
        }, i * 100);
    }
}

function spawnHiddenRing() {
    if (eggActive) return;
    eggActive = true;

    const ring = document.createElement("div");
    ring.className = "hidden-ring";
    ring.textContent = "💍";

    const randomX = Math.floor(Math.random() * 75) + 10;
    const randomY = Math.floor(Math.random() * 75) + 10;
    ring.style.left = `${randomX}vw`;
    ring.style.top = `${randomY}vh`;

    const abrirPergunta = (e) => {
        e.stopPropagation();
        ring.removeEventListener("click", abrirPergunta);
        ring.classList.add("ring-box");
        ring.replaceChildren();

        const pergunta = document.createElement("span");
        pergunta.textContent = "casa cmg?";

        const opcoes = document.createElement("div");
        opcoes.className = "ring-options";

        const btnSim = document.createElement("button");
        btnSim.type = "button";
        btnSim.textContent = "sim!";

        const btnNao = document.createElement("button");
        btnNao.type = "button";
        btnNao.textContent = "não";

        const falasNao = ["tem certeza?", "errou o botão", "tenta de novo", "nem pensar", "vai no sim"];
        let fugas = 0;

        const fugir = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();

            fugas++;
            btnNao.textContent = falasNao[fugas % falasNao.length];
            btnNao.style.position = "fixed";
            btnNao.style.zIndex = "1000001";

            const maxX = Math.max(20, window.innerWidth - btnNao.offsetWidth - 24);
            const maxY = Math.max(20, window.innerHeight - btnNao.offsetHeight - 24);

            btnNao.style.left = `${Math.floor(Math.random() * maxX) + 12}px`;
            btnNao.style.top = `${Math.floor(Math.random() * maxY) + 12}px`;
        };

        btnNao.addEventListener("pointerdown", fugir);
        btnNao.addEventListener("click", fugir);

        btnSim.addEventListener("click", (ev) => {
            ev.stopPropagation();
            btnNao.remove();
            ring.replaceChildren();
            ring.className = "hidden-ring ring-celebration";

            const img = document.createElement("img");
            img.src = "img/lindinhos.jpeg";
            img.alt = "comemoração";
            img.style.width = "130px";
            img.style.height = "130px";
            img.style.objectFit = "cover";
            img.style.borderRadius = "12px";
            img.style.display = "block";
            img.style.margin = "0 auto 10px auto";

            const texto = document.createElement("div");
            texto.textContent = "OMGGG ESTAMOS CASADOS ❤❤";

            const dica = document.createElement("small");
            dica.textContent = "(toque para fechar)";
            dica.style.display = "block";
            dica.style.opacity = "0.7";
            dica.style.marginTop = "6px";

            ring.appendChild(img);
            ring.appendChild(texto);
            ring.appendChild(dica);
            createHearts();

            setTimeout(() => {
                ring.addEventListener("click", () => {
                    ring.remove();
                    eggActive = false;
                }, { once: true });
            }, 300);
        });

        opcoes.appendChild(btnSim);
        opcoes.appendChild(btnNao);
        ring.appendChild(pergunta);
        ring.appendChild(opcoes);
    };

    ring.addEventListener("click", abrirPergunta);
    document.body.appendChild(ring);
}

// === CARREGA IMAGEM TENTANDO VÁRIAS EXTENSÕES ===
// Serve pra quando o arquivo é .jpg / .png / .JPG etc. e o código esperava .jpeg.
// Se nenhuma funcionar, chama onFalha() e mostra no console quais caminhos foram tentados.
function carregarImagemComFallback(img, caminhos, onFalha) {
    let i = 0;
    const tentadas = [];

    img.onerror = () => {
        tentadas.push(caminhos[i]);
        i++;
        if (i < caminhos.length) {
            img.src = caminhos[i];
        } else {
            img.onerror = null;
            console.warn("[site] Nenhuma imagem encontrada. Tentei:", tentadas);
            if (typeof onFalha === "function") onFalha(tentadas);
        }
    };

    img.src = caminhos[0];
}

function caminhosComExtensoes(base) {
    return [".jpeg", ".jpg", ".png", ".webp", ".JPG", ".JPEG", ".PNG"].map((ext) => base + ext);
}

// === MOSAICO DO AMOR (cheat code "euteamo") ===
function iniciarMosaicoAmor() {
    if (document.getElementById("mosaicoOverlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "mosaicoOverlay";
    overlay.className = "mosaico-overlay";

    const titulo = document.createElement("h2");
    titulo.textContent = "feito com todas as nossas fotinhas ♡";

    // O Pmframe procura esse elemento pelo id, então ele precisa estar no DOM antes do init()
    const embed = document.createElement("div");
    embed.id = MOSAICO_EMBED.element;
    embed.className = "mosaico-embed";

    const btnFechar = document.createElement("button");
    btnFechar.type = "button";
    btnFechar.className = "mosaico-fechar";
    btnFechar.textContent = "voltar ✕";

    const dica = document.createElement("p");
    dica.className = "mosaico-dica";
    dica.textContent = "(aperte Esc ou toque fora do mosaico para voltar)";

    overlay.appendChild(titulo);
    overlay.appendChild(embed);
    overlay.appendChild(btnFechar);
    overlay.appendChild(dica);
    document.body.appendChild(overlay);

    try {
        if (typeof Pmframe === "undefined") {
            throw new Error("Pmframe não carregou (script mosaicEmbed.js bloqueado ou sem internet)");
        }

        const pmFrame = new Pmframe({
            element: MOSAICO_EMBED.element,
            uid: MOSAICO_EMBED.uid,
            pid: MOSAICO_EMBED.pid,
            stor: MOSAICO_EMBED.stor
        });
        pmFrame.init();
    } catch (err) {
        console.warn("[site] Erro ao abrir o mosaico:", err);
        embed.className = "mosaico-erro";
        embed.textContent = "não consegui carregar o mosaico agora. confere a internet e tenta de novo!";
    }

    const fechar = () => {
        document.removeEventListener("keydown", aoApertarEsc);
        overlay.classList.remove("show");
        setTimeout(() => overlay.remove(), 600);
    };
    const aoApertarEsc = (e) => {
        if (e.key === "Escape") fechar();
    };

    btnFechar.addEventListener("click", fechar);
    // só fecha ao tocar no fundo (clicar dentro do mosaico não fecha, pra dar pra mexer nele)
    overlay.addEventListener("click", (e) => {
        if (e.target === overlay) fechar();
    });
    document.addEventListener("keydown", aoApertarEsc);

    requestAnimationFrame(() => overlay.classList.add("show"));
    createHearts();
}

// === LÓGICA DO TERMINAL / APAGÃO ("grazi" / "murilo") ===
function iniciarHackEApagao(nomeAlvo) {
    // Evita abrir duas telas ao mesmo tempo
    if (document.getElementById("telaHack")) return;

    const isGrazi = nomeAlvo === "grazi";

    const audioId = isGrazi ? "musicaFundo" : "musicaFundo2";
    const textoTerminalFinal = isGrazi ? "> STATUS: AMOR DA MINHA VIDA. ♡" : "> APRESENTANDO O TONHO:";
    const textoDestaqueFinal = isGrazi ? "só tenho olhos pra você." : "será que você me ama?";

    // Lista de caminhos a tentar (o primeiro que existir vence)
    const caminhosFoto = isGrazi
        ? [FOTO_GRAZI]
        : [...caminhosComExtensoes(FOTO_MURILO_BASE), ...caminhosComExtensoes("img/foto_do_murilo")];

    const musica = document.getElementById(audioId);
    if (musica) {
        musica.currentTime = 0;
        musica.play().catch(() => {});
    }

    const tela = document.createElement('div');
    tela.id = "telaHack";
    tela.style.position = 'fixed';
    tela.style.top = '0';
    tela.style.left = '0';
    tela.style.width = '100vw';
    tela.style.height = '100vh';
    tela.style.backgroundColor = '#050505';
    tela.style.color = '#ff4b6e';
    tela.style.fontFamily = "'VT323', monospace";
    tela.style.fontSize = '2rem';
    tela.style.padding = '40px';
    tela.style.zIndex = '999999';
    tela.style.display = 'flex';
    tela.style.flexDirection = 'column';
    tela.style.justifyContent = 'center';
    tela.style.alignItems = 'center';
    tela.style.textAlign = 'center';
    document.body.appendChild(tela);

    const linhas = [
        "> ATIVANDO TONHÃO MASTER...",
        "> VERIFICANDO CREDENCIAIS...",
        `> USUÁRIO '${nomeAlvo.toUpperCase()}' IDENTIFICADO.`,
        textoTerminalFinal
    ];

    let delay = 0;
    linhas.forEach((linha) => {
        setTimeout(() => {
            const p = document.createElement('p');
            p.style.margin = '10px 0';
            p.innerText = linha;
            tela.appendChild(p);
        }, delay);
        delay += 1200;
    });

    setTimeout(() => {
        tela.innerHTML = '';
        tela.style.background = '#000000';
        tela.style.transition = 'background 2s ease';

        const fotoDestaque = document.createElement('img');
        fotoDestaque.alt = nomeAlvo;
        fotoDestaque.style.width = '300px';
        fotoDestaque.style.maxWidth = '80vw';
        fotoDestaque.style.borderRadius = '15px';
        fotoDestaque.style.boxShadow = '0 0 40px rgba(255, 75, 110, 0.6)';
        fotoDestaque.style.opacity = '0';
        fotoDestaque.style.transition = 'opacity 2s ease';

        // Se nenhuma foto existir, mostra um aviso no lugar (e no console fica a lista de caminhos tentados)
        carregarImagemComFallback(fotoDestaque, caminhosFoto, (tentadas) => {
            const aviso = document.createElement('div');
            aviso.style.border = '1px dashed #ff4b6e';
            aviso.style.borderRadius = '12px';
            aviso.style.padding = '16px 20px';
            aviso.style.fontSize = '1.2rem';
            aviso.style.color = '#ffd166';
            aviso.style.maxWidth = '80vw';
            aviso.innerText = 'foto não encontrada: ' + tentadas[0];
            fotoDestaque.replaceWith(aviso);
        });

        const textoDestaque = document.createElement('p');
        textoDestaque.innerText = textoDestaqueFinal;
        textoDestaque.style.color = '#ff4b6e';
        textoDestaque.style.fontFamily = "'VT323', monospace";
        textoDestaque.style.fontSize = '2.5rem';
        textoDestaque.style.marginTop = '20px';
        textoDestaque.style.opacity = '0';
        textoDestaque.style.transition = 'opacity 2s ease 1s';

        const dicaSair = document.createElement('p');
        dicaSair.innerText = '(clique em qualquer lugar para voltar)';
        dicaSair.style.color = '#444';
        dicaSair.style.fontSize = '1rem';
        dicaSair.style.marginTop = '40px';
        dicaSair.style.opacity = '0';
        dicaSair.style.transition = 'opacity 2s ease 2s';
        dicaSair.style.cursor = 'pointer';

        tela.appendChild(fotoDestaque);
        tela.appendChild(textoDestaque);
        tela.appendChild(dicaSair);

        setTimeout(() => {
            fotoDestaque.style.opacity = '1';
            textoDestaque.style.opacity = '1';
            dicaSair.style.opacity = '1';
        }, 100);

        tela.addEventListener('click', () => {
            if (musica) {
                musica.pause();
                musica.currentTime = 0;
            }
            tela.style.transition = "opacity 1s ease";
            tela.style.opacity = "0";
            setTimeout(() => tela.remove(), 1000);
        });
    }, delay + 2000);
}

// === EVENTOS GLOBAIS DA PÁGINA ===
document.addEventListener("DOMContentLoaded", () => {
    typeWriter();
    updateTimer();
    setInterval(updateTimer, 1000);

    const btn = document.getElementById("loveBtn");
    if (btn) {
        btn.addEventListener("click", () => {
            togglePhoto();
            createHearts();
            clickCount++;
            if (clickCount === 5) {
                spawnHiddenRing();
                clickCount = 0;
            }
        });
    }

    const mainPhoto = document.getElementById("mainPhoto");
    if (mainPhoto) {
        mainPhoto.addEventListener("click", () => {
            togglePhoto();
        });
    }

    const clues = document.querySelectorAll('.secret-clue');
    const modal = document.getElementById('letterModal');
    const closeBtn = document.getElementById('closeLetter');
    let foundCount = 0;

    function activateStar(element) {
        if (!element.classList.contains('found')) {
            element.classList.add('found');
            foundCount++;

            if (foundCount === 3) {
                setTimeout(() => {
                    if (typeof window.iniciarMiniGame === "function") {
                        window.iniciarMiniGame();
                    } else {
                        modal.classList.add('show');
                    }
                }, 600);
            }
        }
    }

    clues.forEach(clue => {
        clue.addEventListener('touchstart', function (e) {
            e.preventDefault();
            activateStar(this);
        }, { passive: false });

        clue.addEventListener('click', function (e) {
            e.preventDefault();
            activateStar(this);
        });
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            modal.classList.remove('show');
        });
    }

    // Cheat Code Mobile (5 = grazi | 8 = murilo | 10+ = euteamo)
    const textoMensagem = document.getElementById("typewriter");
    let contagemToques = 0;
    let timerToque;

    if (textoMensagem) {
        textoMensagem.style.cursor = "pointer";
        textoMensagem.style.touchAction = "manipulation";

        textoMensagem.addEventListener("click", () => {
            contagemToques++;
            clearTimeout(timerToque);

            timerToque = setTimeout(() => {
                if (contagemToques >= 10) {
                    iniciarMosaicoAmor();
                } else if (contagemToques >= 8) {
                    iniciarHackEApagao("murilo");
                } else if (contagemToques >= 5) {
                    iniciarHackEApagao("grazi");
                }
                contagemToques = 0;
            }, 650);
        });
    }

    // Partículas do Fundo
    if (typeof particlesJS !== 'undefined') {
        particlesJS("particles-js", {
            "particles": {
                "number": { "value": 40 },
                "color": { "value": "#ff4b6e" },
                "shape": { "type": "circle" },
                "opacity": { "value": 0.4, "random": true },
                "size": { "value": 2, "random": true },
                "line_linked": { "enable": true, "distance": 150, "color": "#ff4b6e", "opacity": 0.1, "width": 1 },
                "move": { "enable": true, "speed": 0.8, "direction": "top", "random": true, "out_mode": "out" }
            },
            "interactivity": {
                "detect_on": "canvas",
                "events": {
                    "onhover": { "enable": true, "mode": "bubble" },
                    "onclick": { "enable": true, "mode": "push" }
                },
                "modes": {
                    "bubble": { "distance": 200, "size": 4, "duration": 2, "opacity": 1 },
                    "push": { "particles_nb": 3 }
                }
            },
            "retina_detect": true
        });
    }
});

// === CHEAT CODE TECLADO (PC) ===
let inputBuffer = "";
window.addEventListener('keydown', (e) => {
    if (e.key.length !== 1) return; // Ignora Shift, Enter, Backspace, etc.
    inputBuffer += e.key.toLowerCase();

    if (inputBuffer.length > 20) {
        inputBuffer = inputBuffer.substring(inputBuffer.length - 20);
    }

    if (inputBuffer.includes("euteamo")) {
        inputBuffer = "";
        iniciarMosaicoAmor();
    } else if (inputBuffer.includes("grazi")) {
        inputBuffer = "";
        iniciarHackEApagao("grazi");
    } else if (inputBuffer.includes("murilo")) {
        inputBuffer = "";
        iniciarHackEApagao("murilo");
    }
});
(() => {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const modal = document.getElementById("gameModal");
    const closeBtn = document.getElementById("closeGameBtn");
    const letterModal = document.getElementById("letterModal");
    const closeLetterBtn = document.getElementById("closeLetter");

    // =====================================================
    //  DIFICULDADE — mexa aqui pra ajustar o jogo à vontade
    // =====================================================
    const DIFF = {
        goal: 1000,          // pontos pra chegar na Grazi (original: 500)
        startSpeed: 5.8,    // velocidade inicial (original: 4.5)
        maxSpeed: 10,       // velocidade máxima (original: 7.4)
        speedRamp: 110,     // menor = acelera mais rápido (original: 245)
        enemyEvery: 52,     // frames entre tentativas de spawn de maçom (original: 78)
        enemySkip: 0.02,    // chance de pular um spawn (original: 0.10)
        pairChance: 0.40,   // chance de vir um segundo maçom colado
        tripleChance: 0.35, // chance (dentro do par) de vir um terceiro
        minGap: 105,        // espaço mínimo entre grupos de maçons
        itemEvery: 180,     // frames entre itens (original: 120)
        itemSkip: 0.40,     // chance de pular um item (original: 0.20)
        lives: 1,           // vidas (1 = encostou, perdeu)
        invuln: 60,         // frames de invencibilidade depois de levar dano
        gravity: 0.78,      // maior = pulo mais curto (original: 0.68)
        jump: -11.6,        // pulo normal (original: -11.6)
        maracujaTime: 480,  // duração do efeito do maracujá em frames (~8s)
        hitPad: 3,          // folga na hitbox do jogador (original: 5)
        turboMult: 1.4      // multiplicador de velocidade do KFC (original: 1.3)
    };

    // Tamanho lógico do jogo (o canvas real é maior em telas retina pra ficar nítido)
    const W = 560;
    const H = 240;
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.aspectRatio = `${W} / ${H}`;

    const FONT = "'VT323', monospace";
    const PIXEL = 3;
    const MURILO_SCALE = 2;   // 20 linhas x 2px = 40px, mesma altura visual da Grazi
    const PW = 16;            // largura do sprite do Murilo (16 colunas)
    const BODY_ROWS = 20;     // altura do sprite do Murilo (20 linhas)
    const BOARD_UNITS = 2.4;  // altura extra da prancha + rodas
    const GRAZI_SCALE = 2;    // a Grazi usa pixels menores (mais detalhe)
    const GRAZI_H = 40;       // 20 linhas x 2px

    // =====================================================
    //  SONS RETRÔ (WebAudio — tudo gerado por código, sem arquivos)
    //  Aperte M (ou o botão "♪ som") pra silenciar.
    // =====================================================
    const sfx = (() => {
        let ac = null;
        let master = null;
        let noiseBuf = null;
        let muted = false;

        try { muted = localStorage.getItem("jogoMudo") === "1"; } catch (e) {}

        // Cria/retoma o áudio. Precisa ser chamado dentro de um toque/tecla (regra dos navegadores, principalmente iPhone).
        function ensure() {
            if (!ac) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return false;
                ac = new AC();
                master = ac.createGain();
                master.gain.value = 0.16; // volume geral (0 a 1)
                master.connect(ac.destination);
            }
            if (ac.state === "suspended") ac.resume().catch(() => {});
            return true;
        }

        // Nota: onda quadrada/triângulo/serra, com "slide" opcional de frequência
        function tone(freq, dur, type = "square", vol = 0.5, slideTo = null, delay = 0) {
            if (muted || !ensure()) return;

            const t0 = ac.currentTime + delay;
            const osc = ac.createOscillator();
            const g = ac.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, t0);
            if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);

            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

            osc.connect(g);
            g.connect(master);
            osc.start(t0);
            osc.stop(t0 + dur + 0.03);
        }

        // Ruído filtrado (batidas, pousos, impactos)
        function noise(dur, vol = 0.4, delay = 0, freq = 800, q = 0.8) {
            if (muted || !ensure()) return;

            if (!noiseBuf) {
                noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
                const data = noiseBuf.getChannelData(0);
                for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            }

            const t0 = ac.currentTime + delay;
            const src = ac.createBufferSource();
            src.buffer = noiseBuf;

            const filt = ac.createBiquadFilter();
            filt.type = "bandpass";
            filt.frequency.value = freq;
            filt.Q.value = q;

            const g = ac.createGain();
            g.gain.setValueAtTime(vol, t0);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

            src.connect(filt);
            filt.connect(g);
            g.connect(master);
            src.start(t0);
            src.stop(t0 + dur + 0.03);
        }

        function arp(notes, step, dur, type, vol) {
            notes.forEach((f, i) => tone(f, dur, type, vol, null, i * step));
        }

        return {
            unlock: ensure,
            isMuted: () => muted,

            toggle() {
                muted = !muted;
                try { localStorage.setItem("jogoMudo", muted ? "1" : "0"); } catch (e) {}
                if (!muted) tone(880, 0.07, "square", 0.4); // bipe de confirmação
                return muted;
            },

            start()      { arp([392, 523, 659, 784], 0.07, 0.09, "square", 0.45); },
            jump()       { tone(260, 0.16, "square", 0.42, 640); },
            trick(n)     { tone(1200, 0.05, "square", 0.28, null, 0.06); tone(n === 1 ? 1600 : 1400, 0.07, "square", 0.28, null, 0.12); },
            doubleJump() { tone(480, 0.12, "square", 0.42, 1100); tone(720, 0.12, "triangle", 0.4, 1500, 0.07); },
            land()       { noise(0.06, 0.35, 0, 600, 0.8); tone(140, 0.07, "square", 0.28, 70); },
            stomp()      { tone(220, 0.1, "square", 0.5, 80); tone(880, 0.07, "square", 0.34, 1320, 0.06); },
            maracuja()   { arp([523, 659, 784, 1047], 0.06, 0.09, "triangle", 0.6); },
            kfc()        { tone(180, 0.32, "sawtooth", 0.38, 900); tone(360, 0.32, "square", 0.24, 1400, 0.05); },
            hurt()       { tone(330, 0.3, "sawtooth", 0.45, 60); noise(0.2, 0.4, 0, 900, 0.6); },

            die() {
                noise(0.25, 0.45, 0, 700, 0.5);
                [466, 440, 415, 392, 370, 349].forEach((f, i) => tone(f, 0.14, "triangle", 0.55, f * 0.93, i * 0.11));
                tone(110, 0.5, "sawtooth", 0.35, 45, 0.5);
            },

            free()       { noise(0.35, 0.3, 0, 2400, 2); tone(1000, 0.25, "triangle", 0.4, 300); tone(1500, 0.1, "square", 0.2, null, 0.05); },
            letter()     { arp([784, 988, 1175], 0.12, 0.22, "triangle", 0.5); },
            kiss()       { tone(700, 0.08, "triangle", 0.5, 1300); tone(1300, 0.1, "triangle", 0.45, 900, 0.1); },
            heart()      { tone(1568 + Math.random() * 400, 0.07, "triangle", 0.28); },
            milestone()  { tone(988, 0.07, "square", 0.28); tone(1319, 0.12, "square", 0.28, null, 0.08); },

            win() {
                arp([523, 659, 784, 1047], 0.12, 0.13, "square", 0.42);
                tone(1047, 0.5, "square", 0.45, null, 0.5);
                tone(784, 0.5, "triangle", 0.4, null, 0.5);
                tone(523, 0.5, "triangle", 0.45, null, 0.5);
            }
        };
    })();

    const PALETTE = {
        k: "#14141c",
        w: "#f4f4f8",
        s: "#d9a273", // pele do Murilo
        d: "#b57c46",
        h: "#1c1614", // cabelo do Murilo (cacheado, castanho bem escuro)
        c: "#24242c",
        g: "#3a4f41",
        r: "#ff4b6e",
        y: "#ffd166",
        o: "#f77f00",
        b: "#8d99ae",
        p: "#ff85a1",
        n: "#171d2a",
        a: "#626a73",
        t: "#28d7e5",
        q: "#fff0a6",
        v: "#ff5d73",
        m: "#754c24",
        j: "#34527a",
        l: "#5a3a26", // brilho dos cachos
        f: "#2a2a44", // manto dos maçons
        x: "#07070b", // sombra do capuz
        i: "#b8860b", // corda / cinto dourado
        H: "#2e1d1c", // cabelo longo e ondulado da Grazi
        z: "#3a2616", // barba / cavanhaque
        u: "#d9647f", // sombra do vestido
        e: "#8a5ccf", // camiseta roxa do Murilo
        B: "#4f7fe0", // listrinhas azuis da camiseta
        W: "#cdb8f0", // gola da camiseta
        J: "#3d5a8a", // calça jeans
        S: "#e8b890", // pele da Grazi
        P: "#d8a2d6", // blusa lilás
        Q: "#b27bb0", // sombra da blusa
        L: "#4a2f2a", // brilho do cabelo da Grazi
        R: "#c4566a", // batom
        V: "#8e6bb3", // saia lilás
        Y: "#6f4f94"  // dobras da saia
    };

    // Cabeça do Murilo: cachos volumosos, laterais baixas (fade), sobrancelhas, olhos simétricos, bigode e cavanhaque
    const MURILO_HEAD = [
     "...hhlhhl........",
    "..zlhhlhhz.......",
    ".zhhlhhlhhz......",
    "zzhlhhhhlhhz.....",
    ".dhhssssshd......",
    ".dssssssssd......",
    ".bssxssxssd......",
    "..ssxssxss.......",
    "..ssssssss.......",
    "..ssssssss......."
    ];

    const SPRITES = {
        // Murilo: camiseta roxa listrada de gola + jeans. A prancha é desenhada à parte pra poder fazer manobras.
        playerA: MURILO_HEAD.concat([
           "................",
        "..eeexxeee......",
        ".BBBBBBBBBB.....",
        "sBBBBBBBBBB.....",
        "Seeeeeeeee......",
        "s.JJJJJJJJ......",
        "..JJJJJJJJ......",
        "..JJJ..JJJ......",
        "..kkk..kkk......",
        "................"

        ]),
        playerB: MURILO_HEAD.concat([
               "................",
        "..BBBxxBBB......",
        "seeeeeeeeee.....",
        ".BBBBBBBBBBs....",
        "..JJJJJJJJ......",
        "...JJ..JJ.......",
        "...kk..kk.......",
        "................",
        "................",
        "................"
        ]),
        playerJump: MURILO_HEAD.concat([
            "................",
        "s" + "eBeBeBeBeB" + "s" + ".....",
        "..eBeBeBeB......",
        "...eBeBeB.......",
        "..JJJJJJJJ......",
        ".JJJ....JJJ.....",
        ".kkk....kkk.....",
        "................",
        "................",
        "................"
        ]),

        // Maçons: capuz sombrio com olhos brilhando, emblema dourado, corda na cintura e luvas brancas.
        mason: [
            "...fffff...",
            "..fffffff..",
            ".ffxxxxxff.",
            ".ffxvxvxff.",
            ".ffxxxxxff.",
            "..ffxxxff..",
            ".ffffyffff.",
            ".fffyqyfff.",
            ".iiiiiiiii.",
            "wfffffffffw",
            "fffffffffff",
            ".ww.....ww."
        ],

        maracuja: [
            ".....yy.",
            "....yy..",
            ".oooooo.",
            "oyyyyyyo",
            "oyyooyyo",
            ".oooooo.",
            ".oooooo.",
            "..kkkk.."
        ],

        kfc: [
            "..dddd..",
            ".dddddd.",
            ".rrrrrr.",
            "rwwwwwwr",
            "rwwwwwwr",
            "rrrrrrrr",
            "rrrrrrrr",
            ".kkkkkk."
        ],

        // Grazi: sprite 16x20. Cabelo longo ondulado com risca e franja lateral, olhos simétricos,
        // sorrisão com covinhas, brinco prata, colar com pingente de trevo, blusa lilás de manga bufante e coroa.
        grazi: [
  "....y..yy..y....",
    "....yyyyyyyy....",
    "...HHHHHHHHHH...",
    "..HHHHHLHHHlHH..",
    "..HHSSSSSlSHHH..",
    "..HHSSSSSSSSHH..",
    "..HHSSxSSxSSHH..",
    "..HHSSxSSxSSHH..",
    "..HHSSSSSSSSHH..",
    ".HHbHHSSSSHHbHH.",
    ".HHbHHSSSSHHbHH.",
    ".HPPPPSSSSPPPPH.",
    ".HPPQPSbbSPQPPH.",
    ".HPPPQPPPPQPPPH.",
    "..HPPPPPPPPPPH..",
    "...VVVVVVVVVV...",
    "..VVVVVVVVVVVV..",
    ".VVVYVVVVVVYVVV.",
    "....SS....SS....",
    "...rrr....vvv..."
        ],

        letter: [
            ".kkkkkkkk.",
            "kwwwwwwwwk",
            "kwkwwwwkwk",
            "kwwkwwkwwk",
            "kwwwkkwwwk",
            "kwwwwwwwwk",
            ".kkkkkkkk."
        ]
    };

    function drawSprite(grid, x, y, scale = PIXEL) {
        for (let row = 0; row < grid.length; row++) {
            const line = grid[row];

            for (let col = 0; col < line.length; col++) {
                const ch = line[col];

                if (ch === "." || !PALETTE[ch]) continue;

                ctx.fillStyle = PALETTE[ch];
                ctx.fillRect(
                    Math.round(x + col * scale),
                    Math.round(y + row * scale),
                    Math.ceil(scale),
                    Math.ceil(scale)
                );
            }
        }
    }

    // ---------- helpers de desenho ----------
    function rr(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function glowText(text, x, y, color, size, align = "left", blur = 8) {
        ctx.save();
        ctx.font = `${size}px ${FONT}`;
        ctx.textAlign = align;
        ctx.shadowColor = color;
        ctx.shadowBlur = blur;
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
        ctx.restore();
    }

    function shadowAt(cx, width, lift = 0) {
        const k = Math.max(0.35, 1 - lift / 110);
        ctx.fillStyle = "rgba(0,0,0,0.38)";
        ctx.beginPath();
        ctx.ellipse(cx, GROUND_Y + 5, (width / 2) * k, 3.2 * k, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // ---------- constantes e estado ----------
    const GROUND_Y = 196;
    const GOAL_SCORE = DIFF.goal;

    let animId = null;
    // idle | intro | playing | freeing | letter | kissing | won | gameover
    let state = "idle";
    let score = 0;
    let frame = 0;
    let tick = 0;          // contador de animação (roda sempre)
    let scroll = 0;        // deslocamento do cenário
    let curSpeed = 0;
    let shake = 0;
    let baseSpeed = DIFF.startSpeed;
    let kfcTimer = 0;
    let phaseTimer = 0;
    let letterOpenedAt = 0;
    let waitingLetterClose = false;
    let lives = DIFF.lives;
    let hurtTimer = 0;
    let maracujaTimer = 0;  // frames restantes do pulo duplo
    let lastMilestone = 0;  // último múltiplo de 100 pontos que tocou som
    let popups = [];
    let kissHearts = [];
    let sparks = [];

    const player = {
        x: 60,
        y: GROUND_Y - 49,
        w: 36,
        h: 49,
        scale: MURILO_SCALE,
        vy: 0,
        gravity: DIFF.gravity,
        baseJump: DIFF.jump,
        big: false,
        grounded: true,
        trick: null,   // ollie | kickflip | shuvit (só enquanto está no ar)
        air: 0,        // frames desde que saiu do chão
        doubleUsed: false, // já usou o pulo duplo do maracujá neste pulo?
        airTotal: 34   // duração estimada do pulo, pra sincronizar a manobra
    };

    const grazi = {
        x: W - 95,
        y: GROUND_Y - GRAZI_H,
        barsLift: 0
    };

    const prison = {
        x: W - 122,
        w: 76,
        h: 84
    };

    let enemies = [];
    let items = [];

    // ---------- cenário (gerado uma vez) ----------
    const stars = Array.from({ length: 46 }, () => ({
        x: Math.random() * W,
        y: Math.random() * 130,
        r: Math.random() > 0.85 ? 2 : 1,
        p: Math.random() * 6.28
    }));

    function makeSkyline(minH, maxH, minW, maxW) {
        const list = [];
        let x = 0;
        while (x < W * 2) {
            const w = minW + Math.floor(Math.random() * (maxW - minW));
            const h = minH + Math.floor(Math.random() * (maxH - minH));
            list.push({ x, w, h, seed: Math.floor(Math.random() * 1000) });
            x += w + Math.floor(Math.random() * 6);
        }
        const total = x;
        return { list, total };
    }

    const farCity = makeSkyline(30, 78, 22, 44);
    const nearCity = makeSkyline(24, 62, 26, 52);

    const skyGradient = (() => {
        const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        g.addColorStop(0, "#0c0818");
        g.addColorStop(0.55, "#241032");
        g.addColorStop(1, "#4d1838");
        return g;
    })();

    function drawSkyline(city, color, speedFactor, windows) {
        const off = (scroll * speedFactor) % city.total;

        for (const b of city.list) {
            let px = b.x - off;
            if (px + b.w < 0) px += city.total;
            if (px > W) continue;

            ctx.fillStyle = color;
            ctx.fillRect(Math.round(px), GROUND_Y - b.h, b.w, b.h);

            if (windows) {
                ctx.fillStyle = "rgba(255, 209, 102, 0.55)";
                for (let wy = GROUND_Y - b.h + 6; wy < GROUND_Y - 6; wy += 9) {
                    for (let wx = 4; wx < b.w - 4; wx += 8) {
                        if (((b.seed + wx * 7 + wy * 13) % 5) < 2) {
                            ctx.fillRect(Math.round(px) + wx, wy, 3, 3);
                        }
                    }
                }
            }
        }
    }

    function drawBackground() {
        // céu
        ctx.fillStyle = skyGradient;
        ctx.fillRect(0, 0, W, GROUND_Y);

        // estrelas piscando
        for (const s of stars) {
            ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(tick * 0.03 + s.p));
            ctx.fillStyle = "#fff";
            ctx.fillRect(s.x, s.y, s.r, s.r);
        }
        ctx.globalAlpha = 1;

        // lua com brilho
        const glow = ctx.createRadialGradient(470, 52, 4, 470, 52, 56);
        glow.addColorStop(0, "rgba(255, 233, 199, 0.35)");
        glow.addColorStop(1, "rgba(255, 233, 199, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(400, 0, 140, 120);

        ctx.fillStyle = "#ffe9c7";
        ctx.beginPath();
        ctx.arc(470, 52, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f2d3a8";
        ctx.beginPath();
        ctx.arc(463, 47, 4, 0, Math.PI * 2);
        ctx.arc(477, 58, 3, 0, Math.PI * 2);
        ctx.fill();

        // cidade em duas camadas (parallax)
        drawSkyline(farCity, "#1d1030", 0.18, false);
        drawSkyline(nearCity, "#150b24", 0.45, true);

        // chão
        ctx.fillStyle = "#1b1420";
        ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

        ctx.save();
        ctx.shadowColor = "#ff4b6e";
        ctx.shadowBlur = 10;
        ctx.fillStyle = "#ff4b6e";
        ctx.fillRect(0, GROUND_Y, W, 3);
        ctx.restore();

        // marcas de pista rolando
        ctx.fillStyle = "#33243d";
        const d1 = 46;
        for (let x = -((scroll * 1) % d1); x < W; x += d1) {
            ctx.fillRect(Math.round(x), GROUND_Y + 14, 22, 3);
        }
        ctx.fillStyle = "#271a30";
        const d2 = 30;
        for (let x = -((scroll * 1.3) % d2); x < W; x += d2) {
            ctx.fillRect(Math.round(x), GROUND_Y + 28, 10, 2);
        }
    }

    // ---------- partículas ----------
    function spawnSparks(x, y, color, n = 10) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 1 + Math.random() * 3;
            sparks.push({
                x, y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - 1.5,
                life: 26 + Math.random() * 16,
                max: 42,
                color
            });
        }
    }

    function updateSparks() {
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.x += s.vx;
            s.y += s.vy;
            s.vy += 0.14;
            s.life--;
            if (s.life <= 0) sparks.splice(i, 1);
        }
    }

    function drawSparks() {
        for (const s of sparks) {
            ctx.globalAlpha = Math.max(0, s.life / s.max);
            ctx.fillStyle = s.color;
            ctx.fillRect(Math.round(s.x), Math.round(s.y), 3, 3);
        }
        ctx.globalAlpha = 1;
    }

    // ---------- lógica ----------
    function applyPlayerSize(isBig) {
        const bottom = player.y + player.h;

        player.big = isBig;
        player.scale = isBig ? 4.2 : MURILO_SCALE;

        player.w = Math.round(PW * player.scale);
        player.h = Math.round((BODY_ROWS + BOARD_UNITS) * player.scale);

        player.y = bottom - player.h;
    }

    function resetGame() {
        score = 0;
        frame = 0;
        scroll = 0;
        shake = 0;
        baseSpeed = DIFF.startSpeed;
        kfcTimer = 0;
        phaseTimer = 0;
        letterOpenedAt = 0;
        waitingLetterClose = false;
        lives = DIFF.lives;
        hurtTimer = 0;
        maracujaTimer = 0;
        player.doubleUsed = false;
        lastMilestone = 0;
        enemies = [];
        items = [];
        popups = [];
        kissHearts = [];
        sparks = [];

        applyPlayerSize(false);
        player.x = 60;
        player.y = GROUND_Y - player.h;
        player.vy = 0;
        player.grounded = true;
        player.trick = null;
        player.air = 0;

        prison.x = W + 140;
        grazi.x = prison.x + 24;
        grazi.y = GROUND_Y - GRAZI_H;
        grazi.barsLift = 0;

        state = "intro";
        phaseTimer = 100;
    }

    function die() {
        sfx.die();
        state = "gameover";
        shake = 14;
        spawnSparks(player.x + player.w / 2, player.y + player.h / 2, "#ff4b6e", 22);
        spawnSparks(player.x + player.w / 2, player.y + player.h / 2, "#ffd166", 10);
    }

    function checkMilestone() {
        const ms = Math.floor(score / 100);
        if (ms > lastMilestone) {
            lastMilestone = ms;
            if (score < GOAL_SCORE) sfx.milestone();
        }
    }

    function addPopup(text, x, y, color = "#fff") {
        popups.push({ text, x, y, color, life: 55 });
    }

    function startPlayingFromIntro() {
        sfx.start();
        state = "playing";
    }

    function jump() {
        if (state === "intro") {
            startPlayingFromIntro();
            return;
        }

        if (state === "gameover" || state === "won") {
            resetGame();
            return;
        }

        if (state === "playing" && player.grounded) {
            player.vy = player.baseJump;
            player.grounded = false;
            sfx.jump();
            spawnSparks(player.x + player.w / 2, GROUND_Y, "#8d99ae", 4);

            // sorteia a manobra do pulo
            const r = Math.random();
            player.trick = r < 0.4 ? "ollie" : (r < 0.7 ? "kickflip" : "shuvit");
            player.air = 0;
            player.airTotal = Math.max(20, (2 * Math.abs(player.vy)) / player.gravity);

            if (player.trick === "kickflip") {
                addPopup("KICKFLIP!", player.x - 6, player.y - 8, "#28d7e5");
                sfx.trick(1);
            } else if (player.trick === "shuvit") {
                addPopup("SHUV-IT!", player.x - 6, player.y - 8, "#ff85a1");
                sfx.trick(2);
            }
        } else if (state === "playing" && maracujaTimer > 0 && !player.doubleUsed) {
            // PULO DUPLO (efeito do maracujá): impulso extra no ar
            player.doubleUsed = true;
            player.vy = player.baseJump * 0.92;
            player.air = 0;
            player.airTotal = Math.max(20, (2 * Math.abs(player.vy)) / player.gravity);
            player.trick = Math.random() > 0.5 ? "kickflip" : "shuvit";
            spawnSparks(player.x + player.w / 2, player.y + player.h, "#ffd166", 10);
            addPopup("PULO DUPLO!", player.x - 10, player.y - 8, "#ffd166");
            sfx.doubleJump();
        }
    }

    function spawnEntities() {
        if (score >= GOAL_SCORE - 30) return;

        // Mantém um espaço mínimo entre os maçons
        const lastEnemy = enemies[enemies.length - 1];
        const roomForEnemy = !lastEnemy || lastEnemy.x < W - DIFF.minGap;

        if (frame % DIFF.enemyEvery === 0 && roomForEnemy && Math.random() > DIFF.enemySkip) {
            enemies.push({ x: W + 20, y: GROUND_Y - 36, w: 33, h: 36 });

            // às vezes vem um segundo maçom logo atrás (dá pra pular os dois num pulo só)
            if (Math.random() < DIFF.pairChance) {
                enemies.push({ x: W + 20 + 40, y: GROUND_Y - 36, w: 33, h: 36 });

                if (Math.random() < DIFF.tripleChance) {
                    enemies.push({ x: W + 20 + 80, y: GROUND_Y - 36, w: 33, h: 36 });
                }
            }
        }

        if (frame % DIFF.itemEvery === 0 && Math.random() > DIFF.itemSkip) {
            const type = Math.random() > 0.45 ? "maracuja" : "kfc";

            items.push({
                type,
                x: W + 20,
                y: GROUND_Y - (Math.random() > 0.5 ? 84 : 44),
                w: 24,
                h: 24
            });
        }
    }

    function startKissAnimation() {
        if (state !== "letter" || !waitingLetterClose) return;

        waitingLetterClose = false;
        state = "kissing";
        sfx.kiss();
        phaseTimer = 130;
        kissHearts = [];

        player.y = GROUND_Y - player.h;
        grazi.y = GROUND_Y - GRAZI_H;
        player.x = prison.x - player.w - 4;
        grazi.x = prison.x - 16;
    }

    function openLetterStep() {
        state = "letter";
        sfx.letter();
        waitingLetterClose = true;
        letterOpenedAt = Date.now();

        if (letterModal) {
            letterModal.style.zIndex = "1000005";
            letterModal.classList.add("show");

            if (getComputedStyle(letterModal).display === "none") {
                letterModal.style.display = "flex";
            }
        } else {
            startKissAnimation();
        }
    }

    function finishReadingLetter() {
        if (!waitingLetterClose || state !== "letter") return;
        if (Date.now() - letterOpenedAt < 250) return;

        if (letterModal) {
            letterModal.classList.remove("show");
            letterModal.style.display = "";
        }

        startKissAnimation();
    }

    if (closeLetterBtn) {
        closeLetterBtn.addEventListener("click", () => {
            finishReadingLetter();
        });
    }

    if (letterModal) {
        letterModal.addEventListener("click", (e) => {
            if (e.target === letterModal) {
                finishReadingLetter();
            }
        });

        const observer = new MutationObserver(() => {
            if (!waitingLetterClose || state !== "letter") return;
            if (Date.now() - letterOpenedAt < 250) return;

            const hiddenByClass = !letterModal.classList.contains("show");

            const hiddenByStyle =
                getComputedStyle(letterModal).display === "none" ||
                getComputedStyle(letterModal).opacity === "0";

            if (hiddenByClass || hiddenByStyle) {
                startKissAnimation();
            }
        });

        observer.observe(letterModal, {
            attributes: true,
            attributeFilter: ["class", "style"]
        });
    }

    function updateIntro() {
        phaseTimer--;
        curSpeed = 0.8;

        if (phaseTimer <= 0) {
            startPlayingFromIntro();
        }
    }

    function updatePlaying() {
        frame++;

        if (kfcTimer > 0) kfcTimer--;
        if (hurtTimer > 0) hurtTimer--;
        if (maracujaTimer > 0) maracujaTimer--;

        const speedMult = kfcTimer > 0 ? DIFF.turboMult : 1;
        const speed = baseSpeed * speedMult;
        curSpeed = speed;

        if (score < GOAL_SCORE) {
            if (frame % 4 === 0) {
                score = Math.min(GOAL_SCORE, score + 1);

                // Aumento sutil da velocidade conforme a pontuação.
                baseSpeed = Math.min(DIFF.maxSpeed, DIFF.startSpeed + score / DIFF.speedRamp);
            }

            spawnEntities();
        } else {
            score = GOAL_SCORE;
            curSpeed = 1.5;

            const targetPrisonX = W - 122;

            prison.x = Math.max(
                targetPrisonX,
                prison.x - Math.max(speed, 5)
            );

            grazi.x = prison.x + 24;

            const stopX = grazi.x - player.w - 22;

            if (prison.x <= targetPrisonX + 4) {
                if (player.x < stopX) {
                    player.x = Math.min(stopX, player.x + 5);
                } else {
                    // Encerra o efeito do maracujá no reencontro.
                    maracujaTimer = 0;

                    // Recalcula a posição usando o tamanho normal.
                    player.x = grazi.x - player.w - 22;
                    player.y = GROUND_Y - player.h;
                    player.vy = 0;
                    player.grounded = true;

                    state = "freeing";
                    sfx.free();
                    phaseTimer = 55;

                    addPopup(
                        "TIRANDO DA PRISÃO!",
                        player.x - 10,
                        GROUND_Y - 58,
                        "#ffd166"
                    );

                    return;
                }
            }
        }

        player.vy += player.gravity;
        player.y += player.vy;

        if (!player.grounded) player.air++;

        if (player.y >= GROUND_Y - player.h) {
            if (!player.grounded) {
                // aterrissagem
                spawnSparks(player.x + player.w / 2, GROUND_Y, "#8d99ae", 5);
                if (player.air > 6) sfx.land();
            }

            player.y = GROUND_Y - player.h;
            player.vy = 0;
            player.grounded = true;
            player.trick = null;
            player.air = 0;
            player.doubleUsed = false;
        }

        const pad = DIFF.hitPad;

        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];

            e.x -= speed;

            const hit =
                player.x + pad < e.x + e.w - 5 &&
                player.x + player.w - pad > e.x + 5 &&
                player.y < e.y + e.h &&
                player.y + player.h > e.y + 6;

            if (hit) {
                const stomped =
                    player.vy > 0 &&
                    player.y + player.h - player.vy <= e.y + 14;

                if (kfcTimer > 0 || stomped) {
                    enemies.splice(i, 1);

                    if (score < GOAL_SCORE) {
                        score = Math.min(GOAL_SCORE, score + 50);
                    }

                    if (stomped) player.vy = -8.5;

                    spawnSparks(e.x + e.w / 2, e.y + e.h / 2, "#ffd166", 12);
                    addPopup("+50", e.x, e.y - 10, "#ffd166");
                    sfx.stomp();
                    continue;

                } else if (hurtTimer > 0) {
                    // invencível logo depois de levar dano: atravessa o maçom
                    continue;

                } else {
                    lives--;

                    if (lives <= 0) {
                        die();
                        return;
                    }

                    enemies.splice(i, 1);
                    hurtTimer = DIFF.invuln;
                    sfx.hurt();
                    shake = 8;
                    spawnSparks(player.x + player.w / 2, player.y + player.h / 2, "#ff4b6e", 14);
                    addPopup("AI! -1 ♥", player.x, player.y - 12, "#ff4b6e");
                    continue;
                }
            }

            if (e.x + e.w < 0) {
                enemies.splice(i, 1);
            }
        }

        for (let i = items.length - 1; i >= 0; i--) {
            const it = items[i];

            it.x -= speed;

            const collected =
                player.x < it.x + it.w &&
                player.x + player.w > it.x &&
                player.y < it.y + it.h &&
                player.y + player.h > it.y;

            if (collected) {
                items.splice(i, 1);

                if (it.type === "maracuja") {
                    maracujaTimer = DIFF.maracujaTime;
                    sfx.maracuja();
                    player.doubleUsed = false;

                    if (score < GOAL_SCORE) {
                        score = Math.min(GOAL_SCORE, score + 50);
                    }

                    spawnSparks(it.x + 12, it.y + 12, "#ffd166", 14);
                    addPopup(
                        "MARACUJÁ! PULO DUPLO",
                        player.x,
                        player.y - 14,
                        "#ffd166"
                    );

                } else {
                    kfcTimer = 240;
                    sfx.kfc();

                    if (score < GOAL_SCORE) {
                        score = Math.min(GOAL_SCORE, score + 100);
                    }

                    spawnSparks(it.x + 12, it.y + 12, "#ff6b6b", 14);
                    addPopup(
                        "KFC TURBO!",
                        player.x,
                        player.y - 14,
                        "#ff6b6b"
                    );
                }

                continue;
            }

            if (it.x + it.w < 0) {
                items.splice(i, 1);
            }
        }

        for (let i = popups.length - 1; i >= 0; i--) {
            popups[i].y -= 0.7;
            popups[i].life--;

            if (popups[i].life <= 0) {
                popups.splice(i, 1);
            }
        }
    }

    function updateFreeing() {
        phaseTimer--;
        curSpeed = 0;

        grazi.barsLift = Math.min(
            prison.h - 10,
            grazi.barsLift + 2.2
        );

        if (phaseTimer <= 22) {
            const targetX = player.x + player.w + 6;

            if (grazi.x > targetX) {
                grazi.x = Math.max(targetX, grazi.x - 2.6);
            }
        }

        for (let i = popups.length - 1; i >= 0; i--) {
            popups[i].y -= 0.7;
            popups[i].life--;
            if (popups[i].life <= 0) popups.splice(i, 1);
        }

        if (phaseTimer <= 0) {
            openLetterStep();
        }
    }

    function updateKissing() {
        phaseTimer--;
        curSpeed = 0;

        const centerX = (player.x + player.w + grazi.x) / 2;

        const targetPlayerX = grazi.x - player.w + 4;

        if (player.x < targetPlayerX) {
            player.x = Math.min(targetPlayerX, player.x + 1.4);
        }

        const hop = Math.abs(Math.sin(phaseTimer * 0.16)) * 6;

        player.y = GROUND_Y - player.h - hop;
        grazi.y = GROUND_Y - GRAZI_H - hop;

        if (phaseTimer % 10 === 0) {
            if (phaseTimer % 20 === 0) sfx.heart();
            kissHearts.push({
                x: centerX + (Math.random() * 24 - 12),
                y: GROUND_Y - 48,
                vy: -1.1 - Math.random() * 0.7,
                drift: Math.random() * 1.2 - 0.6,
                char: Math.random() > 0.35 ? "♥" : "♡",
                alpha: 1
            });
        }

        for (let i = kissHearts.length - 1; i >= 0; i--) {
            const h = kissHearts[i];

            h.y += h.vy;
            h.x += h.drift;
            h.alpha -= 0.015;

            if (h.alpha <= 0) {
                kissHearts.splice(i, 1);
            }
        }

        if (phaseTimer <= 0) {
            player.y = GROUND_Y - player.h;
            grazi.y = GROUND_Y - GRAZI_H;
            state = "won";
            sfx.win();

            // confete de coraçõezinhos
            for (let i = 0; i < 4; i++) {
                spawnSparks(W / 2, 80, ["#ff4b6e", "#ffd166", "#ff85a1", "#28d7e5"][i], 14);
            }
        }
    }

    // ---------- desenho ----------
    function drawPrison() {
        const px = Math.round(prison.x);
        const py = GROUND_Y - prison.h;

        // brilho atrás da jaula
        const g = ctx.createRadialGradient(px + prison.w / 2, GROUND_Y - 30, 4, px + prison.w / 2, GROUND_Y - 30, 70);
        g.addColorStop(0, "rgba(255, 75, 110, 0.22)");
        g.addColorStop(1, "rgba(255, 75, 110, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(px - 40, py - 20, prison.w + 80, prison.h + 40);

        // base
        ctx.fillStyle = "#4a5266";
        ctx.fillRect(px - 2, GROUND_Y - 5, prison.w + 4, 5);

        // topo
        ctx.fillStyle = PALETTE.b;
        ctx.fillRect(px, py, prison.w, 6);
        ctx.fillStyle = "#c0c9db";
        ctx.fillRect(px, py, prison.w, 2);

        const maxBarH = Math.max(
            0,
            prison.h - 11 - grazi.barsLift
        );

        for (
            let gx = px + 8;
            gx < px + prison.w - 4;
            gx += 12
        ) {
            ctx.fillStyle = PALETTE.b;
            ctx.fillRect(gx, py + 6, 4, maxBarH);
            ctx.fillStyle = "#c0c9db";
            ctx.fillRect(gx, py + 6, 1, maxBarH);
        }
    }

    function drawItem(it) {
        const bob = Math.sin(tick * 0.09 + it.x * 0.04) * 3;
        const cx = it.x + it.w / 2;
        const cy = it.y + it.h / 2 + bob;

        const color = it.type === "maracuja" ? "255, 209, 102" : "255, 107, 107";
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 22);
        g.addColorStop(0, `rgba(${color}, 0.5)`);
        g.addColorStop(1, `rgba(${color}, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(cx - 24, cy - 24, 48, 48);

        drawSprite(SPRITES[it.type], it.x, it.y + bob, PIXEL);
    }

    function drawHUD() {
        const bx = 14, by = 12, bw = 240, bh = 14;

        // barra de progresso até a Grazi
        ctx.fillStyle = "rgba(13, 13, 20, 0.8)";
        rr(bx - 2, by - 2, bw + 4, bh + 4, 8);
        ctx.fill();

        ctx.strokeStyle = "#ff4b6e";
        ctx.lineWidth = 1;
        rr(bx - 2, by - 2, bw + 4, bh + 4, 8);
        ctx.stroke();

        const pct = Math.min(1, score / GOAL_SCORE);
        if (pct > 0) {
            const fg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
            fg.addColorStop(0, "#ff4b6e");
            fg.addColorStop(1, "#ffd166");
            ctx.fillStyle = fg;
            rr(bx, by, Math.max(10, bw * pct), bh, 6);
            ctx.fill();
        }

        // vidas
        glowText("♥".repeat(Math.max(0, lives)), bx + bw + 14, by + 13, "#ff4b6e", 22, "left", 10);
        glowText(`${score}/${GOAL_SCORE}`, bx + bw / 2, by + 12, "#ffffff", 17, "center", 0);

        // power-ups ativos (canto direito)
        let px = W - 14;

        if (kfcTimer > 0) {
            const label = "KFC TURBO";
            ctx.font = `17px ${FONT}`;
            const tw = ctx.measureText(label).width + 20;
            px -= tw;

            ctx.fillStyle = "rgba(255, 107, 107, 0.18)";
            rr(px, 10, tw, 22, 8);
            ctx.fill();
            ctx.strokeStyle = "#ff6b6b";
            rr(px, 10, tw, 22, 8);
            ctx.stroke();

            ctx.fillStyle = "#ff6b6b";
            ctx.textAlign = "left";
            ctx.fillText(label, px + 10, 26);

            // barrinha de tempo
            ctx.fillStyle = "#ff6b6b";
            ctx.fillRect(px + 6, 29, Math.max(0, (tw - 12) * Math.min(1, kfcTimer / 240)), 2);
            px -= 8;
        }

        if (maracujaTimer > 0) {
            const label = "PULO DUPLO";
            ctx.font = `17px ${FONT}`;
            const tw = ctx.measureText(label).width + 20;
            px -= tw;

            ctx.fillStyle = "rgba(255, 209, 102, 0.18)";
            rr(px, 10, tw, 22, 8);
            ctx.fill();
            ctx.strokeStyle = "#ffd166";
            rr(px, 10, tw, 22, 8);
            ctx.stroke();

            ctx.fillStyle = "#ffd166";
            ctx.textAlign = "left";
            ctx.fillText(label, px + 10, 26);

            // barrinha de tempo
            ctx.fillRect(px + 6, 29, Math.max(0, (tw - 12) * Math.min(1, maracujaTimer / DIFF.maracujaTime)), 2);
        }

        ctx.textAlign = "left";
    }

    function panel(title, titleColor, lines, panelH = 112) {
        ctx.fillStyle = "rgba(5, 5, 10, 0.72)";
        ctx.fillRect(0, 0, W, H);

        const pw = 410;
        const px = (W - pw) / 2;
        const py = (H - panelH) / 2 - 6;

        ctx.fillStyle = "rgba(20, 14, 30, 0.96)";
        rr(px, py, pw, panelH, 14);
        ctx.fill();

        ctx.save();
        ctx.shadowColor = titleColor;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = titleColor;
        ctx.lineWidth = 2;
        rr(px, py, pw, panelH, 14);
        ctx.stroke();
        ctx.restore();

        glowText(title, W / 2, py + 44, titleColor, 32, "center", 12);

        lines.forEach((l, i) => {
            ctx.font = `${l.size || 19}px ${FONT}`;
            ctx.fillStyle = l.color || "#ddd";
            ctx.textAlign = "center";
            ctx.fillText(l.text, W / 2, py + 74 + i * 24);
        });

        ctx.textAlign = "left";
    }

    // Prancha desenhada por código: gira/vira nas manobras (sx = giro horizontal, sy = giro no eixo longo)
    function drawBoard(cx, cy, s, angle, sx, sy) {
        const half = 6.5 * s;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.scale(sx, sy);

        // rodas e trucks (ficam embaixo; no kickflip passam por cima)
        const wr = 0.7 * s;
        const wy = 1.2 * s;
        const spin = scroll * 0.35;

        [-half + 2.4 * s, half - 2.4 * s].forEach((wx) => {
            ctx.fillStyle = "#8d99ae";
            ctx.fillRect(wx - 0.45 * s, 0.4 * s, 0.9 * s, 0.6 * s);

            ctx.fillStyle = "#f4f4f8";
            ctx.beginPath();
            ctx.arc(wx, wy, wr, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ff4b6e";
            ctx.beginPath();
            ctx.arc(wx + Math.cos(spin) * wr * 0.4, wy + Math.sin(spin) * wr * 0.4, wr * 0.3, 0, Math.PI * 2);
            ctx.fill();
        });

        // deck com as pontas levantadas
        ctx.fillStyle = "#28d7e5";
        ctx.beginPath();
        ctx.moveTo(-half - s, -1.1 * s);
        ctx.lineTo(-half + 1.4 * s, -0.5 * s);
        ctx.lineTo(half - 1.4 * s, -0.5 * s);
        ctx.lineTo(half + s, -1.1 * s);
        ctx.lineTo(half + s, -0.1 * s);
        ctx.lineTo(half - 1.4 * s, 0.5 * s);
        ctx.lineTo(-half + 1.4 * s, 0.5 * s);
        ctx.lineTo(-half - s, -0.1 * s);
        ctx.closePath();
        ctx.fill();

        // lixa (grip) em cima e detalhe amarelo embaixo
        ctx.fillStyle = "#14141c";
        ctx.fillRect(-half + 1.6 * s, -0.5 * s, 2 * half - 3.2 * s, 0.3 * s);
        ctx.fillStyle = "#fff0a6";
        ctx.fillRect(-half + 3 * s, 0.1 * s, 2 * half - 6 * s, 0.25 * s);

        ctx.restore();
    }

    function drawMurilo() {
        const s = player.scale;
        const running = state === "playing" && player.grounded;
        const stepB = running && Math.floor(frame / 6) % 2 === 1;

        let body = SPRITES.playerA;
        if (!player.grounded) body = SPRITES.playerJump;
        else if (stepB) body = SPRITES.playerB;

        let angle = 0;
        let sx = 1;
        let sy = 1;

        if (!player.grounded && player.trick) {
            const t = Math.min(1, player.air / player.airTotal);
            const tt = Math.min(1, t * 1.15); // termina a volta um pouquinho antes de pousar

            angle = -0.38 * Math.sin(Math.PI * t); // bico da prancha sobe e desce

            if (player.trick === "kickflip") {
                sy = Math.cos(Math.PI * 2 * tt);
                angle *= 0.5;
            } else if (player.trick === "shuvit") {
                sx = Math.cos(Math.PI * 2 * tt);
                angle *= 0.4;
            }
        } else if (running) {
            angle = Math.sin(frame * 0.35) * 0.015; // balanço leve andando
        }

        if (Math.abs(sx) < 0.1) sx = sx < 0 ? -0.1 : 0.1;
        if (Math.abs(sy) < 0.1) sy = sy < 0 ? -0.1 : 0.1;

        // aura dourada do maracujá (pisca quando está acabando; fica fraca depois de usar o pulo duplo)
        if (maracujaTimer > 0 && (maracujaTimer > 90 || frame % 8 < 4)) {
            const cx = player.x + player.w / 2;
            const cy = player.y + player.h / 2;
            const pulse = 0.34 + 0.12 * Math.sin(tick * 0.15);
            const a = player.doubleUsed ? pulse * 0.4 : pulse;
            const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 46);
            g.addColorStop(0, `rgba(255, 209, 102, ${a})`);
            g.addColorStop(1, "rgba(255, 209, 102, 0)");
            ctx.fillStyle = g;
            ctx.fillRect(cx - 50, cy - 50, 100, 100);
        }

        const render = () => {
            drawSprite(body, player.x, player.y + (stepB ? 1 : 0), s);
            drawBoard(
                player.x + player.w / 2,
                player.y + BODY_ROWS * s + 0.5 * s,
                s, angle, sx, sy
            );
        };

        const ghost = (kfcTimer > 0 || hurtTimer > 0) && frame % 6 < 3;

        if (ghost) {
            ctx.save();
            ctx.globalAlpha = hurtTimer > 0 ? 0.4 : 0.65;
            render();
            ctx.restore();
        } else {
            render();
        }
    }

    function draw() {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, W, H);

        ctx.save();
        if (shake > 0.5) {
            ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }

        drawBackground();

        if (score >= GOAL_SCORE - 30 || prison.x < W + 100) {
            drawPrison();

            const bob = state === "freeing" || state === "kissing" ? 0 : Math.sin(tick * 0.07) * 1.5;
            shadowAt(grazi.x + 16, 34);
            drawSprite(SPRITES.grazi, grazi.x, grazi.y + bob, GRAZI_SCALE);

            if (state === "playing" || state === "freeing") {
                glowText("♥", grazi.x + 16, grazi.y - 8 + Math.sin(tick * 0.1) * 3, "#ff4b6e", 20, "center", 8);
            }
        }

        items.forEach(drawItem);

        enemies.forEach((e) => {
            shadowAt(e.x + e.w / 2, 34);
            const bob = Math.abs(Math.sin(tick * 0.18 + e.x * 0.05)) * 2;
            drawSprite(SPRITES.mason, e.x, e.y - bob, PIXEL);
        });

        // Murilo
        shadowAt(player.x + player.w / 2, player.w, GROUND_Y - (player.y + player.h));

        drawMurilo();

        // rastro de faíscas quando em turbo
        if (kfcTimer > 0 && state === "playing" && frame % 3 === 0) {
            spawnSparks(player.x + 4, GROUND_Y - 2, "#ff6b6b", 1);
        }

        if (state === "letter") {
            drawSprite(
                SPRITES.letter,
                player.x + player.w - 2,
                player.y + 12,
                2.5
            );
        }

        if (state === "kissing") {
            const midX = (player.x + player.w + grazi.x) / 2;

            glowText("*mwahh*", midX, GROUND_Y - 56, "#ff85a1", 20, "center", 8);

            kissHearts.forEach((h) => {
                ctx.save();
                ctx.globalAlpha = Math.max(0, h.alpha);
                glowText(h.char, h.x, h.y, "#ff4b6e", 24, "left", 8);
                ctx.restore();
            });
        }

        drawSparks();

        popups.forEach((p) => {
            glowText(p.text, p.x, p.y, p.color, 18, "left", 6);
        });

        ctx.restore(); // fim do shake

        if (state !== "idle") drawHUD();

        if (state === "intro") {
            panel("RESGATE A PRINCESA!", "#ff4b6e", [
                { text: "os maçons prenderam a princesa! corra!", size: 21, color: "#fff" },
                { text: "toque ou aperte espaço pra começar", size: 18, color: "#ffd166" }
            ]);
        }

        if (state === "gameover") {
            panel("OS MAÇONS TE PEGARAM!", "#ff4b6e", [
                { text: `você chegou em ${score} / ${GOAL_SCORE} pontos`, size: 21, color: "#fff" },
                { text: "toque ou aperte espaço pra tentar de novo", size: 18, color: "#ffd166" }
            ]);
        }

        if (state === "won") {
            panel("obaaa vc ganhou!!!", "#ffd166", [
                { text: "a princesa está a salvo ♥", size: 21, color: "#fff" },
                { text: "(toque ou espaço pra jogar de novo)", size: 17, color: "#aaa" }
            ]);
        }
    }

    function loop() {
        tick++;

        if (state === "intro") updateIntro();
        else if (state === "playing") { updatePlaying(); checkMilestone(); }
        else if (state === "freeing") updateFreeing();
        else if (state === "kissing") updateKissing();
        else curSpeed = 0;

        // o cenário só rola quando o jogo está correndo
        scroll += curSpeed;

        updateSparks();
        if (shake > 0) shake *= 0.88;

        draw();

        animId = requestAnimationFrame(loop);
    }

    function openGame() {
        modal.style.display = "flex";

        resetGame();

        // garante que a fonte pixelada esteja carregada antes de desenhar texto
        if (document.fonts && document.fonts.load) {
            document.fonts.load(`20px ${FONT}`).catch(() => {});
        }

        if (!animId) {
            loop();
        }
    }

    function closeGame() {
        modal.style.display = "none";
        state = "idle";
        waitingLetterClose = false;

        if (animId) {
            cancelAnimationFrame(animId);
            animId = null;
        }
    }

    window.iniciarMiniGame = openGame;

    canvas.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        sfx.unlock();
        jump();
    });

    window.addEventListener("keydown", (e) => {
        if (modal.style.display !== "flex") return;

        sfx.unlock();

        if (e.code === "KeyM") {
            sfx.toggle();
            refreshMuteBtn();
        }

        if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
            e.preventDefault();
            jump();
        }

        if (e.code === "Escape") {
            closeGame();
        }
    });

    // ---------- botão de som (mudo) ----------
    const muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.id = "muteGameBtn";

    function refreshMuteBtn() {
        muteBtn.textContent = sfx.isMuted() ? "♪ mudo" : "♪ som";
    }

    muteBtn.addEventListener("click", () => {
        sfx.unlock();
        sfx.toggle();
        refreshMuteBtn();
    });

    refreshMuteBtn();

    if (closeBtn && closeBtn.parentNode) {
        const grupo = document.createElement("div");
        grupo.style.cssText = "display:flex; gap:8px; align-items:center;";
        closeBtn.parentNode.insertBefore(grupo, closeBtn);
        grupo.appendChild(muteBtn);
        grupo.appendChild(closeBtn);
    }

    closeBtn.addEventListener("click", closeGame);
})();
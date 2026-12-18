(() => {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const modal = document.getElementById("gameModal");
    const closeBtn = document.getElementById("closeGameBtn");
    const letterModal = document.getElementById("letterModal");
    const closeLetterBtn = document.getElementById("closeLetter");

    // Tamanho lógico do jogo (o canvas real é maior em telas retina pra ficar nítido)
    const W = 560;
    const H = 240;
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.aspectRatio = `${W} / ${H}`;

    const FONT = "'VT323', monospace";
    const PIXEL = 3;

    const PALETTE = {
        k: "#14141c",
        w: "#f4f4f8",
        s: "#e0ac69",
        d: "#b57c46",
        h: "#1c1614",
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
        j: "#2f3a52", // jaqueta (realce)
        l: "#7a4a2a"  // brilho do cabelo
    };

    const SPRITES = {
        // Murilo: cabelo cacheado, cavanhaque, jaqueta e skate (3 quadros: correndo A, correndo B, pulando)
        playerA: [
            "...hhhhh...",
            "..hlhhhhh..",
            ".hhhhhlhhh.",
            ".hhssssshh.",
            "..sskskss..",
            "...sddds...",
            "...jjjjj...",
            "..jjjjjjj..",
            ".jjaaaaajj.",
            "..jjaaaajj.",
            "..nn..nn...",
            "..kk..kk...",
            ".tqqqqqqqt.",
            "..v.....v.."
        ],
        playerB: [
            "...hhhhh...",
            "..hlhhhhh..",
            ".hhhhhlhhh.",
            ".hhssssshh.",
            "..sskskss..",
            "...sddds...",
            "...jjjjj...",
            "..jjjjjjj..",
            ".jjaaaaajj.",
            "..jjaaaajj.",
            "...nn.nn...",
            "...kk.kk...",
            ".tqqqqqqqt.",
            ".v.......v."
        ],
        playerJump: [
            "...hhhhh...",
            "..hlhhhhh..",
            ".hhhhhlhhh.",
            ".hhssssshh.",
            "..sskskss..",
            "...sddds...",
            ".j.jjjjj.j.",
            ".jjjjjjjjj.",
            "..jaaaaaj..",
            "..jjaaajj..",
            "...nn.nn...",
            "...kk.kk...",
            ".tqqqqqqqt.",
            "..v.....v.."
        ],

        // Maçons: capuzes, túnicas e símbolo dourado.
        mason: [
            "..kkkkk..",
            ".kkkkkkk.",
            "kkkssskkk",
            "kkkskskkk",
            ".kkkkkkk.",
            "..kkykk..",
            ".kkyqyk..",
            "..kkykk..",
            ".kkkkkkk.",
            "..kk.kk..",
            "..kk.kk..",
            ".ww...ww."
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

        // Grazi: coroa dourada, cabelo castanho e vestido rosa.
        grazi: [
            "...y.y....",
            "..yyyyyy..",
            ".hhhhhhhh.",
            "hhsssssshh",
            "hhskssskhh",
            "hhsssssshh",
            ".hhhhhhhh.",
            ".hh.pp.hh.",
            "..pppppp..",
            ".pppppppp.",
            "..pppppp..",
            "...ww.ww.."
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
    const GOAL_SCORE = 500;

    let animId = null;
    // idle | intro | playing | freeing | letter | kissing | won | gameover
    let state = "idle";
    let score = 0;
    let frame = 0;
    let tick = 0;          // contador de animação (roda sempre)
    let scroll = 0;        // deslocamento do cenário
    let curSpeed = 0;
    let shake = 0;
    let baseSpeed = 4.5;
    let kfcTimer = 0;
    let phaseTimer = 0;
    let letterOpenedAt = 0;
    let waitingLetterClose = false;
    let popups = [];
    let kissHearts = [];
    let sparks = [];

    const player = {
        x: 60,
        y: GROUND_Y - 42,
        w: 33,
        h: 42,
        scale: PIXEL,
        vy: 0,
        gravity: 0.68,
        baseJump: -11.6,
        superJump: -14.2,
        big: false,
        grounded: true
    };

    const grazi = {
        x: W - 95,
        y: GROUND_Y - 36,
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
        player.scale = isBig ? 4.2 : PIXEL;

        player.w = Math.round(11 * player.scale);
        player.h = Math.round(14 * player.scale);

        player.y = bottom - player.h;
    }

    function resetGame() {
        score = 0;
        frame = 0;
        scroll = 0;
        shake = 0;
        baseSpeed = 4.5;
        kfcTimer = 0;
        phaseTimer = 0;
        letterOpenedAt = 0;
        waitingLetterClose = false;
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

        prison.x = W + 140;
        grazi.x = prison.x + 24;
        grazi.y = GROUND_Y - 36;
        grazi.barsLift = 0;

        state = "intro";
        phaseTimer = 100;
    }

    function die() {
        state = "gameover";
        shake = 14;
        spawnSparks(player.x + player.w / 2, player.y + player.h / 2, "#ff4b6e", 22);
        spawnSparks(player.x + player.w / 2, player.y + player.h / 2, "#ffd166", 10);
    }

    function addPopup(text, x, y, color = "#fff") {
        popups.push({ text, x, y, color, life: 55 });
    }

    function startPlayingFromIntro() {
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
            player.vy = player.big ? player.superJump : player.baseJump;
            player.grounded = false;
            spawnSparks(player.x + player.w / 2, GROUND_Y, "#8d99ae", 4);
        }
    }

    function spawnEntities() {
        if (score >= GOAL_SCORE - 30) return;

        // Inimigos surgem um pouco mais frequentemente.
        if (frame % 78 === 0 && Math.random() > 0.10) {
            enemies.push({
                x: W + 20,
                y: GROUND_Y - 36,
                w: 27,
                h: 36
            });
        }

        if (frame % 120 === 0 && Math.random() > 0.2) {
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
        phaseTimer = 130;
        kissHearts = [];

        player.y = GROUND_Y - player.h;
        grazi.y = GROUND_Y - 36;
        player.x = prison.x - player.w - 4;
        grazi.x = prison.x - 16;
    }

    function openLetterStep() {
        state = "letter";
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

        const speedMult = kfcTimer > 0 ? 1.3 : 1;
        const speed = baseSpeed * speedMult;
        curSpeed = speed;

        if (score < GOAL_SCORE) {
            if (frame % 4 === 0) {
                score = Math.min(GOAL_SCORE, score + 1);

                // Aumento sutil da velocidade conforme a pontuação.
                baseSpeed = Math.min(7.4, 4.5 + score / 245);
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
                    if (player.big) {
                        applyPlayerSize(false);
                    }

                    // Recalcula a posição usando o tamanho normal.
                    player.x = grazi.x - player.w - 22;
                    player.y = GROUND_Y - player.h;
                    player.vy = 0;
                    player.grounded = true;

                    state = "freeing";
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

        if (player.y >= GROUND_Y - player.h) {
            player.y = GROUND_Y - player.h;
            player.vy = 0;
            player.grounded = true;
        }

        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];

            e.x -= speed;

            const hit =
                player.x < e.x + e.w - 4 &&
                player.x + player.w > e.x + 4 &&
                player.y < e.y + e.h &&
                player.y + player.h > e.y + 4;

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
                    continue;

                } else if (player.big) {
                    enemies.splice(i, 1);

                    applyPlayerSize(false);
                    kfcTimer = 50;
                    shake = 6;
                    spawnSparks(player.x + player.w / 2, player.y + player.h / 2, "#ffd166", 14);

                    addPopup(
                        "ENCOLHEU!",
                        player.x,
                        player.y - 12,
                        "#ffd166"
                    );

                    continue;

                } else {
                    die();
                    return;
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
                    applyPlayerSize(true);

                    if (score < GOAL_SCORE) {
                        score = Math.min(GOAL_SCORE, score + 50);
                    }

                    spawnSparks(it.x + 12, it.y + 12, "#ffd166", 14);
                    addPopup(
                        "SUCO DE MARACUJÁ! +PULO",
                        player.x,
                        player.y - 14,
                        "#ffd166"
                    );

                } else {
                    kfcTimer = 240;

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
        grazi.y = GROUND_Y - 36 - hop;

        if (phaseTimer % 10 === 0) {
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
            grazi.y = GROUND_Y - 36;
            state = "won";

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

        glowText("♥", bx + bw + 14, by + 13, "#ff4b6e", 22, "left", 10);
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

        if (player.big) {
            const label = "MARACUJÁ";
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
            shadowAt(grazi.x + 15, 30);
            drawSprite(SPRITES.grazi, grazi.x, grazi.y + bob, PIXEL);

            if (state === "playing" || state === "freeing") {
                glowText("♥", grazi.x + 15, grazi.y - 8 + Math.sin(tick * 0.1) * 3, "#ff4b6e", 20, "center", 8);
            }
        }

        items.forEach(drawItem);

        enemies.forEach((e) => {
            shadowAt(e.x + e.w / 2, 30);
            const bob = Math.abs(Math.sin(tick * 0.18 + e.x * 0.05)) * 2;
            drawSprite(SPRITES.mason, e.x, e.y - bob, PIXEL);
        });

        // Murilo
        shadowAt(player.x + player.w / 2, player.w, GROUND_Y - (player.y + player.h));

        let pSprite = SPRITES.playerA;
        if (!player.grounded) pSprite = SPRITES.playerJump;
        else if (state === "playing" && Math.floor(frame / 6) % 2 === 1) pSprite = SPRITES.playerB;

        const rideBob = state === "playing" && player.grounded && Math.floor(frame / 6) % 2 === 1 ? 1 : 0;

        if (kfcTimer > 0 && frame % 6 < 3) {
            ctx.save();
            ctx.globalAlpha = 0.65;
            drawSprite(pSprite, player.x, player.y + rideBob, player.scale);
            ctx.restore();
        } else {
            drawSprite(pSprite, player.x, player.y + rideBob, player.scale);
        }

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
        else if (state === "playing") updatePlaying();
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
        jump();
    });

    window.addEventListener("keydown", (e) => {
        if (modal.style.display !== "flex") return;

        if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
            e.preventDefault();
            jump();
        }

        if (e.code === "Escape") {
            closeGame();
        }
    });

    closeBtn.addEventListener("click", closeGame);
})();

(() => {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const modal = document.getElementById("gameModal");
    const closeBtn = document.getElementById("closeGameBtn");
    const letterModal = document.getElementById("letterModal");
    const closeLetterBtn = document.getElementById("closeLetter");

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
        m: "#754c24"
    };

    const SPRITES = {
        // Murilo: cabelo cacheado, cavanhaque, jaqueta e skate.
        player: [
            "...hhhhh...",
            "..hhhhhhh..",
            ".hhhhh.hhh.",
            ".hhssssshh.",
            "..sskskss..",
            "...sddds...",
            "...nnnnn...",
            "..nnnnnnn..",
            ".nnaaaaann.",
            "..nnnaaaann.",
            "..nn..nn...",
            "..kk..kk...",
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
                    scale,
                    scale
                );
            }
        }
    }

    const GROUND_Y = 196;
    const GOAL_SCORE = 500;

    let animId = null;
    // idle | intro | playing | freeing | letter | kissing | won | gameover
    let state = "idle";
    let score = 0;
    let frame = 0;
    let baseSpeed = 4.5;
    let kfcTimer = 0;
    let phaseTimer = 0;
    let letterOpenedAt = 0;
    let waitingLetterClose = false;
    let popups = [];
    let kissHearts = [];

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
        x: canvas.width - 95,
        y: GROUND_Y - 36,
        barsLift: 0
    };

    const prison = {
        x: canvas.width - 122,
        w: 76,
        h: 84
    };

    let enemies = [];
    let items = [];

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
        baseSpeed = 4.5;
        kfcTimer = 0;
        phaseTimer = 0;
        letterOpenedAt = 0;
        waitingLetterClose = false;
        enemies = [];
        items = [];
        popups = [];
        kissHearts = [];

        applyPlayerSize(false);
        player.x = 60;
        player.y = GROUND_Y - player.h;
        player.vy = 0;
        player.grounded = true;

        prison.x = canvas.width + 140;
        grazi.x = prison.x + 24;
        grazi.y = GROUND_Y - 36;
        grazi.barsLift = 0;

        state = "intro";
        phaseTimer = 100;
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
        }
    }

    function spawnEntities() {
        if (score >= GOAL_SCORE - 30) return;

        // Inimigos surgem um pouco mais frequentemente.
        if (frame % 78 === 0 && Math.random() > 0.10) {
            enemies.push({
                x: canvas.width + 20,
                y: GROUND_Y - 36,
                w: 27,
                h: 36
            });
        }

        if (frame % 120 === 0 && Math.random() > 0.2) {
            const type = Math.random() > 0.45 ? "maracuja" : "kfc";

            items.push({
                type,
                x: canvas.width + 20,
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

        if (phaseTimer <= 0) {
            startPlayingFromIntro();
        }
    }

    function updatePlaying() {
        frame++;

        if (kfcTimer > 0) kfcTimer--;

        const speedMult = kfcTimer > 0 ? 1.3 : 1;
        const speed = baseSpeed * speedMult;

        if (score < GOAL_SCORE) {
            if (frame % 4 === 0) {
                score = Math.min(GOAL_SCORE, score + 1);

                // Aumento sutil da velocidade conforme a pontuação.
                baseSpeed = Math.min(7.4, 4.5 + score / 245);
            }

            spawnEntities();
        } else {
            score = GOAL_SCORE;

            const targetPrisonX = canvas.width - 122;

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

                    addPopup("+50", e.x, e.y - 10, "#ffd166");
                    continue;

                } else if (player.big) {
                    enemies.splice(i, 1);

                    applyPlayerSize(false);
                    kfcTimer = 50;

                    addPopup(
                        "ENCOLHEU!",
                        player.x,
                        player.y - 12,
                        "#ffd166"
                    );

                    continue;

                } else {
                    state = "gameover";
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

        if (phaseTimer <= 0) {
            openLetterStep();
        }
    }

    function updateKissing() {
        phaseTimer--;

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
        }
    }

    function drawPrison() {
        const px = Math.round(prison.x);
        const py = GROUND_Y - prison.h;

        ctx.fillStyle = PALETTE.b;
        ctx.fillRect(px, py, prison.w, 6);

        const maxBarH = Math.max(
            0,
            prison.h - 6 - grazi.barsLift
        );

        for (
            let gx = px + 8;
            gx < px + prison.w - 4;
            gx += 12
        ) {
            ctx.fillRect(gx, py + 6, 4, maxBarH);
        }
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = "#ff4b6e";
        ctx.fillRect(0, GROUND_Y, canvas.width, 3);

        ctx.fillStyle = "#1b1420";
        ctx.fillRect(
            0,
            GROUND_Y + 3,
            canvas.width,
            canvas.height - GROUND_Y - 3
        );

        ctx.fillStyle = "#ff4b6e";
        ctx.font = "20px 'VT323', monospace";
        ctx.fillText(
            `PONTOS: ${score} / ${GOAL_SCORE}`,
            14,
            24
        );

        if (player.big) {
            ctx.fillStyle = "#ffd166";
            ctx.fillText("MARACUJÁ ATIVO", 205, 24);
        }

        if (kfcTimer > 0) {
            ctx.fillStyle = "#ff85a1";
            ctx.fillText("KFC ATIVO", 355, 24);
        }

        if (
            score >= GOAL_SCORE - 30 ||
            prison.x < canvas.width + 100
        ) {
            drawPrison();

            drawSprite(
                SPRITES.grazi,
                grazi.x,
                grazi.y,
                PIXEL
            );
        }

        enemies.forEach((e) => {
            drawSprite(SPRITES.mason, e.x, e.y, PIXEL);
        });

        items.forEach((it) => {
            drawSprite(SPRITES[it.type], it.x, it.y, PIXEL);
        });

        if (kfcTimer > 0 && frame % 6 < 3) {
            ctx.save();
            ctx.globalAlpha = 0.65;

            drawSprite(
                SPRITES.player,
                player.x,
                player.y,
                player.scale
            );

            ctx.restore();
        } else {
            drawSprite(
                SPRITES.player,
                player.x,
                player.y,
                player.scale
            );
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

            ctx.fillStyle = "#ff85a1";
            ctx.font = "18px 'VT323', monospace";
            ctx.textAlign = "center";

            ctx.fillText(
                "*mwa*",
                midX,
                GROUND_Y - 56
            );

            ctx.textAlign = "left";

            kissHearts.forEach((h) => {
                ctx.save();

                ctx.globalAlpha = Math.max(0, h.alpha);
                ctx.fillStyle = "#ff4b6e";
                ctx.font = "22px 'VT323', monospace";

                ctx.fillText(h.char, h.x, h.y);

                ctx.restore();
            });
        }

        popups.forEach((p) => {
            ctx.fillStyle = p.color;
            ctx.font = "16px 'VT323', monospace";
            ctx.fillText(p.text, p.x, p.y);
        });

        if (state === "intro") {
            ctx.fillStyle = "rgba(0,0,0,0.82)";
            ctx.fillRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            ctx.fillStyle = "#ff4b6e";
            ctx.font = "28px 'VT323', monospace";
            ctx.textAlign = "center";

            ctx.fillText(
                "os maçons prenderam a princesa! corra!",
                canvas.width / 2,
                108
            );

            ctx.fillStyle = "#ffd166";
            ctx.font = "19px 'VT323', monospace";

            ctx.fillText(
                "toque ou aperte espaço pra começar",
                canvas.width / 2,
                140
            );

            ctx.textAlign = "left";
        }

        if (state === "gameover") {
            ctx.fillStyle = "rgba(0,0,0,0.78)";
            ctx.fillRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            ctx.fillStyle = "#ff4b6e";
            ctx.font = "30px 'VT323', monospace";
            ctx.textAlign = "center";

            ctx.fillText(
                "OS MAÇONS TE PEGARAM!",
                canvas.width / 2,
                102
            );

            ctx.fillStyle = "#fff";
            ctx.font = "20px 'VT323', monospace";

            ctx.fillText(
                "toque ou aperte espaço pra tentar de novo",
                canvas.width / 2,
                136
            );

            ctx.textAlign = "left";
        }

        if (state === "won") {
            ctx.fillStyle = "rgba(0,0,0,0.84)";
            ctx.fillRect(
                0,
                0,
                canvas.width,
                canvas.height
            );

            ctx.fillStyle = "#ffd166";
            ctx.font = "34px 'VT323', monospace";
            ctx.textAlign = "center";

            ctx.fillText(
                "obaaa vc ganhou!!!",
                canvas.width / 2,
                106
            );

            ctx.fillStyle = "#aaa";
            ctx.font = "17px 'VT323', monospace";

            ctx.fillText(
                "(toque ou espaço pra jogar de novo)",
                canvas.width / 2,
                142
            );

            ctx.textAlign = "left";
        }
    }

    function loop() {
        if (state === "intro") updateIntro();
        else if (state === "playing") updatePlaying();
        else if (state === "freeing") updateFreeing();
        else if (state === "kissing") updateKissing();

        draw();

        animId = requestAnimationFrame(loop);
    }

    function openGame() {
        modal.style.display = "flex";

        resetGame();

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

        if (e.code === "Space" || e.code === "ArrowUp") {
            e.preventDefault();
            jump();
        }

        if (e.code === "Escape") {
            closeGame();
        }
    });

    closeBtn.addEventListener("click", closeGame);
})();

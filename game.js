(() => {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const modal = document.getElementById("gameModal");
    const closeBtn = document.getElementById("closeGameBtn");

    // =========================================================================
    // PIXEL ART (edite as matrizes aqui para melhorar sua arte depois)
    // Cada caractere aponta para uma cor em PALETTE. "." = transparente.
    // =========================================================================
    const PIXEL = 3;

    const PALETTE = {
        k: "#14141c", // contorno / preto
        w: "#f4f4f8", // branco
        s: "#e0ac69", // pele
        d: "#b57c46", // sombra pele
        h: "#1c1614", // cabelo
        c: "#24242c", // camiseta escura
        g: "#3a4f41", // calça verde escuro
        r: "#ff4b6e", // rosa/vermelho destaque
        y: "#ffd166", // amarelo / ouro
        o: "#f77f00", // laranja (suco / kfc)
        b: "#8d99ae", // grades / cinza
        p: "#ff85a1"  // bochecha / coração
    };

    const SPRITES = {
        // 9x12 pixels base -> vira 27x36 no canvas (e 39x52 com suco de maracujá)
        player: [
            "..hhhhh..",
            ".hhhhhhh.",
            "..sssss..",
            "..skssk..",
            "...shh...",
            ".cccccccc",
            "cc.cccc.cc",
            "s..cccc..s",
            "...cccc..",
            "..gg..gg.",
            "..gg..gg.",
            "..kk..kk."
        ],
        // 9x12 pixels -> maçom de terno, cartola e detalhe dourado
        mason: [
            "..kkkkk..",
            ".kkkkkkk.",
            "kkkkkkkkk",
            "..sssss..",
            "..skssk..",
            "..kyyyk..",
            ".kkkkkkkk",
            "kk.kwk.kk",
            "...kwk...",
            "..kk.kk..",
            "..kk.kk..",
            "..ww.ww.."
        ],
        // 8x8 pixels -> suco de maracujá (efeito cogumelo: cresce + pula mais alto)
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
        // 8x8 pixels -> pacotinho de frango do KFC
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
        // 10x12 pixels -> ela na prisão
        grazi: [
            "..hhhhhh..",
            ".hhhhhhhh.",
            "hh.ssss.hh",
            "hh.sksk.hh",
            "hh.spps.hh",
            "...ssss...",
            "..rrrrrr..",
            ".rr.rr.rr.",
            "ss..rr..ss",
            "....rr....",
            "...ww.ww..",
            "...kk.kk.."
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

    // =========================================================================
    // MECÂNICA DO JOGO
    // =========================================================================
    const GROUND_Y = 196;
    const GOAL_SCORE = 500;

    let animId = null;
    // idle | playing | rescuing | won | gameover
    let state = "idle";
    let score = 0;
    let frame = 0;
    let baseSpeed = 4.2;
    let kfcTimer = 0;
    let rescueTimer = 0;
    let popups = [];

    const player = {
        x: 60,
        y: GROUND_Y - 36,
        w: 27,
        h: 36,
        scale: PIXEL,
        vy: 0,
        gravity: 0.68,
        baseJump: -11.6,
        superJump: -14.2,
        big: false,
        grounded: true
    };

    const prison = {
        x: canvas.width + 120,
        w: 76,
        h: 84
    };

    let enemies = [];
    let items = [];

    function applyPlayerSize(isBig) {
        const bottom = player.y + player.h;
        player.big = isBig;
        player.scale = isBig ? 4.2 : PIXEL;
        player.w = Math.round(9 * player.scale);
        player.h = Math.round(12 * player.scale);
        player.y = bottom - player.h;
    }

    function resetGame() {
        score = 0;
        frame = 0;
        baseSpeed = 4.2;
        kfcTimer = 0;
        rescueTimer = 0;
        enemies = [];
        items = [];
        popups = [];
        applyPlayerSize(false);
        player.x = 60;
        player.y = GROUND_Y - player.h;
        player.vy = 0;
        player.grounded = true;
        prison.x = canvas.width + 140;
        state = "playing";
    }

    function addPopup(text, x, y, color = "#fff") {
        popups.push({ text, x, y, color, life: 45 });
    }

    function jump() {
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
        // Para de gerar novos inimigos perto do final
        if (score >= GOAL_SCORE - 40) return;

        if (frame % 88 === 0 && Math.random() > 0.16) {
            enemies.push({
                x: canvas.width + 20,
                y: GROUND_Y - 36,
                w: 27,
                h: 36
            });
        }

        if (frame % 125 === 0 && Math.random() > 0.22) {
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

    function update() {
        frame++;
        if (kfcTimer > 0) kfcTimer--;

        const speedMult = kfcTimer > 0 ? 1.3 : 1;
        const speed = baseSpeed * speedMult;

        if (score < GOAL_SCORE) {
            if (frame % 6 === 0) {
                score += 1;
                baseSpeed = Math.min(7.2, 4.2 + score / 230);
            }
            spawnEntities();
        } else {
            // Chegou na pontuação alvo: a prisão vem entrando na tela
            prison.x = Math.max(canvas.width - 135, prison.x - speed);
            if (player.x + player.w + 18 >= prison.x) {
                player.x = prison.x - player.w - 18;
                state = "rescuing";
                rescueTimer = 75; // ~1.2s do beijo antes da tela final
                addPopup("♥", prison.x - 10, GROUND_Y - 58, "#ff4b6e");
                return;
            }
        }

        // Física vertical
        player.vy += player.gravity;
        player.y += player.vy;
        if (player.y >= GROUND_Y - player.h) {
            player.y = GROUND_Y - player.h;
            player.vy = 0;
            player.grounded = true;
        }

        // Maçons
        for (let i = enemies.length - 1; i >= 0; i--) {
            const e = enemies[i];
            e.x -= speed;

            const hit =
                player.x < e.x + e.w - 4 &&
                player.x + player.w > e.x + 4 &&
                player.y < e.y + e.h &&
                player.y + player.h > e.y + 4;

            if (hit) {
                const stomped = player.vy > 0 && player.y + player.h - player.vy <= e.y + 14;
                if (kfcTimer > 0 || stomped) {
                    enemies.splice(i, 1);
                    if (score < GOAL_SCORE) score = Math.min(GOAL_SCORE, score + 50);
                    if (stomped) player.vy = -8.5;
                    addPopup("+50", e.x, e.y - 10, "#ffd166");
                    continue;
                } else if (player.big) {
                    // Igual no Mario: se tá grande pelo suco, encolhe e ganha invencibilidade curta
                    enemies.splice(i, 1);
                    applyPlayerSize(false);
                    kfcTimer = 50;
                    addPopup("ENCOLHEU!", player.x, player.y - 12, "#ffd166");
                    continue;
                } else {
                    state = "gameover";
                    return;
                }
            }

            if (e.x + e.w < 0) enemies.splice(i, 1);
        }

        // Itens (Suco de maracujá = cogumelo / KFC = turbo)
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
                    if (score < GOAL_SCORE) score = Math.min(GOAL_SCORE, score + 50);
                    addPopup("SUCO DE MARACUJÁ! +PULO", player.x, player.y - 14, "#ffd166");
                } else {
                    kfcTimer = 240;
                    if (score < GOAL_SCORE) score = Math.min(GOAL_SCORE, score + 100);
                    addPopup("KFC TURBO!", player.x, player.y - 14, "#ff6b6b");
                }
                continue;
            }

            if (it.x + it.w < 0) items.splice(i, 1);
        }

        for (let i = popups.length - 1; i >= 0; i--) {
            popups[i].y -= 0.7;
            popups[i].life--;
            if (popups[i].life <= 0) popups.splice(i, 1);
        }
    }

    function updateRescue() {
        rescueTimer--;
        if (rescueTimer <= 0) {
            state = "won";
        }
    }

    function drawPrison() {
        const px = Math.round(prison.x);
        const py = GROUND_Y - prison.h;

        // Ela dentro da cela
        drawSprite(SPRITES.grazi, px + 22, GROUND_Y - 36, PIXEL);

        // Grades da prisão
        ctx.fillStyle = PALETTE.b;
        ctx.fillRect(px, py, prison.w, 6); // teto
        for (let gx = px + 8; gx < px + prison.w - 4; gx += 12) {
            ctx.fillRect(gx, py + 6, 4, prison.h - 6);
        }
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Chão pixelado
        ctx.fillStyle = "#ff4b6e";
        ctx.fillRect(0, GROUND_Y, canvas.width, 3);
        ctx.fillStyle = "#1b1420";
        ctx.fillRect(0, GROUND_Y + 3, canvas.width, canvas.height - GROUND_Y - 3);

        // HUD
        ctx.fillStyle = "#ff4b6e";
        ctx.font = "20px 'VT323', monospace";
        ctx.fillText(`PONTOS: ${score} / ${GOAL_SCORE}`, 14, 24);

        if (player.big) {
            ctx.fillStyle = "#ffd166";
            ctx.fillText("MARACUJÁ ATIVO", 205, 24);
        }
        if (kfcTimer > 0) {
            ctx.fillStyle = "#ff85a1";
            ctx.fillText("KFC ATIVO", 355, 24);
        }

        // Prisão (quando perto do fim)
        if (score >= GOAL_SCORE - 40 || prison.x < canvas.width + 100) {
            drawPrison();
        }

        // Inimigos e itens
        enemies.forEach((e) => drawSprite(SPRITES.mason, e.x, e.y, PIXEL));
        items.forEach((it) => drawSprite(SPRITES[it.type], it.x, it.y, PIXEL));

        // Jogador
        if (kfcTimer > 0 && frame % 6 < 3) {
            ctx.save();
            ctx.globalAlpha = 0.65;
            drawSprite(SPRITES.player, player.x, player.y, player.scale);
            ctx.restore();
        } else {
            drawSprite(SPRITES.player, player.x, player.y, player.scale);
        }

        // Coração na cena do beijo
        if (state === "rescuing") {
            ctx.fillStyle = "#ff4b6e";
            ctx.font = "28px 'VT323', monospace";
            ctx.fillText("♥", prison.x - 16, GROUND_Y - 46);
        }

        // Popups
        popups.forEach((p) => {
            ctx.fillStyle = p.color;
            ctx.font = "16px 'VT323', monospace";
            ctx.fillText(p.text, p.x, p.y);
        });

        if (state === "gameover") {
            ctx.fillStyle = "rgba(0,0,0,0.78)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "#ff4b6e";
            ctx.font = "30px 'VT323', monospace";
            ctx.textAlign = "center";
            ctx.fillText("OS MAÇONS TE PEGARAM!", canvas.width / 2, 102);
            ctx.fillStyle = "#fff";
            ctx.font = "20px 'VT323', monospace";
            ctx.fillText("toque ou aperte espaço pra tentar de novo", canvas.width / 2, 136);
            ctx.textAlign = "left";
        }

        if (state === "won") {
            ctx.fillStyle = "rgba(0,0,0,0.84)";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "#ffd166";
            ctx.font = "34px 'VT323', monospace";
            ctx.textAlign = "center";
            ctx.fillText("obaaa vc venceu!!!", canvas.width / 2, 100);
            ctx.fillStyle = "#ff85a1";
            ctx.font = "20px 'VT323', monospace";
            ctx.fillText("você salvou ela da prisão ♥", canvas.width / 2, 132);
            ctx.fillStyle = "#aaa";
            ctx.font = "17px 'VT323', monospace";
            ctx.fillText("(toque ou espaço pra jogar de novo)", canvas.width / 2, 165);
            ctx.textAlign = "left";
        }
    }

    function loop() {
        if (state === "playing") update();
        else if (state === "rescuing") updateRescue();
        draw();
        animId = requestAnimationFrame(loop);
    }

    function openGame() {
        modal.style.display = "flex";
        resetGame();
        if (!animId) loop();
    }

    function closeGame() {
        modal.style.display = "none";
        state = "idle";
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
        if (e.code === "Escape") closeGame();
    });

    closeBtn.addEventListener("click", closeGame);
})();

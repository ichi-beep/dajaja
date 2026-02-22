// Game Configuration
const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 800;

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.score = 0;
        this.lives = 3;
        this.gameOver = false;
        this.gameActive = false;

        this.player = new Player(this);
        this.bullets = [];
        this.enemies = [];
        this.particles = [];

        this.keys = {};
        this.touchX = null;
        this.touchY = null;
        this.isTouching = false;

        this.lastTime = 0;
        this.enemySpawnTimer = 0;

        this.ui = {
            score: document.getElementById('score'),
            lives: document.getElementById('lives'),
            gameOver: document.getElementById('game-over'),
            startScreen: document.getElementById('start-screen')
        };

        this.resize();
        this.initInput();
        window.addEventListener('resize', () => this.resize());
        this.loop = this.loop.bind(this);
    }

    resize() {
        // Keep aspect ratio
        const screenWidth = window.innerWidth;
        const screenHeight = window.innerHeight;
        const scale = Math.min(screenWidth / CANVAS_WIDTH, screenHeight / CANVAS_HEIGHT);

        this.canvas.width = CANVAS_WIDTH;
        this.canvas.height = CANVAS_HEIGHT;
        this.canvas.style.width = `${CANVAS_WIDTH * scale}px`;
        this.canvas.style.height = `${CANVAS_HEIGHT * scale}px`;
    }

    initInput() {
        // Keyboard Input
        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            if (e.code === 'Space') {
                this.handleAction();
            }
        });

        window.addEventListener('keyup', e => {
            this.keys[e.code] = false;
        });

        // Touch Input
        this.canvas.addEventListener('touchstart', e => {
            e.preventDefault();
            this.isTouching = true;
            this.updateTouchPosition(e.touches[0]);
            this.handleAction();
        }, { passive: false });

        this.canvas.addEventListener('touchmove', e => {
            e.preventDefault();
            this.updateTouchPosition(e.touches[0]);
        }, { passive: false });

        this.canvas.addEventListener('touchend', e => {
            e.preventDefault();
            this.isTouching = false;
            this.touchX = null;
            this.touchY = null;
        }, { passive: false });
    }

    updateTouchPosition(touch) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        this.touchX = (touch.clientX - rect.left) * scaleX;
        this.touchY = (touch.clientY - rect.top) * scaleY;
    }

    handleAction() {
        if (!this.gameActive && !this.gameOver) {
            this.startGame();
        } else if (this.gameOver) {
            this.resetGame();
        } else {
            this.player.shoot();
        }
    }

    startGame() {
        this.gameActive = true;
        this.ui.startScreen.classList.add('hidden');
        this.lastTime = performance.now();
        requestAnimationFrame(this.loop);
    }

    resetGame() {
        this.score = 0;
        this.lives = 3;
        this.gameOver = false;
        this.gameActive = true;
        this.bullets = [];
        this.enemies = [];
        this.particles = [];
        this.player.reset();
        this.ui.gameOver.classList.add('hidden');
        this.updateUI();
        this.lastTime = performance.now();
        requestAnimationFrame(this.loop);
    }

    updateUI() {
        this.ui.score.innerText = `SCORE: ${this.score}`;
        this.ui.lives.innerText = `LIVES: ${this.lives}`;
    }

    spawnEnemy(deltaTime) {
        this.enemySpawnTimer += deltaTime;
        if (this.enemySpawnTimer > 1000) {
            this.enemies.push(new Enemy(this));
            this.enemySpawnTimer = 0;
        }
    }

    update(deltaTime) {
        if (!this.gameActive || this.gameOver) return;

        this.player.update(deltaTime);

        // Use for loop for safe removal
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            this.bullets[i].update(deltaTime);
            if (this.bullets[i].markedForDeletion) this.bullets.splice(i, 1);
        }

        for (let i = this.enemies.length - 1; i >= 0; i--) {
            this.enemies[i].update(deltaTime);
            if (this.enemies[i].markedForDeletion) this.enemies.splice(i, 1);
        }

        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update(deltaTime);
            if (this.particles[i].markedForDeletion) this.particles.splice(i, 1);
        }

        this.spawnEnemy(deltaTime);
        this.checkCollisions();
    }

    checkCollisions() {
        this.bullets.forEach(bullet => {
            if (!bullet.friendly) return;

            this.enemies.forEach(enemy => {
                if (!enemy.markedForDeletion && this.checkCollision(bullet, enemy)) {
                    enemy.takeDamage(1);
                    bullet.markedForDeletion = true;
                    if (enemy.markedForDeletion) {
                        this.score += 100;
                        this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
                        this.updateUI();
                    }
                }
            });
        });

        this.enemies.forEach(enemy => {
            if (!enemy.markedForDeletion && this.checkCollision(this.player, enemy)) {
                enemy.markedForDeletion = true;
                this.createExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
                this.playerHit();
            }
        });
    }

    checkCollision(rect1, rect2) {
        return (
            rect1.x < rect2.x + rect2.width &&
            rect1.x + rect1.width > rect2.x &&
            rect1.y < rect2.y + rect2.height &&
            rect1.y + rect1.height > rect2.y
        );
    }

    playerHit() {
        this.lives--;
        this.updateUI();
        this.createExplosion(this.player.x + this.player.width / 2, this.player.y + this.player.height / 2, '#ff0000');
        if (this.lives <= 0) {
            this.gameOver = true;
            this.gameActive = false;
            this.ui.gameOver.classList.remove('hidden');
        } else {
            this.player.resetPosition();
        }
    }

    createExplosion(x, y, color = '#ffaa00') {
        for (let i = 0; i < 10; i++) {
            this.particles.push(new Particle(this, x, y, color));
        }
    }

    draw() {
        this.ctx.fillStyle = '#000011';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Stars
        this.ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 30; i++) {
            this.ctx.fillRect((Math.random() * this.canvas.width), (Math.random() * this.canvas.height), 2, 2);
        }

        this.player.draw(this.ctx);
        this.bullets.forEach(bullet => bullet.draw(this.ctx));
        this.enemies.forEach(enemy => enemy.draw(this.ctx));
        this.particles.forEach(particle => particle.draw(this.ctx));
    }

    loop(timestamp) {
        if (!this.lastTime) this.lastTime = timestamp;
        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update(deltaTime);
        this.draw();

        if (!this.gameOver) {
            requestAnimationFrame(this.loop);
        }
    }
}

class Player {
    constructor(game) {
        this.game = game;
        this.width = 50;
        this.height = 50;
        this.x = this.game.canvas.width / 2 - this.width / 2;
        this.y = this.game.canvas.height - this.height - 20;
        this.speed = 0.4;
        this.color = '#00ffff';
    }

    update(deltaTime) {
        // Keyboard controls
        if (this.game.keys['ArrowLeft'] && this.x > 0) {
            this.x -= this.speed * deltaTime;
        }
        if (this.game.keys['ArrowRight'] && this.x < this.game.canvas.width - this.width) {
            this.x += this.speed * deltaTime;
        }
        if (this.game.keys['ArrowUp'] && this.y > 0) {
            this.y -= this.speed * deltaTime;
        }
        if (this.game.keys['ArrowDown'] && this.y < this.game.canvas.height - this.height) {
            this.y += this.speed * deltaTime;
        }

        // Touch controls
        if (this.game.isTouching && this.game.touchX !== null) {
            // Smoothly move towards touch position
            const targetX = this.game.touchX - this.width / 2;
            const targetY = this.game.touchY - this.height - 50; // Offset Y a bit so finger doesn't cover player

            const dx = targetX - this.x;
            const dy = targetY - this.y;

            this.x += dx * 0.15; // Simple easing
            this.y += dy * 0.15;

            // Constrain to bounds
            this.x = Math.max(0, Math.min(this.game.canvas.width - this.width, this.x));
            this.y = Math.max(0, Math.min(this.game.canvas.height - this.height, this.y));

            // Auto-shoot while touching (optional, or rely on handleAction start)
            if (Math.random() < 0.05) this.shoot();
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(this.x + this.width / 2, this.y);
        ctx.lineTo(this.x + this.width, this.y + this.height);
        ctx.lineTo(this.x, this.y + this.height);
        ctx.closePath();
        ctx.fill();

        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    shoot() {
        this.game.bullets.push(new Bullet(this.game, this.x + this.width / 2 - 2.5, this.y, -0.8));
    }

    reset() {
        this.resetPosition();
    }

    resetPosition() {
        this.x = this.game.canvas.width / 2 - this.width / 2;
        this.y = this.game.canvas.height - this.height - 20;
    }
}

class Bullet {
    constructor(game, x, y, speedY, friendly = true) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = 5;
        this.height = 15;
        this.speedY = speedY;
        this.friendly = friendly;
        this.markedForDeletion = false;
        this.color = friendly ? '#ff0' : '#f00';
    }

    update(deltaTime) {
        this.y += this.speedY * deltaTime;

        if (this.y < -50 || this.y > this.game.canvas.height + 50) {
            this.markedForDeletion = true;
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

class Enemy {
    constructor(game) {
        this.game = game;
        this.width = 40;
        this.height = 40;
        this.x = Math.random() * (this.game.canvas.width - this.width);
        this.y = -this.height;
        this.speedY = Math.random() * 0.2 + 0.1;
        this.markedForDeletion = false;
        this.color = '#ff0000';
        this.health = 1;
    }

    update(deltaTime) {
        this.y += this.speedY * deltaTime;

        if (this.y > this.game.canvas.height) {
            this.markedForDeletion = true;
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);

        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.shadowBlur = 0;
    }

    takeDamage(amount) {
        this.health -= amount;
        if (this.health <= 0) {
            this.markedForDeletion = true;
        }
    }
}

class Particle {
    constructor(game, x, y, color) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.size = Math.random() * 3 + 2;
        this.speedX = (Math.random() - 0.5) * 0.5;
        this.speedY = (Math.random() - 0.5) * 0.5;
        this.color = color;
        this.life = 1.0;
        this.decay = Math.random() * 0.02 + 0.01;
        this.markedForDeletion = false;
    }

    update(deltaTime) {
        this.x += this.speedX * deltaTime;
        this.y += this.speedY * deltaTime;
        this.life -= this.decay;
        if (this.life <= 0) {
            this.markedForDeletion = true;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// Start the game
window.addEventListener('load', () => {
    const game = new Game();
});

const canvas = document.getElementById('battleCanvas');
const ctx = canvas.getContext('2d');
const loadingUI = document.getElementById('loadingUI');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// --- 1. ASSET MANAGER (PRO FEATURE) ---
// This ensures the animation doesn't start until images are loaded
const assets = {
    background: new Image(),
    hero: new Image(),
    villain: new Image()
};

let assetsLoaded = 0;
const totalAssets = 3;

function checkLoad() {
    assetsLoaded++;
    if (assetsLoaded === totalAssets) {
        loadingUI.style.opacity = '0';
        setTimeout(() => new AnimeEngine(), 500); // Start engine after fade
    }
}

// IMPORTANT: Set crossOrigin before setting the source URL
assets.background.crossOrigin = "Anonymous";
assets.hero.crossOrigin = "Anonymous";
assets.villain.crossOrigin = "Anonymous";

// Pulling images directly from the web!
assets.background.src = 'https://images.unsplash.com/photo-1605806616949-1e87b487cb2a?q=80&w=1920&auto=format&fit=crop'; // Epic dark city background
assets.hero.src = 'https://cdn.pixabay.com/photo/2017/08/27/23/59/marvel-2688068_960_720.png'; // Transparent hero placeholder
assets.villain.src = 'https://cdn.pixabay.com/photo/2024/02/17/16/08/ai-generated-8579695_960_720.png'; // Transparent villain placeholder

// Add load listeners, but also error listeners so the app doesn't crash if an image is missing
Object.values(assets).forEach(img => {
    img.onload = checkLoad;
    img.onerror = () => {
        console.warn('Failed to load an image, using fallback shape.');
        img.failed = true; // Flag to use fallback graphics
        checkLoad();
    };
});

// --- 2. PARTICLE PHYSICS ENGINE ---
class Particle {
    constructor(x, y, color, speed, size, life) {
        this.x = x;
        this.y = y;
        let angle = Math.random() * Math.PI * 2;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.color = color;
        this.size = size;
        this.life = life;
        this.maxLife = life;
    }
    
    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= dt;
    }
    
    draw(ctx) {
        ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
}

// --- 3. MAIN GAME LOOP ---
class AnimeEngine {
    constructor() {
        this.cx = canvas.width / 2;
        this.cy = canvas.height / 2;
        
        // Character states
        this.hero = { x: this.cx - 300, y: this.cy, width: 150, height: 200, aura: '#00ffff' };
        this.villain = { x: this.cx + 300, y: this.cy, width: 150, height: 200, aura: '#ff0000' };
        
        this.particles = [];
        this.state = 'STARE';
        this.timer = 0;
        this.screenShake = 0;
        
        this.lastTime = performance.now();
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    drawSprite(entity, image) {
        if (!image.failed) {
            // Draw actual image if it loaded successfully
            ctx.drawImage(image, entity.x - entity.width/2, entity.y - entity.height/2, entity.width, entity.height);
        } else {
            // Fallback: Glowing Orb
            ctx.shadowBlur = 30;
            ctx.shadowColor = entity.aura;
            ctx.fillStyle = entity.aura;
            ctx.beginPath();
            ctx.arc(entity.x, entity.y, 40, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0; // reset
        }
    }

    updateAndDraw(dt) {
        this.timer += dt;
        this.cx = canvas.width / 2;
        this.cy = canvas.height / 2;

        // Apply Screen Shake
        if (this.screenShake > 0) {
            ctx.save();
            let dx = (Math.random() - 0.5) * this.screenShake;
            let dy = (Math.random() - 0.5) * this.screenShake;
            ctx.translate(dx, dy);
            this.screenShake -= dt * 100;
        }

        // --- DRAW BACKGROUND ---
        if (!assets.background.failed) {
            ctx.drawImage(assets.background, 0, 0, canvas.width, canvas.height);
        }

        // Apply "Lighter" composite operation so particle colors blend like glowing neon light
        ctx.globalCompositeOperation = 'lighter';

        // --- STATE MACHINE ---
        if (this.state === 'STARE') {
            // Generating aura particles
            this.particles.push(new Particle(this.hero.x, this.hero.y + 50, this.hero.aura, 50, 4, 1));
            this.particles.push(new Particle(this.villain.x, this.villain.y + 50, this.villain.aura, 50, 4, 1));
            
            if (this.timer > 3) {
                this.state = 'CLASH';
                this.timer = 0;
            }
        }
        else if (this.state === 'CLASH') {
            // High speed teleporting math
            if (this.timer % 0.15 < dt) {
                this.hero.x = this.cx + (Math.random() - 0.5) * 800;
                this.hero.y = this.cy + (Math.random() - 0.5) * 500;
                
                // Villain intercepts right in front of hero
                this.villain.x = this.hero.x + (Math.random() > 0.5 ? 100 : -100);
                this.villain.y = this.hero.y;

                this.screenShake = 20;
                
                // Impact sparks
                for(let i=0; i<15; i++) {
                    this.particles.push(new Particle((this.hero.x + this.villain.x)/2, this.hero.y, '#ffffff', 1000, 3, 0.5));
                }
            }

            if (this.timer > 4) {
                this.state = 'ULTIMATE';
                this.timer = 0;
                // Reset positions to opposite sides
                this.hero.x = this.cx - 350;
                this.hero.y = this.cy;
                this.villain.x = this.cx + 350;
                this.villain.y = this.cy;
            }
        }
        else if (this.state === 'ULTIMATE') {
            this.screenShake = 10;
            
            // Hero charges massive energy blast
            let chargeSize = Math.min(this.timer * 80, 200);
            ctx.fillStyle = this.hero.aura;
            ctx.beginPath();
            ctx.arc(this.hero.x + 100, this.hero.y, chargeSize, 0, Math.PI*2);
            ctx.fill();

            // Fire the beam
            if (this.timer > 2) {
                this.screenShake = 50; // Massive shake
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(this.hero.x + 100, this.hero.y - 50, canvas.width, 100);
                
                // Add surrounding purple/cyan energy to the beam
                ctx.fillStyle = this.hero.aura;
                ctx.fillRect(this.hero.x + 100, this.hero.y - 80, canvas.width, 30);
                ctx.fillRect(this.hero.x + 100, this.hero.y + 50, canvas.width, 30);
            }

            if (this.timer > 3) {
                this.state = 'STARE';
                this.timer = 0;
                this.particles = []; // Clear particles
            }
        }

        // Reset composite operation to normal to draw characters
        ctx.globalCompositeOperation = 'source-over';

        // Draw Characters
        this.drawSprite(this.hero, assets.hero);
        this.drawSprite(this.villain, assets.villain);

        // Draw and update particles
        ctx.globalCompositeOperation = 'lighter';
        this.particles = this.particles.filter(p => p.life > 0);
        this.particles.forEach(p => { 
            p.update(dt); 
            p.draw(ctx); 
        });
        ctx.globalCompositeOperation = 'source-over';

        // Restore context from screen shake
        if (this.screenShake > 0) ctx.restore();
    }

    loop(currentTime) {
        let dt = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        
        // Prevent huge lag spikes if you switch browser tabs
        if (dt > 0.1) dt = 0.1;

        // Cinematic Motion Blur (Draws a slightly transparent black rectangle instead of wiping the screen entirely)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        this.updateAndDraw(dt);
        requestAnimationFrame(this.loop);
    }
}

// Initiate the engine
new AnimeEngine();

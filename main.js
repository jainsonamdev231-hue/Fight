const canvas = document.getElementById('fightCanvas');
const ctx = canvas.getContext('2d');

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// --- SKELETAL FIGHTER CLASS ---
class Fighter {
    constructor(x, y, color, facingRight) {
        this.baseX = x;
        this.baseY = y;
        this.x = x;
        this.y = y;
        this.color = color;
        this.facing = facingRight ? 1 : -1; // 1 for right, -1 for left
        
        // Animation states
        this.bobTime = Math.random() * 100;
        this.actionState = 'IDLE'; // IDLE, PUNCH_L, PUNCH_R, HIT
        this.actionTimer = 0;

        // Arm Angles (in radians)
        this.targetAngles = {
            shoulderL: 0.5, elbowL: -1.0,
            shoulderR: 0.8, elbowR: -1.2
        };
        this.currentAngles = { ...this.targetAngles };
    }

    // Smoothly transition joints to new angles
    updateAngles(dt) {
        const speed = 15; // How fast the arms snap to position
        for (let joint in this.currentAngles) {
            this.currentAngles[joint] += (this.targetAngles[joint] - this.currentAngles[joint]) * speed * dt;
        }
    }

    setStance(stance) {
        if (stance === 'GUARD') {
            this.targetAngles = { shoulderL: 1.0, elbowL: -2.0, shoulderR: 1.2, elbowR: -2.2 };
        } else if (stance === 'PUNCH_L') {
            // Left arm straight out, right arm guards
            this.targetAngles = { shoulderL: -1.5, elbowL: -0.1, shoulderR: 1.2, elbowR: -2.2 };
        } else if (stance === 'PUNCH_R') {
            // Right arm straight out, left arm guards
            this.targetAngles = { shoulderL: 1.0, elbowL: -2.0, shoulderR: -1.5, elbowR: -0.1 };
        } else if (stance === 'HIT') {
            // Knocked back arms flailing
            this.targetAngles = { shoulderL: -0.5, elbowL: -0.5, shoulderR: -0.2, elbowR: -0.5 };
        }
    }

    drawArm(ctx, isBackArm) {
        const angles = isBackArm 
            ? { shoulder: this.currentAngles.shoulderR, elbow: this.currentAngles.elbowR } 
            : { shoulder: this.currentAngles.shoulderL, elbow: this.currentAngles.elbowL };
        
        const armColor = isBackArm ? '#333' : this.color; // Back arm is darker for depth

        ctx.save();
        // Shoulder Joint
        ctx.translate(0, -30); 
        ctx.rotate(angles.shoulder);
        
        // Upper Arm
        ctx.fillStyle = armColor;
        ctx.beginPath();
        ctx.roundRect(-8, 0, 16, 45, 8);
        ctx.fill();

        // Elbow Joint
        ctx.translate(0, 40);
        ctx.rotate(angles.elbow);
        
        // Lower Arm
        ctx.beginPath();
        ctx.roundRect(-6, 0, 12, 40, 6);
        ctx.fill();

        // Hand / Fist
        ctx.translate(0, 40);
        ctx.fillStyle = '#ffccaa'; // Skin tone fist
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }

    draw(ctx, dt) {
        this.updateAngles(dt);
        this.bobTime += dt * 5;
        
        // Breathing animation (bobbing up and down)
        let bob = Math.sin(this.bobTime) * 5;
        if (this.actionState === 'HIT') bob = 0; // Don't bob when hit

        ctx.save();
        ctx.translate(this.x, this.y + bob);
        ctx.scale(this.facing, 1); // Flip entire character based on facing direction

        // 1. Draw Back Arm first (so it renders behind torso)
        this.drawArm(ctx, true);

        // 2. Draw Back Leg
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.roundRect(-15, 20, 14, 50, 7);
        ctx.fill();

        // 3. Draw Torso
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.roundRect(-20, -40, 40, 70, 10);
        ctx.fill();

        // 4. Draw Head
        ctx.fillStyle = '#ffccaa';
        ctx.beginPath();
        ctx.arc(0, -60, 22, 0, Math.PI * 2);
        ctx.fill();
        // Head band / eye cover
        ctx.fillStyle = '#111';
        ctx.fillRect(-22, -68, 44, 12);

        // 5. Draw Front Leg
        ctx.fillStyle = '#444';
        ctx.beginPath();
        ctx.roundRect(5, 20, 14, 50, 7);
        ctx.fill();

        // 6. Draw Front Arm (renders on top of torso)
        this.drawArm(ctx, false);

        ctx.restore();
    }
}

// --- MAIN COMBAT ENGINE ---
class CombatEngine {
    constructor() {
        this.cx = canvas.width / 2;
        this.cy = canvas.height / 2 + 100; // Ground level
        
        this.p1 = new Fighter(this.cx - 250, this.cy, '#00bfff', true); // Cyan fighter
        this.p2 = new Fighter(this.cx + 250, this.cy, '#ff3333', false); // Red fighter
        
        this.state = 'APPROACH'; // APPROACH, BRAWL, SEPARATE
        this.timer = 0;
        this.screenShake = 0;
        
        this.lastTime = performance.now();
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    drawGround() {
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.ellipse(this.cx, this.cy + 75, 400, 40, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    drawImpactSpark(x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.random() * Math.PI);
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        // Star spark shape
        for(let i=0; i<4; i++) {
            ctx.ellipse(0, 0, 40, 4, 0, 0, Math.PI*2);
            ctx.rotate(Math.PI / 4);
        }
        ctx.fill();
        ctx.restore();
    }

    updateLogic(dt) {
        this.timer += dt;

        if (this.state === 'APPROACH') {
            this.p1.setStance('GUARD');
            this.p2.setStance('GUARD');
            
            // Walk towards each other
            if (this.p1.x < this.cx - 60) this.p1.x += 150 * dt;
            if (this.p2.x > this.cx + 60) this.p2.x -= 150 * dt;

            if (this.timer > 2) {
                this.state = 'BRAWL';
                this.timer = 0;
            }
        } 
        else if (this.state === 'BRAWL') {
            // Rapid punch logic triggered every 0.15 seconds
            if (this.timer % 0.3 < 0.15) {
                this.p1.setStance('PUNCH_L');
                this.p2.setStance('HIT');
                this.p2.x = this.cx + 70; // Knock back slightly
                if (Math.random() < 0.3) this.screenShake = 5;
            } else {
                this.p1.setStance('HIT');
                this.p2.setStance('PUNCH_R');
                this.p1.x = this.cx - 70;
                if (Math.random() < 0.3) this.screenShake = 5;
            }

            if (this.timer > 3) {
                this.state = 'SEPARATE';
                this.timer = 0;
                this.screenShake = 15; // Massive final hit shake
            }
        }
        else if (this.state === 'SEPARATE') {
            this.p1.setStance('GUARD');
            this.p2.setStance('GUARD');
            
            // Slide backward rapidly
            if (this.p1.x > this.cx - 250) this.p1.x -= 300 * dt;
            if (this.p2.x < this.cx + 250) this.p2.x += 300 * dt;

            if (this.timer > 2) {
                this.state = 'APPROACH';
                this.timer = 0;
            }
        }
    }

    loop(currentTime) {
        let dt = (currentTime - this.lastTime) / 1000;
        this.lastTime = currentTime;
        if (dt > 0.1) dt = 0.1;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        this.updateLogic(dt);

        // Screen Shake Apply
        if (this.screenShake > 0) {
            ctx.save();
            ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
            this.screenShake -= dt * 50;
        }

        this.drawGround();
        
        // Draw Characters
        this.p1.draw(ctx, dt);
        this.p2.draw(ctx, dt);

        // Draw impact sparks on top of hands during brawl
        if (this.state === 'BRAWL' && this.screenShake > 0) {
            this.drawImpactSpark(this.cx, this.cy - 40 + (Math.random() * 20 - 10));
        }

        if (this.screenShake > 0) ctx.restore();

        requestAnimationFrame(this.loop);
    }
}

// Start the hand-to-hand combat
new CombatEngine();

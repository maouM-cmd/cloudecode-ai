import type { SavedMecha } from './storage';
import { PetRenderer } from './pet';
import { BattleRenderer } from './battle3d';
import { HandTracker } from './handTracker';

export class BattleArena {
  private pet: PetRenderer;
  private battle3d: BattleRenderer;
  private logCallback: (msg: string) => void;
  private hpCallback: (p1Hp: number, p1Max: number, p2Hp: number, p2Max: number) => void;

  private isBattleOver = false;
  private p1Hp = 0;
  private p2Hp = 0;
  private p1MaxHp = 0;
  private p2MaxHp = 0;
  
  // Game state
  private enemyTime = 0;
  private playerCooldown = 0;
  private enemyCooldown = 0;

  constructor(
    pet: PetRenderer,
    battle3d: BattleRenderer,
    logCallback: (msg: string) => void,
    hpCallback: (p1Hp: number, p1Max: number, p2Hp: number, p2Max: number) => void
  ) {
    this.pet = pet;
    this.battle3d = battle3d;
    this.logCallback = logCallback;
    this.hpCallback = hpCallback;
  }

  public async startBattle(
    player: SavedMecha, 
    enemy: SavedMecha, 
    handTracker: HandTracker, 
    videoEl: HTMLVideoElement
  ) {
    this.isBattleOver = false;
    this.p1Hp = player.stats.hp;
    this.p1MaxHp = player.stats.hp;
    this.p2Hp = enemy.stats.hp;
    this.p2MaxHp = enemy.stats.hp;
    this.playerCooldown = 0;
    this.enemyCooldown = 2.0; // Enemy waits 2 secs before first attack

    this.battle3d.initFighters(player.imgDataUrl || '', enemy.imgDataUrl || '');
    this.battle3d.start();

    this.pet.speak('standby');
    this.logCallback(`BATTLE START! ${player.name} VS ${enemy.name}`);
    this.logCallback(`=== MANUAL CONTROL ENGAGED ===`);
    this.logCallback(`Move hand to steer. Make a fist to ATTACK!`);

    // Main Game Loop via BattleRenderer callback
    this.battle3d.onFrameUpdate = async (delta) => {
      if (this.isBattleOver) return;

      if (this.playerCooldown > 0) this.playerCooldown -= delta;
      if (this.enemyCooldown > 0) this.enemyCooldown -= delta;
      
      this.enemyTime += delta;

      // 1. Process Hand Tracking for Player
      const handState = await handTracker.detect(videoEl);
      if (handState && this.battle3d.p1Mesh && this.playerCooldown <= 0) {
        // --- GUARD: Prevent NaN from corrupting mesh positions ---
        if (Number.isNaN(handState.x) || Number.isNaN(handState.y)) {
          return;
        }

        // Map hand to TPS screen space
        const targetX = handState.x * 15; // -15 to 15
        const targetY = 2 + (handState.y * 10); // -8 to 12 roughly
        
        // CLAMP: Prevent moving off-screen
        const clampedX = Math.max(-12, Math.min(12, targetX));
        const clampedY = Math.max(0, Math.min(10, targetY));
        
        // Smooth interpolation
        this.battle3d.p1Mesh.position.x += (clampedX - this.battle3d.p1Mesh.position.x) * 10 * delta;
        this.battle3d.p1Mesh.position.y += (clampedY - this.battle3d.p1Mesh.position.y) * 10 * delta;

        // Player Attack Input
        if (handState.isPunching && this.playerCooldown <= 0) {
          this.playerCooldown = 1.0; 
          this.logCallback(`> ${player.name} SHOOT!`);
          
          this.battle3d.animateAttack(this.battle3d.p1Mesh, this.battle3d.p2Mesh, 0x00f3ff).then(() => {
            if (!this.battle3d.p2Mesh) return;
            // TPS Hit detection (X and Y must align)
            const xDist = Math.abs(this.battle3d.p1Mesh!.position.x - this.battle3d.p2Mesh.position.x);
            const yDist = Math.abs(this.battle3d.p1Mesh!.position.y - this.battle3d.p2Mesh.position.y);
            if (xDist < 4.0 && yDist < 4.0) { 
              const dmg = Math.floor(player.stats.atk * (1 + Math.random() * 0.2));
              this.applyDamage('p2', dmg, enemy.name);
            } else {
              this.logCallback(`> MISSED!`);
            }
          });
        }
      }

      // 2. Process Enemy AI
      if (this.battle3d.p2Mesh && !this.isBattleOver) {
        // Enemy evades randomly
        let targetEnemyX = Math.sin(this.enemyTime * 0.8) * 10;
        let targetEnemyY = 2 + Math.cos(this.enemyTime * 1.5) * 5;
        
        if (this.battle3d.p1Mesh) {
           // Bias towards player occasionally
           targetEnemyX += this.battle3d.p1Mesh.position.x * 0.3;
           targetEnemyY += this.battle3d.p1Mesh.position.y * 0.3; 
        }
        
        // CLAMP Enemy
        targetEnemyX = Math.max(-12, Math.min(12, targetEnemyX));
        targetEnemyY = Math.max(0, Math.min(10, targetEnemyY));

        this.battle3d.p2Mesh.position.x += (targetEnemyX - this.battle3d.p2Mesh.position.x) * 3 * delta;
        this.battle3d.p2Mesh.position.y += (targetEnemyY - this.battle3d.p2Mesh.position.y) * 3 * delta;

        // Enemy attacks
        if (this.enemyCooldown <= 0) {
          this.enemyCooldown = 2.0 + Math.random() * 1.5;
          this.logCallback(`> ${enemy.name} BEAM FIRE!`);
          
          this.battle3d.animateAttack(this.battle3d.p2Mesh, this.battle3d.p1Mesh, 0xff003c).then(() => {
            if (!this.battle3d.p1Mesh) return;
            const xDist = Math.abs(this.battle3d.p2Mesh!.position.x - this.battle3d.p1Mesh.position.x);
            const yDist = Math.abs(this.battle3d.p2Mesh!.position.y - this.battle3d.p1Mesh.position.y);
            if (xDist < 4.0 && yDist < 4.0) {
              const dmg = Math.floor(enemy.stats.atk * (1 + Math.random() * 0.2));
              this.applyDamage('p1', dmg, player.name);
            } else {
              this.logCallback(`> EVADED!`);
            }
          });
        }
      }
    };

    // Wait until battle is over
    return new Promise<void>((resolve) => {
      const checkOver = setInterval(() => {
        if (this.isBattleOver) {
          clearInterval(checkOver);
          resolve();
        }
      }, 500);
    });
  }

  private applyDamage(target: 'p1' | 'p2', amount: number, name: string) {
    if (this.isBattleOver) return;

    if (target === 'p1') {
      this.p1Hp -= amount;
      if (this.battle3d.p1Mesh) {
        this.battle3d.triggerDamage(this.battle3d.p1Mesh);
        this.battle3d.spawnHitParticles(this.battle3d.p1Mesh.position, 0xff0000);
      }
    } else {
      this.p2Hp -= amount;
      if (this.battle3d.p2Mesh) {
        this.battle3d.triggerDamage(this.battle3d.p2Mesh);
        this.battle3d.spawnHitParticles(this.battle3d.p2Mesh.position, 0x00f3ff);
      }
    }

    this.battle3d.shakeCamera(0.8, 0.3);
    this.showDamagePopup(amount, target);

    this.logCallback(`${name} took ${amount} damage!`);
    
    this.hpCallback(this.p1Hp, this.p1MaxHp, this.p2Hp, this.p2MaxHp); 

    if (this.p1Hp <= 0 || this.p2Hp <= 0) {
      this.endBattle(this.p1Hp > 0);
    }
  }

  private endBattle(playerWon: boolean) {
    this.isBattleOver = true;
    this.battle3d.onFrameUpdate = null; // stop logic

    if (playerWon) {
      this.pet.speak('found');
      this.logCallback(`ENEMY DESTROYED! YOU WIN!`);
      if (this.battle3d.p2Mesh) this.battle3d.explode(this.battle3d.p2Mesh);
    } else {
      this.pet.speak('standby');
      this.logCallback(`CRITICAL DAMAGE! YOU LOSE!`);
      if (this.battle3d.p1Mesh) this.battle3d.explode(this.battle3d.p1Mesh);
    }
  }

  private showDamagePopup(amount: number, target: 'p1' | 'p2') {
    const popup = document.createElement('div');
    popup.className = `damage-popup ${target === 'p1' ? 'player-dmg' : ''}`;
    popup.innerText = `-${amount}!!`;
    
    // Adjust screen positioning for TPS view
    popup.style.left = target === 'p1' ? '45%' : '55%';
    popup.style.top = target === 'p1' ? '70%' : '30%';
    
    document.getElementById('arena-overlay')!.appendChild(popup);
    
    setTimeout(() => {
      popup.remove();
    }, 1000);
  }
}

import './style.css';
import { initCamera } from './camera';
import { PetRenderer } from './pet';
import { Scanner } from './scanner';
import type { ScanResult } from './scanner';
import { StorageManager } from './storage';
import type { SavedMecha } from './storage';
import { BattleArena } from './arena';
import { BattleRenderer } from './battle3d';
import { HandTracker } from './handTracker';

// Helper: show/hide overlays via style.display (NOT classList)
function showOverlay(el: HTMLElement) { el.style.display = 'block'; }
function hideOverlay(el: HTMLElement) { el.style.display = 'none'; }

async function main() {
  const videoEl = document.getElementById('camera-feed') as HTMLVideoElement;
  const petCanvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
  const btnStartScan = document.getElementById('btn-start-scan') as HTMLButtonElement;
  const btnUseSample = document.getElementById('btn-use-sample') as HTMLButtonElement;
  const btnOpenHangar = document.getElementById('btn-open-hangar') as HTMLButtonElement;
  
  const sampleOverlay = document.getElementById('sample-overlay') as HTMLDivElement;
  const btnCloseSample = document.getElementById('btn-close-sample') as HTMLButtonElement;
  const sampleImages = document.querySelectorAll('.sample-img');
  
  const dialogueText = document.getElementById('dialogue-text') as HTMLParagraphElement;
  const scannerReticle = document.getElementById('scanner-reticle') as HTMLDivElement;
  
  const resultOverlay = document.getElementById('result-overlay') as HTMLDivElement;
  const btnCloseResult = document.getElementById('btn-close-result') as HTMLButtonElement;
  const btnSaveResult = document.getElementById('btn-save-result') as HTMLButtonElement;

  const hangarOverlay = document.getElementById('hangar-overlay') as HTMLDivElement;
  const hangarList = document.getElementById('hangar-list') as HTMLDivElement;
  const btnCloseHangar = document.getElementById('btn-close-hangar') as HTMLButtonElement;

  const arenaOverlay = document.getElementById('arena-overlay') as HTMLDivElement;
  const btnLeaveArena = document.getElementById('btn-leave-arena') as HTMLButtonElement;
  const battleLogBox = document.getElementById('battle-log') as HTMLDivElement;
  const battleCanvas = document.getElementById('battle-canvas') as HTMLCanvasElement;
  const btnStartBattle = document.getElementById('btn-start-battle') as HTMLButtonElement;
  const arenaCameraPreview = document.getElementById('arena-camera-preview') as HTMLVideoElement;

  const battleRenderer = new BattleRenderer(battleCanvas);

  let currentResult: ScanResult | null = null;
  let currentImageSrc: string | null = null;

  const typeText = async (text: string, speed = 30) => {
    dialogueText.innerHTML = '';
    for (let i = 0; i < text.length; i++) {
      dialogueText.innerHTML += text.charAt(i);
      await new Promise(r => setTimeout(r, speed));
    }
  };

  await typeText("システム起動... オペレーターとの通信を確立中...");

  const pet = new PetRenderer(petCanvas);
  pet.animate();

  try {
    await initCamera(videoEl);
    await typeText("カメラリンク接続完了。対象物のスキャンモジュールをロード中...");
  } catch (e) {
    await typeText("エラー：カメラへのアクセスが拒否されました。システムを停止します。");
    return;
  }

  const scanner = new Scanner();
  await scanner.init();

  const handTracker = new HandTracker();
  await handTracker.init();
  
  await typeText("スキャン＆トラッキングモジュール起動完了。いつでも行けるぜ、対象をカメラに映せ！");
  btnStartScan.disabled = false;

  btnStartScan.addEventListener('click', async () => {
    btnStartScan.disabled = true;
    btnUseSample.disabled = true;
    btnOpenHangar.disabled = true;
    currentImageSrc = null;
    await doScan(videoEl);
  });

  // Sample Gallery Logic
  btnUseSample.addEventListener('click', () => {
    sampleOverlay.classList.remove('hidden');
  });

  btnCloseSample.addEventListener('click', () => {
    sampleOverlay.classList.add('hidden');
  });

  sampleImages.forEach((img) => {
    img.addEventListener('click', async (e) => {
      sampleOverlay.classList.add('hidden');
      btnStartScan.disabled = true;
      btnUseSample.disabled = true;
      btnOpenHangar.disabled = true;

      const targetImg = e.target as HTMLImageElement;
      currentImageSrc = targetImg.dataset.src || targetImg.src;
      
      const simulatedEl = document.createElement('img');
      simulatedEl.src = currentImageSrc;
      simulatedEl.className = 'simulated-target';
      document.getElementById('app')!.appendChild(simulatedEl);

      await new Promise((resolve) => {
        if (simulatedEl.complete) resolve(null);
        else simulatedEl.onload = () => resolve(null);
      });

      await doScan(simulatedEl);

      setTimeout(() => simulatedEl.remove(), 500);
    });
  });

  async function doScan(targetElement: HTMLVideoElement | HTMLImageElement) {
    scannerReticle.classList.remove('hidden');
    pet.speak('scanning');
    await typeText("スキャン開始！対象を分析中... そのまま動かすなよ！");

    await new Promise(r => setTimeout(r, 2000));

    currentResult = await scanner.scan(targetElement);
    
    scannerReticle.classList.add('hidden');

    if (currentResult) {
      pet.speak('found');
      await typeText(`解析完了！クラス【${currentResult.className}】を捕捉。戦闘データを生成したぜ！`);
      showResult(currentResult);
    } else {
      pet.speak('standby');
      await typeText("エラー... 対象物を認識できなかった。もう一度ハッキリと映してくれ。");
      btnStartScan.disabled = false;
      btnUseSample.disabled = false;
      btnOpenHangar.disabled = false;
    }
  }

  // Result & Save
  btnCloseResult.addEventListener('click', async () => {
    resultOverlay.classList.add('hidden');
    resetBars();
    pet.speak('standby');
    await typeText("システムリセット完了。次のターゲットをスキャンするぜ！");
    btnStartScan.disabled = false;
    btnUseSample.disabled = false;
    btnOpenHangar.disabled = false;
  });

  btnSaveResult.addEventListener('click', async () => {
    if (currentResult) {
      const name = prompt("機体に名前を付けてくれ！", "カスタム機体");
      if (name) {
        StorageManager.saveMecha({
          ...currentResult,
          id: Date.now().toString(),
          name,
          imgDataUrl: currentImageSrc || '/samples/sample1.png'
        });
        await typeText(`「${name}」を格納庫に登録したぜ！`);
        btnSaveResult.disabled = true;
      }
    }
  });

  // ========== HANGAR ==========
  btnOpenHangar.addEventListener('click', () => {
    showOverlay(hangarOverlay);
    renderHangar();
  });

  btnCloseHangar.addEventListener('click', () => {
    hideOverlay(hangarOverlay);
  });

  function renderHangar() {
    hangarList.innerHTML = '';
    const mechas = StorageManager.loadMechas();
    
    if (mechas.length === 0) {
      hangarList.innerHTML = '<p style="text-align:center; font-size:1.5rem; margin-top:40px;">格納庫は空っぽだ。まずはスキャンして機体を登録してくれ。</p>';
      return;
    }

    mechas.forEach(mecha => {
      const el = document.createElement('div');
      el.className = 'hangar-item';
      el.innerHTML = `
        <img src="${mecha.imgDataUrl}" />
        <h4>${mecha.name}</h4>
        <div class="power">PWR: ${mecha.stats.hp + mecha.stats.atk + mecha.stats.def + mecha.stats.spd}</div>
      `;
      el.addEventListener('click', () => {
        hideOverlay(hangarOverlay);
        startArenaBattle(mecha);
      });
      hangarList.appendChild(el);
    });
  }

  // ========== BATTLE ARENA ==========
  btnLeaveArena.addEventListener('click', async () => {
    hideOverlay(arenaOverlay);
    battleRenderer.stop();
    pet.speak('standby');
    await typeText("緊急帰還コマンドを受理。アリーナから脱出したぜ！");
  });

  async function startArenaBattle(player: SavedMecha) {
    showOverlay(arenaOverlay);
    battleLogBox.innerHTML = '';

    // Generate random CPU enemy
    const cpuName = `UNKNOWN_${Math.floor(Math.random()*1000)}`;
    const enemy: SavedMecha = {
      id: 'cpu',
      name: cpuName,
      className: 'ENEMY',
      skill: 'DESTRUCTION',
      stats: {
        hp: Math.floor(Math.random() * 80 + 20),
        atk: Math.floor(Math.random() * 80 + 10),
        def: Math.floor(Math.random() * 80 + 10),
        spd: Math.floor(Math.random() * 80 + 10),
      }
    };

    document.getElementById('p1-name')!.innerText = player.name;
    document.getElementById('p2-name')!.innerText = enemy.name;

    const appendLog = (msg: string) => {
      const p = document.createElement('div');
      p.className = 'battle-log-entry';
      p.innerText = msg;
      battleLogBox.appendChild(p);
      battleLogBox.scrollTop = battleLogBox.scrollHeight;
    };

    const updateHp = (p1Hp: number, p1Max: number, p2Hp: number, p2Max: number) => {
      const p1Pct = Math.max(0, (p1Hp / p1Max) * 100);
      const p2Pct = Math.max(0, (p2Hp / p2Max) * 100);
      document.getElementById('p1-hp-fill')!.style.width = `${p1Pct}%`;
      document.getElementById('p2-hp-fill')!.style.width = `${p2Pct}%`;
      document.getElementById('p1-hp-text')!.innerText = `${p1Hp} / ${p1Max}`;
      document.getElementById('p2-hp-text')!.innerText = `${p2Hp} / ${p2Max}`;
    };

    updateHp(player.stats.hp, player.stats.hp, enemy.stats.hp, enemy.stats.hp);
    
    // Copy camera stream to PiP preview
    if (videoEl.srcObject) {
      arenaCameraPreview.srcObject = videoEl.srcObject;
    }

    // Wait for explicit BATTLE START
    btnStartBattle.style.display = 'inline-block';
    appendLog("システム準備完了。ENGAGEを押して戦闘開始しろ！");
    await new Promise<void>(resolve => {
      btnStartBattle.onclick = () => resolve();
    });
    btnStartBattle.style.display = 'none';

    const arena = new BattleArena(pet, battleRenderer, appendLog, updateHp);
    await arena.startBattle(player, enemy, handTracker, videoEl);

    // Auto-return after 3 seconds
    setTimeout(async () => {
      if (arenaOverlay.style.display !== 'none') {
        hideOverlay(arenaOverlay);
        pet.speak('standby');
        await typeText("バトルのデータ収集完了。アリーナから帰還したぜ！");
      }
    }, 3000);
  }

  // Helpers
  function showResult(result: ScanResult) {
    resultOverlay.classList.remove('hidden');
    btnSaveResult.disabled = false;
    document.getElementById('stat-class')!.innerText = result.className;
    document.getElementById('stat-skill')!.innerText = result.skill;
    
    setTimeout(() => {
      document.getElementById('bar-hp')!.style.width = `${result.stats.hp}%`;
      document.getElementById('bar-atk')!.style.width = `${result.stats.atk}%`;
      document.getElementById('bar-def')!.style.width = `${result.stats.def}%`;
      document.getElementById('bar-spd')!.style.width = `${result.stats.spd}%`;
    }, 100);
  }

  function resetBars() {
    document.getElementById('bar-hp')!.style.width = `0%`;
    document.getElementById('bar-atk')!.style.width = `0%`;
    document.getElementById('bar-def')!.style.width = `0%`;
    document.getElementById('bar-spd')!.style.width = `0%`;
  }
}

main();

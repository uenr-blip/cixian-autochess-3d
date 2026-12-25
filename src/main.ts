import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import './style.css';
import { GuofengAudio } from './audio';
import { buildMuseumChessboard, COLS, ROWS, tileToWorld, type BoardResult } from './chessBoard';
import { AUGMENTS, STAGES, SYNERGIES, TACTICAL_SPELLS, UNIT_POOL, UNITS, type SynergyId, type TacticalSpell } from './chessData';

interface RosterUnit {
  uid: number;
  unitId: string;
  star: number; // 1..3
  col: number;
  row: number;
}

interface BattleUnit {
  uid: number;
  unitId: string;
  team: 'player' | 'enemy';
  star: number;
  isBoss: boolean;
  node: THREE.Group;
  hudEl: HTMLDivElement;
  hpEl: HTMLDivElement;
  mpEl: HTMLDivElement;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  atk: number;
  range: number;
  atkSpd: number;
  atkCd: number;
  critChance: number;
  skillMult: number;
  dmgReduce: number;
  regen: number;
  stun: number;
  flash: number;
  lunge: number;
}

interface FxEnt {
  node: THREE.Object3D;
  life: number;
  max: number;
  update: (p: number, dt: number) => void;
}

interface DmgPop {
  el: HTMLDivElement;
  pos: THREE.Vector3;
  life: number;
  max: number;
}

const MODEL_PATHS = [
  'cixian/hero_lanling',
  'cixian/hero_zhaowuling',
  'cixian/hero_linxiangru',
  'cixian/hero_lianpo',
  'cixian/hero_feitian',
  'cixian/hero_cizhou',
  'cixian/mob_chariot',
  'cixian/mob_lion',
  'cixian/mob_qilin',
  'cixian/boss_zhenmushou',
  'cixian/landmark_gulou',
  'cixian/prop_ding',
  'cixian/prop_pillar',
];

class CixianAutoChessGame {
  private canvas = document.getElementById('gl-canvas') as HTMLCanvasElement;
  private fxLayer = document.getElementById('fx-layer')!;
  private audio = new GuofengAudio();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private bgTex: THREE.Texture | null = null;
  private camera!: THREE.PerspectiveCamera;
  private board!: BoardResult;
  private models: Record<string, THREE.Object3D> = {};

  private pieceRoot = new THREE.Group();
  private fxRoot = new THREE.Group();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  // Game State
  private phase: 'prep' | 'battle' | 'augment' | 'end' = 'prep';
  private stageIdx = 0;
  private life = 3;
  private gold = 12;
  private maxPop = 3;
  private winStreak = 0;
  private battleSpeed = 1;
  private cmdEnergy = 4;
  private activeAugments = new Set<string>();
  private rallyTimer = 0;
  private nextUid = 1;

  private roster: RosterUnit[] = [];
  private shop: (string | null)[] = [];
  private selectedUid: number | null = null;
  private prepMeshes = new Map<number, { group: THREE.Group; ring: THREE.Mesh; hudEl: HTMLDivElement }>();
  private enemyPreviewMeshes: { group: THREE.Group; hudEl: HTMLDivElement }[] = [];

  private battleUnits: BattleUnit[] = [];
  private fxList: FxEnt[] = [];
  private dmgPops: DmgPop[] = [];

  private elapsed = 0;
  private lastTs = 0;
  private bannerTimer: number | null = null;

  async init() {
    this.setupThree();
    this.bindUI();
    await this.loadModels();

    this.board = buildMuseumChessboard(this.models, this.renderer.capabilities.getMaxAnisotropy());
    this.scene.add(this.board.group, this.pieceRoot, this.fxRoot);

    this.startNewGame();
    this.lastTs = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  private setupThree() {
    // Opaque single-layer WebGL swapchain (alpha: false) — eliminates macOS/Chrome compositor flicker 100%!
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x09070c);

    // Load Nano Banana Palace Backdrop directly into Three.js scene.background with aspect-cover UV!
    new THREE.TextureLoader().load('./ui/museum_backdrop.jpg', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      this.bgTex = tex;
      this.scene.background = tex;
      this.updateBgCover();
    });

    // Subtle Warm Museum Studio IBL Reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.36;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.5, 110);

    // Dramatic Warm Golden Museum Spotlights with anti-acne shadow bias
    const hemi = new THREE.HemisphereLight(0xffddb0, 0x1a121c, 0.54);
    const spot = new THREE.SpotLight(0xffe4b8, 4.8, 46, Math.PI * 0.36, 0.58, 0.45);
    spot.position.set(4, 20, 9);
    spot.target.position.set(0, 0, -1.5);
    spot.castShadow = true;
    spot.shadow.mapSize.set(2048, 2048);
    spot.shadow.bias = -0.0012;
    spot.shadow.normalBias = 0.035;
    const keyFill = new THREE.DirectionalLight(0xffd296, 1.05);
    keyFill.position.set(-8, 14, 10);
    const rim = new THREE.DirectionalLight(0x52c8ff, 0.65);
    rim.position.set(-12, 10, -12);
    this.scene.add(hemi, spot, spot.target, keyFill, rim);

    const resize = () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.fitCamera();
      this.updateBgCover();
    };
    window.addEventListener('resize', resize);
    resize();
  }

  private updateBgCover() {
    if (!this.bgTex || !this.bgTex.image) return;
    const img = this.bgTex.image as HTMLImageElement;
    const imgAspect = (img.width || 16) / (img.height || 9);
    const viewAspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (viewAspect > imgAspect) {
      const sy = imgAspect / viewAspect;
      this.bgTex.repeat.set(1, sy);
      this.bgTex.offset.set(0, (1 - sy) * 0.5);
    } else {
      const sx = viewAspect / imgAspect;
      this.bgTex.repeat.set(sx, 1);
      this.bgTex.offset.set((1 - sx) * 0.5, 0);
    }
  }

  private fitCamera() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const pull = aspect < 1.25 ? Math.min(2.15, 1.25 / Math.max(0.5, aspect)) : 1.0;
    this.camera.position.set(0, 12.6 * pull, 14.8 * pull);
    this.camera.lookAt(0, 0.2, aspect < 1.0 ? -0.4 : -0.7);
  }

  private async loadModels() {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    await Promise.all(
      MODEL_PATHS.map(async (k) => {
        try {
          const gltf = await loader.loadAsync(`./models/${k}.glb`);
          gltf.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (mesh.isMesh) {
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              mesh.geometry.computeVertexNormals();
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((mt) => {
                if ('flatShading' in mt) {
                  (mt as THREE.MeshStandardMaterial).flatShading = false;
                  mt.needsUpdate = true;
                }
              });
            }
          });
          gltf.scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const s = 1.0 / Math.max(size.y, 0.01);
          gltf.scene.scale.setScalar(s);
          gltf.scene.position.set(-center.x * s, -box.min.y * s, -center.z * s);
          const wrap = new THREE.Group();
          wrap.add(gltf.scene);
          this.models[k] = wrap;
        } catch (err) {
          console.warn('Model fallback:', k, err);
        }
      })
    );
  }

  private bindUI() {
    document.getElementById('btn-reroll')!.onclick = () => this.rerollShop(true);
    document.getElementById('btn-level')!.onclick = () => this.upgradePop();
    document.getElementById('btn-fight')!.onclick = () => this.startBattle();
    document.getElementById('btn-sell')!.onclick = () => this.sellSelected();
    document.getElementById('btn-restart')!.onclick = () => this.startNewGame();
    document.getElementById('btn-codex')!.onclick = () => this.openCodex();
    document.getElementById('btn-codex-close')!.onclick = () => document.getElementById('codex-modal')!.classList.add('hidden');
    document.getElementById('btn-speed')!.onclick = () => {
      this.battleSpeed = this.battleSpeed === 1 ? 2 : 1;
      document.getElementById('btn-speed')!.textContent = `${this.battleSpeed}×`;
    };
    document.getElementById('btn-sound')!.onclick = () => {
      const on = this.audio.toggle();
      document.getElementById('btn-sound')!.textContent = on ? '律' : '静';
    };

    // Click 3D Chessboard Tiles / Pieces to Select & Reposition
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.phase !== 'prep') return;
      this.audio.setMode('battle');
    this.audio.startBgm();
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.board.tileMeshes, false);
      if (hits.length === 0) {
        this.selectUnit(null);
        return;
      }
      const { col, row } = hits[0].object.userData as { col: number; row: number };
      if (row < 2) {
        this.selectUnit(null);
        return;
      }
      const occupant = this.roster.find((u) => u.col === col && u.row === row);
      if (this.selectedUid === null) {
        if (occupant) this.selectUnit(occupant.uid);
      } else {
        const sel = this.roster.find((u) => u.uid === this.selectedUid);
        if (!sel) { this.selectUnit(null); return; }
        if (occupant && occupant.uid === sel.uid) {
          this.selectUnit(null);
          return;
        }
        if (occupant) {
          // Swap positions!
          const oc = occupant.col, or = occupant.row;
          occupant.col = sel.col; occupant.row = sel.row;
          sel.col = oc; sel.row = or;
        } else {
          sel.col = col; sel.row = row;
        }
        this.audio.playGem();
        this.selectUnit(null);
        this.rebuildPrepBoard();
      }
    });
  }

  private startNewGame() {
    document.getElementById('end-modal')!.classList.add('hidden');
    document.getElementById('aug-modal')!.classList.add('hidden');
    this.stageIdx = 0;
    this.life = 3;
    this.gold = 12;
    this.maxPop = 3;
    this.winStreak = 0;
    this.activeAugments.clear();
    this.roster = [
      { uid: this.nextUid++, unitId: 'lanling', star: 1, col: 2, row: 2 },
      { uid: this.nextUid++, unitId: 'lion', star: 1, col: 3, row: 2 },
    ];
    this.selectedUid = null;
    this.enterPrepPhase();
  }

  private enterPrepPhase() {
    this.phase = 'prep';
    this.audio.setMode('prep');
    document.getElementById('bottom-dock')!.classList.remove('hidden');
    document.getElementById('battle-dock')!.classList.add('hidden');
    this.clearBattleEntities();
    this.rerollShop(false);
    this.rebuildPrepBoard();
    this.updateUI();
  }

  private clearBattleEntities() {
    this.battleUnits.forEach((u) => { this.pieceRoot.remove(u.node); u.hudEl.remove(); });
    this.battleUnits = [];
    this.fxList.forEach((f) => this.fxRoot.remove(f.node));
    this.fxList = [];
    this.dmgPops.forEach((d) => d.el.remove());
    this.dmgPops = [];
  }

  private clearPrepVisuals() {
    this.prepMeshes.forEach((v) => { this.pieceRoot.remove(v.group); v.hudEl.remove(); });
    this.prepMeshes.clear();
    this.enemyPreviewMeshes.forEach((v) => { this.pieceRoot.remove(v.group); v.hudEl.remove(); });
    this.enemyPreviewMeshes = [];
  }

  private makeUnitNode(unitId: string, star: number, team: 'player' | 'enemy', isBoss = false): THREE.Group {
    const g = new THREE.Group();
    const modelKey = isBoss ? 'cixian/boss_zhenmushou' : UNITS[unitId].model;
    const src = this.models[modelKey];
    const scale = isBoss ? 3.1 : (1.75 + (star - 1) * 0.42);
    if (src) {
      const m = SkeletonUtils.clone(src);
      m.scale.setScalar(scale);
      g.add(m);
    } else {
      const fallback = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, scale, 16),
        new THREE.MeshStandardMaterial({ color: team === 'player' ? 0x38d8ff : 0xff4c5b })
      );
      fallback.position.y = scale * 0.5;
      g.add(fallback);
    }

    // Collector's Star Halo Ring cleanly elevated above tile overlays (zero Z-fighting!)
    const ringCol = isBoss ? 0xff2e58 : star >= 3 ? 0xffd233 : star === 2 ? 0x4ce8ff : (team === 'player' ? 0x38d8a8 : 0xff5a52);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(isBoss ? 1.2 : 0.78 + (star - 1) * 0.14, 0.055, 8, 32),
      new THREE.MeshBasicMaterial({ color: ringCol, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.06;
    g.add(ring);

    // Face opponent!
    g.rotation.y = team === 'player' ? Math.PI : 0;
    return g;
  }

  private makeUnitHud(star: number, team: 'player' | 'enemy', label?: string): { hudEl: HTMLDivElement; hpEl: HTMLDivElement; mpEl: HTMLDivElement } {
    const hudEl = document.createElement('div');
    hudEl.className = 'unit-hud';
    const stars = label || '★'.repeat(star);
    hudEl.innerHTML = `
      <div class="uh-star">${stars}</div>
      <div class="uh-bar"><div class="uh-hp${team === 'enemy' ? ' enemy' : ''}" style="width:100%"></div></div>
      <div class="uh-mp-wrap"><div class="uh-mp" style="width:0%"></div></div>
    `;
    this.fxLayer.appendChild(hudEl);
    return {
      hudEl,
      hpEl: hudEl.querySelector('.uh-hp') as HTMLDivElement,
      mpEl: hudEl.querySelector('.uh-mp') as HTMLDivElement,
    };
  }

  private rebuildPrepBoard() {
    this.clearPrepVisuals();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.board.highlightTile(c, r, 'none');

    // Player Roster Units
    for (const u of this.roster) {
      const group = this.makeUnitNode(u.unitId, u.star, 'player');
      const pos = tileToWorld(u.col, u.row);
      group.position.copy(pos);
      this.pieceRoot.add(group);
      const { hudEl } = this.makeUnitHud(u.star, 'player', `${UNITS[u.unitId].name} ${'★'.repeat(u.star)}`);
      const ring = group.children[group.children.length - 1] as THREE.Mesh;
      this.prepMeshes.set(u.uid, { group, ring, hudEl });
      if (u.uid === this.selectedUid) this.board.highlightTile(u.col, u.row, 'selected');
    }

    // Enemy Stage Preview Units
    const wave = STAGES[Math.min(this.stageIdx, STAGES.length - 1)];
    for (const e of wave.enemies) {
      const group = this.makeUnitNode(e.unitId, e.star, 'enemy', e.isBoss);
      const pos = tileToWorld(e.col, e.row);
      group.position.copy(pos);
      this.pieceRoot.add(group);
      const lbl = e.isBoss ? '♛ 北齐镇墓兽' : `${UNITS[e.unitId].name} ${'★'.repeat(e.star)}`;
      const { hudEl } = this.makeUnitHud(e.star, 'enemy', lbl);
      this.enemyPreviewMeshes.push({ group, hudEl });
    }

    this.updateSynergiesUI();
  }

  private selectUnit(uid: number | null) {
    this.selectedUid = uid;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) this.board.highlightTile(c, r, 'none');
    const ins = document.getElementById('inspector')!;
    if (uid === null) {
      ins.classList.add('hidden');
      return;
    }
    const ru = this.roster.find((u) => u.uid === uid);
    if (!ru) { ins.classList.add('hidden'); return; }
    this.board.highlightTile(ru.col, ru.row, 'selected');
    const def = UNITS[ru.unitId];
    const mult = ru.star === 3 ? 3.2 : ru.star === 2 ? 1.8 : 1;
    (document.getElementById('ins-img') as HTMLImageElement).src = `./portraits/${ru.unitId}.png`;
    document.getElementById('ins-name')!.textContent = `${def.name} ${'★'.repeat(ru.star)}`;
    document.getElementById('btn-sell')!.textContent = `出售 +${def.cost * ru.star}✦`;
    document.getElementById('ins-stats')!.textContent = `气血 ${Math.round(def.hp * mult)} · 攻击 ${Math.round(def.atk * mult)}`;
    document.getElementById('ins-skill')!.textContent = `大招【${def.skillName}】：${def.skillDesc}`;
    document.getElementById('ins-story')!.textContent = def.idiomStory;
    ins.classList.remove('hidden');
  }

  private sellSelected() {
    if (this.phase !== 'prep' || this.selectedUid === null) return;
    const idx = this.roster.findIndex((u) => u.uid === this.selectedUid);
    if (idx === -1) return;
    const ru = this.roster[idx];
    this.gold += UNITS[ru.unitId].cost * ru.star;
    this.roster.splice(idx, 1);
    this.selectUnit(null);
    this.audio.playGem();
    this.rebuildPrepBoard();
    this.updateUI();
  }

  private rerollShop(charge: boolean) {
    if (this.phase !== 'prep') return;
    if (charge) {
      if (this.gold < 2) return;
      this.gold -= 2;
      this.audio.playGem();
    }
    this.shop = Array.from({ length: 5 }, () => UNIT_POOL[Math.floor(Math.random() * UNIT_POOL.length)].id);
    this.updateUI();
  }

  private upgradePop() {
    if (this.phase !== 'prep' || this.maxPop >= 6 || this.gold < 4) return;
    this.gold -= 4;
    this.maxPop++;
    this.audio.playLevelUp(false);
    this.showBanner(`人口上限提升至 ${this.maxPop} 人！`, 1200);
    this.updateUI();
  }

  private buyFromShop(slotIdx: number) {
    if (this.phase !== 'prep') return;
    const id = this.shop[slotIdx];
    if (!id) return;
    const def = UNITS[id];
    if (this.gold < def.cost) {
      this.showBanner('磁币不足！先开战赢取赏金吧', 1000);
      return;
    }

    // Check if buying completes a 3-of-a-kind merge even if board is full!
    const sameStar1 = this.roster.filter((u) => u.unitId === id && u.star === 1);
    const canMerge = sameStar1.length >= 2;
    if (!canMerge && this.roster.length >= this.maxPop) {
      this.showBanner(`上阵人数已满 (${this.maxPop}/${this.maxPop})！请先【升人口】或卖出棋子`, 1300);
      return;
    }

    this.gold -= def.cost;
    this.shop[slotIdx] = null;

    // Find open player tile
    const spot = this.findFreePlayerTile();
    this.roster.push({ uid: this.nextUid++, unitId: id, star: 1, col: spot.col, row: spot.row });
    this.audio.playGem();
    this.checkAutoMerge(id);
    this.rebuildPrepBoard();
    this.updateUI();
  }

  private findFreePlayerTile(): { col: number; row: number } {
    for (let r = 2; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!this.roster.some((u) => u.col === c && u.row === r)) return { col: c, row: r };
      }
    }
    return { col: 0, row: 2 };
  }

  private checkAutoMerge(unitId: string) {
    for (let star = 1; star <= 2; star++) {
      const matches = this.roster.filter((u) => u.unitId === unitId && u.star === star);
      if (matches.length >= 3) {
        const keep = matches[0];
        const removeIds = new Set([matches[1].uid, matches[2].uid]);
        this.roster = this.roster.filter((u) => !removeIds.has(u.uid));
        keep.star = star + 1;
        this.audio.playLevelUp(true);
        const pos = tileToWorld(keep.col, keep.row);
        this.spawnRing(pos, 0xffd233, 2.8, 0.55);
        this.showBanner(`★ 三合一升星！【${UNITS[unitId].name}】晋升 ${keep.star}★ 典藏手办！`, 1800);
      }
    }
  }

  private getActiveSynergies(): Record<SynergyId, number> {
    const counts: Record<SynergyId, number> = { jiangxiang: 0, beichao: 0, zhanguo: 0, ruishou: 0 };
    const seen = new Set<string>();
    for (const u of this.roster) {
      if (seen.has(u.unitId)) continue;
      seen.add(u.unitId);
      for (const s of UNITS[u.unitId].synergies) counts[s]++;
    }
    return counts;
  }

  private updateSynergiesUI() {
    const counts = this.getActiveSynergies();
    const panel = document.getElementById('synergy-panel')!;
    panel.innerHTML = '';
    for (const s of Object.values(SYNERGIES)) {
      const cnt = counts[s.id];
      const active = cnt >= s.need;
      const div = document.createElement('div');
      div.className = `syn-card${active ? ' active' : ''}`;
      div.innerHTML = `
        <div class="syn-top">
          <span style="color:${s.color}">◈ ${s.name}</span>
          <span class="syn-badge">${cnt}/${s.need}</span>
        </div>
        <div class="syn-desc">${s.desc}</div>
      `;
      panel.appendChild(div);
    }
  }

  private updateUI() {
    const wave = STAGES[Math.min(this.stageIdx, STAGES.length - 1)];
    document.getElementById('lbl-stage')!.textContent = wave.title;
    document.getElementById('lbl-hint')!.textContent = wave.idiomHint;
    document.getElementById('lbl-life')!.textContent = String(this.life);
    document.getElementById('lbl-gold')!.textContent = String(this.gold);
    document.getElementById('lbl-pop')!.textContent = `${this.roster.length}/${this.maxPop}`;

    // Render 6-stage progress pips
    const pipsEl = document.getElementById('stage-pips')!;
    pipsEl.innerHTML = '';
    STAGES.forEach((st, i) => {
      const sp = document.createElement('span');
      sp.className = `pip${i < this.stageIdx ? ' done' : i === this.stageIdx ? ' now' : ''}`;
      sp.textContent = i === STAGES.length - 1 ? '♛' : String(st.stage);
      pipsEl.appendChild(sp);
    });

    const isPrep = this.phase === 'prep';
    (document.getElementById('btn-reroll') as HTMLButtonElement).disabled = !isPrep || this.gold < 2;
    (document.getElementById('btn-level') as HTMLButtonElement).disabled = !isPrep || this.maxPop >= 6 || this.gold < 4;
    (document.getElementById('btn-fight') as HTMLButtonElement).disabled = !isPrep || this.roster.length === 0;

    const shopEl = document.getElementById('shop-cards')!;
    shopEl.innerHTML = '';
    this.shop.forEach((id, idx) => {
      const btn = document.createElement('button');
      if (!id) {
        btn.className = 'shop-card sold';
        btn.innerHTML = `<div class="sc-info"><div class="sc-name">已招募</div></div>`;
      } else {
        const def = UNITS[id];
        const owned = this.roster.filter((u) => u.unitId === id && u.star === 1).length;
        btn.className = `shop-card cost-${def.cost}${owned >= 2 ? ' upgrade-hint' : ''}`;
        const synNames = def.synergies.map((s) => SYNERGIES[s].name).join(' · ');
        btn.innerHTML = `
          <img class="sc-img" src="./portraits/${def.id}.png" alt="${def.name}" />
          <div class="sc-overlay"></div>
          ${owned >= 2 ? '<span class="sc-up-pill">★ 升2星!</span>' : ''}
          <span class="sc-cost-pill">✦ ${def.cost}</span>
          <div class="sc-info">
            <div class="sc-name">${def.name}</div>
            <div class="sc-syn">${synNames} · ${def.skillName}</div>
          </div>
        `;
        btn.onclick = () => this.buyFromShop(idx);
      }
      shopEl.appendChild(btn);
    });
  }

  private openCodex() {
    const body = document.getElementById('codex-body')!;
    body.innerHTML = '';
    for (const s of Object.values(SYNERGIES)) {
      const d = document.createElement('div');
      d.className = 'cx-item';
      d.innerHTML = `<div class="cx-head">【成语羁绊 · ${s.name}】</div><div class="cx-text">${s.desc}<br/>${s.story}</div>`;
      body.appendChild(d);
    }
    for (const u of UNIT_POOL) {
      const d = document.createElement('div');
      d.className = 'cx-item';
      d.innerHTML = `
        <img class="cx-thumb" src="./portraits/${u.id}.png" alt="${u.name}" />
        <div>
          <div class="cx-head">${u.name} · ${u.title}（大招：${u.skillName}）</div>
          <div class="cx-text">${u.idiomStory}</div>
        </div>
      `;
      body.appendChild(d);
    }
    document.getElementById('codex-modal')!.classList.remove('hidden');
  }

  private showBanner(txt: string, ms = 1400) {
    const el = document.getElementById('banner')!;
    el.textContent = txt;
    el.classList.remove('hidden');
    if (this.bannerTimer !== null) window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => el.classList.add('hidden'), ms);
  }

  // ==================== Auto-Battle Phase ====================
  private startBattle() {
    if (this.phase !== 'prep' || this.roster.length === 0) return;
    this.audio.setMode('battle');
    this.audio.startBgm();
    this.selectUnit(null);
    this.clearPrepVisuals();
    this.phase = 'battle';
    this.cmdEnergy = this.activeAugments.has('binggui') ? 5.5 : 4.0;
    this.rallyTimer = 0;
    document.getElementById('bottom-dock')!.classList.add('hidden');
    document.getElementById('battle-dock')!.classList.remove('hidden');
    this.renderSpellDock();

    const syns = this.getActiveSynergies();
    const hasJX = syns.jiangxiang >= 2;
    const hasBC = syns.beichao >= 2;
    const hasZG = syns.zhanguo >= 2;
    const hasRS = syns.ruishou >= 2;
    const hasPofu = this.activeAugments.has('pofu');
    const hasCao = this.activeAugments.has('caochuan');
    const hasTiebi = this.activeAugments.has('tiebi');

    // Spawn Player Battle Units
    for (const ru of this.roster) {
      const def = UNITS[ru.unitId];
      const mult = ru.star === 3 ? 3.2 : ru.star === 2 ? 1.85 : 1;
      const pos = tileToWorld(ru.col, ru.row);
      const node = this.makeUnitNode(ru.unitId, ru.star, 'player');
      node.position.copy(pos);
      this.pieceRoot.add(node);
      const { hudEl, hpEl, mpEl } = this.makeUnitHud(ru.star, 'player');
      const maxHp = Math.round(def.hp * mult * (hasTiebi ? 1.45 : 1));
      this.battleUnits.push({
        uid: ru.uid, unitId: ru.unitId, team: 'player', star: ru.star, isBoss: false,
        node, hudEl, hpEl, mpEl, x: pos.x, z: pos.z,
        hp: maxHp, maxHp, shield: (hasJX ? 200 : 0) + (hasTiebi ? 300 : 0),
        mana: (hasBC ? 30 : 0) + (hasCao ? 60 : 0),
        atk: Math.round(def.atk * mult * (hasPofu ? 1.55 : 1)), range: def.range * 1.45,
        atkSpd: def.atkSpd * (hasJX ? 1.25 : 1), atkCd: 0.3,
        critChance: hasZG ? 0.45 : 0.14, skillMult: hasBC ? 1.35 : 1.0,
        dmgReduce: hasRS ? 0.25 : 0, regen: hasRS ? 18 : 0, stun: 0, flash: 0, lunge: 0,
      });
    }

    // Spawn Enemy Stage Wave
    const wave = STAGES[Math.min(this.stageIdx, STAGES.length - 1)];
    for (const e of wave.enemies) {
      const pos = tileToWorld(e.col, e.row);
      const node = this.makeUnitNode(e.unitId, e.star, 'enemy', e.isBoss);
      node.position.copy(pos);
      this.pieceRoot.add(node);
      const { hudEl, hpEl, mpEl } = this.makeUnitHud(e.star, 'enemy', e.isBoss ? '♛ 北齐镇墓兽' : undefined);
      const def = e.isBoss ? UNITS.lianpo : UNITS[e.unitId];
      const mult = e.isBoss ? 3.4 : (e.star === 3 ? 2.6 : e.star === 2 ? 1.6 : 1);
      const maxHp = Math.round(def.hp * mult * (0.85 + this.stageIdx * 0.08));
      this.battleUnits.push({
        uid: this.nextUid++, unitId: e.isBoss ? 'lianpo' : e.unitId, team: 'enemy', star: e.star, isBoss: !!e.isBoss,
        node, hudEl, hpEl, mpEl, x: pos.x, z: pos.z,
        hp: maxHp, maxHp, shield: 0, mana: 0,
        atk: Math.round(def.atk * mult * 0.85), range: def.range * 1.45,
        atkSpd: def.atkSpd * 0.92, atkCd: 0.4,
        critChance: 0.1, skillMult: 1.0, dmgReduce: 0, regen: 0, stun: 0, flash: 0, lunge: 0,
      });
    }

    this.updateUI();
    this.showBanner(`⚔ ${wave.title} · 开战！`, 1400);
  }

  private renderSpellDock() {
    const box = document.getElementById('spell-cards')!;
    box.innerHTML = '';
    for (const sp of TACTICAL_SPELLS) {
      const btn = document.createElement('button');
      btn.className = 'spell-btn';
      btn.dataset.spellId = sp.id;
      btn.innerHTML = `
        <div class="sp-ic" style="background:${sp.color}">${sp.icon}</div>
        <div class="sp-meta">
          <div class="sp-name">${sp.name} <span class="sp-cost">${sp.cost}令</span></div>
          <div class="sp-desc">${sp.desc}</div>
        </div>
      `;
      btn.onclick = () => this.castTacticalSpell(sp);
      box.appendChild(btn);
    }
    this.syncSpellButtons();
  }

  private syncSpellButtons() {
    document.getElementById('lbl-cmd')!.textContent = `${this.cmdEnergy.toFixed(1)} / 10`;
    document.getElementById('cmd-bar-fill')!.style.width = `${Math.min(100, this.cmdEnergy * 10)}%`;
    document.querySelectorAll<HTMLButtonElement>('#spell-cards .spell-btn').forEach((btn) => {
      const sp = TACTICAL_SPELLS.find((s) => s.id === btn.dataset.spellId);
      if (sp) btn.disabled = this.phase !== 'battle' || this.cmdEnergy < sp.cost;
    });
  }

  private castTacticalSpell(sp: TacticalSpell) {
    if (this.phase !== 'battle' || this.cmdEnergy < sp.cost) return;
    const aliveP = this.battleUnits.filter((u) => u.team === 'player' && u.hp > 0);
    const aliveE = this.battleUnits.filter((u) => u.team === 'enemy' && u.hp > 0);
    if (aliveE.length === 0 || aliveP.length === 0) return;

    this.cmdEnergy -= sp.cost;
    this.syncSpellButtons();
    this.audio.playThunder();
    this.showBanner(`★ 主公锦囊 · 【${sp.name}】！`, 1200);

    if (sp.id === 'ding') {
      // Drop giant 3D Bronze Ding on strongest enemy!
      const target = aliveE.reduce((a, b) => (b.hp > a.hp ? b : a), aliveE[0]);
      this.spawnDingDrop(target.x, target.z);
      for (const e of aliveE) {
        if (Math.hypot(e.x - target.x, e.z - target.z) < 4.5) {
          this.applyDamage(e, 260 + this.stageIdx * 55, true);
          e.stun = 1.8;
        }
      }
    } else if (sp.id === 'rally') {
      this.rallyTimer = 4.0;
      for (const a of aliveP) {
        const heal = Math.round(a.maxHp * 0.3);
        a.hp = Math.min(a.maxHp, a.hp + heal);
        this.spawnRing(new THREE.Vector3(a.x, 0.35, a.z), 0xff6b4a, 2.2, 0.45);
        this.spawnDmgPop(new THREE.Vector3(a.x, 2.4, a.z), `+${heal}`, false);
      }
    } else if (sp.id === 'shield') {
      for (const a of aliveP) {
        a.shield += 280;
        this.spawnShieldDome(new THREE.Vector3(a.x, 1.0, a.z), 0x28d8a8);
      }
    } else if (sp.id === 'summon') {
      // Air-drop 2 Gilded Lion Reinforcements into the fray!
      const target = aliveE[0];
      [-1.6, 1.6].forEach((ox) => {
        const sx = Math.max(-6, Math.min(6, target.x + ox));
        const sz = Math.max(-3, Math.min(3, target.z + 1.4));
        const node = this.makeUnitNode('lion', 1, 'player');
        node.position.set(sx, 0.28, sz);
        this.pieceRoot.add(node);
        const { hudEl, hpEl, mpEl } = this.makeUnitHud(1, 'player', '奇兵石狮');
        this.spawnRing(new THREE.Vector3(sx, 0.35, sz), 0x4cd8ff, 2.4, 0.45);
        this.battleUnits.push({
          uid: this.nextUid++, unitId: 'lion', team: 'player', star: 1, isBoss: false,
          node, hudEl, hpEl, mpEl, x: sx, z: sz,
          hp: 520, maxHp: 520, shield: 100, mana: 40,
          atk: 54, range: 1.9, atkSpd: 1.1, atkCd: 0.2,
          critChance: 0.2, skillMult: 1.0, dmgReduce: 0.15, regen: 0, stun: 0, flash: 0, lunge: 0,
        });
      });
    }
  }

  private openAugmentModal() {
    this.phase = 'augment';
    const pool = AUGMENTS.filter((a) => !this.activeAugments.has(a.id));
    if (pool.length === 0) { this.enterPrepPhase(); return; }
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const choices = pool.slice(0, 3);
    const box = document.getElementById('aug-cards')!;
    box.innerHTML = '';
    for (const aug of choices) {
      const btn = document.createElement('button');
      btn.className = 'aug-card';
      btn.innerHTML = `
        <span class="aug-tag">${aug.tag}</span>
        <div class="aug-name">${aug.name}</div>
        <div class="aug-desc">${aug.desc}</div>
        <div class="aug-story">${aug.story}</div>
      `;
      btn.onclick = () => {
        this.activeAugments.add(aug.id);
        this.audio.playLevelUp(true);
        if (aug.id === 'dianshi') this.gold += 8;
        if (aug.id === 'shenbing') {
          this.maxPop = Math.min(7, this.maxPop + 1);
          const pick = UNIT_POOL[Math.floor(Math.random() * UNIT_POOL.length)];
          const spot = this.findFreePlayerTile();
          this.roster.push({ uid: this.nextUid++, unitId: pick.id, star: 2, col: spot.col, row: spot.row });
          this.showBanner(`★ 神兵天降！获得 2★【${pick.name}】！`, 1800);
        } else {
          this.showBanner(`★ 已领悟成语奇谋：【${aug.name}】！`, 1600);
        }
        document.getElementById('aug-modal')!.classList.add('hidden');
        this.enterPrepPhase();
      };
      box.appendChild(btn);
    }
    document.getElementById('aug-modal')!.classList.remove('hidden');
  }

  private stepBattle(dt: number) {
    const simDt = dt * this.battleSpeed;
    const cmdRate = this.activeAugments.has('binggui') ? 3.0 : 1.65;
    this.cmdEnergy = Math.min(10, this.cmdEnergy + cmdRate * simDt);
    if (this.rallyTimer > 0) this.rallyTimer = Math.max(0, this.rallyTimer - simDt);
    this.syncSpellButtons();

    const aliveP = this.battleUnits.filter((u) => u.team === 'player' && u.hp > 0);
    const aliveE = this.battleUnits.filter((u) => u.team === 'enemy' && u.hp > 0);

    if (aliveP.length === 0 || aliveE.length === 0) {
      this.resolveBattle(aliveP.length > 0);
      return;
    }

    for (const u of this.battleUnits) {
      if (u.hp <= 0) continue;
      if (u.regen > 0 && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.regen * simDt);
      if (u.flash > 0) u.flash = Math.max(0, u.flash - simDt);
      if (u.lunge > 0) u.lunge = Math.max(0, u.lunge - simDt);
      if (u.stun > 0) { u.stun = Math.max(0, u.stun - simDt); continue; }

      const foes = u.team === 'player' ? aliveE : aliveP;
      let target: BattleUnit | null = null;
      let bestD = Infinity;
      for (const f of foes) {
        const d = Math.hypot(f.x - u.x, f.z - u.z);
        if (d < bestD) { bestD = d; target = f; }
      }
      if (!target) continue;

      const dx = target.x - u.x;
      const dz = target.z - u.z;
      const ang = Math.atan2(dx, dz);
      u.node.rotation.y = ang;

      if (bestD > u.range) {
        const spd = 3.6;
        u.x += (dx / bestD) * spd * simDt;
        u.z += (dz / bestD) * spd * simDt;
        const hop = Math.abs(Math.sin(this.elapsed * 12 + u.uid));
        u.node.position.set(u.x, 0.28 + hop * 0.35, u.z);
      } else {
        u.node.position.set(u.x, 0.28 + (u.lunge > 0 ? 0.25 : 0), u.z);
        const rallyMult = u.team === 'player' && this.rallyTimer > 0 ? 1.9 : 1.0;
        u.atkCd -= simDt * u.atkSpd * rallyMult;
        if (u.atkCd <= 0) {
          u.atkCd = 1.0;
          u.lunge = 0.16;
          if (u.mana >= 100) {
            u.mana = 0;
            this.castUltimate(u, target, foes);
          } else {
            const manaGain = u.team === 'player' && this.activeAugments.has('caochuan') ? 48 : 28;
            u.mana = Math.min(100, u.mana + manaGain);
            this.doBasicAttack(u, target);
          }
        }
      }

      const bump = u.flash > 0 ? 1.12 : 1.0;
      u.node.scale.setScalar(bump);
    }
  }

  private doBasicAttack(attacker: BattleUnit, target: BattleUnit) {
    const crit = Math.random() < attacker.critChance;
    const dmg = Math.round(attacker.atk * (crit ? 2 : 1));
    if (attacker.range > 2.2) {
      this.spawnBolt(new THREE.Vector3(attacker.x, 1.1, attacker.z), new THREE.Vector3(target.x, 1.1, target.z), UNITS[attacker.unitId].color);
    }
    this.applyDamage(target, dmg, crit);
    if (attacker.team === 'player' && this.activeAugments.has('pofu')) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(dmg * 0.25));
    }
  }

  private castUltimate(caster: BattleUnit, target: BattleUnit, foes: BattleUnit[]) {
    const def = UNITS[caster.unitId];
    this.audio.playThunder();
    this.spawnRing(new THREE.Vector3(caster.x, 0.35, caster.z), def.color, 2.5, 0.4);
    this.spawnDmgPop(new THREE.Vector3(caster.x, 2.6, caster.z), def.skillName, true);

    if (caster.unitId === 'lianpo') {
      // Real 3D Nine-Dragon Bronze Ding dropping from the sky!
      this.spawnDingDrop(target.x, target.z);
      for (const f of foes) {
        if (Math.hypot(f.x - target.x, f.z - target.z) < 3.4) {
          this.applyDamage(f, Math.round(caster.atk * 2.5 * caster.skillMult), true);
          f.stun = 1.2;
        }
      }
    } else if (caster.unitId === 'linxiangru') {
      // Team Translucent Glowing Jade Dome Shields + Knockback
      const allies = this.battleUnits.filter((u) => u.team === caster.team && u.hp > 0);
      for (const a of allies) {
        a.shield += 220;
        this.spawnShieldDome(new THREE.Vector3(a.x, 1.0, a.z), 0x28d8a8);
      }
      this.applyDamage(target, Math.round(caster.atk * 1.8 * caster.skillMult), false);
    } else if (caster.unitId === 'feitian') {
      // Full-board Frost Wave
      this.spawnRing(new THREE.Vector3(caster.x, 0.35, caster.z), 0x4cd8ff, 8.5, 0.55);
      for (const f of foes) {
        this.applyDamage(f, Math.round(caster.atk * 1.45 * caster.skillMult), false);
        f.stun = 1.4;
      }
    } else if (caster.unitId === 'zhaowuling') {
      // 3 Penetrating Golden Arrows
      for (let i = 0; i < Math.min(3, foes.length); i++) {
        const f = foes[i];
        this.spawnBolt(new THREE.Vector3(caster.x, 1.2, caster.z), new THREE.Vector3(f.x, 1.2, f.z), 0xffd233);
        this.applyDamage(f, Math.round(caster.atk * 1.75 * caster.skillMult), true);
      }
    } else {
      // AoE Slash / Fire Blast / Qilin Thunder
      if (caster.unitId === 'lanling') {
        this.spawnCrescentArc(new THREE.Vector3(caster.x, 1.1, caster.z), Math.atan2(target.x - caster.x, target.z - caster.z));
      }
      this.spawnRing(new THREE.Vector3(target.x, 0.35, target.z), def.color, 3.2, 0.45);
      for (const f of foes) {
        if (Math.hypot(f.x - target.x, f.z - target.z) < 3.1) {
          this.applyDamage(f, Math.round(caster.atk * 2.2 * caster.skillMult), true);
        }
      }
      if (caster.unitId === 'lanling' || caster.unitId === 'lion') {
        caster.hp = Math.min(caster.maxHp, caster.hp + Math.round(caster.maxHp * 0.22));
      }
    }
  }

  private applyDamage(target: BattleUnit, raw: number, crit: boolean) {
    if (target.hp <= 0) return;
    let dmg = Math.max(1, Math.round(raw * (1 - target.dmgReduce)));
    if (target.shield > 0) {
      const abs = Math.min(target.shield, dmg);
      target.shield -= abs;
      dmg -= abs;
    }
    target.hp -= dmg;
    target.flash = 0.14;
    target.mana = Math.min(100, target.mana + 12);
    this.audio.playHit(crit);
    this.spawnDmgPop(new THREE.Vector3(target.x, target.isBoss ? 3.2 : 2.1, target.z), crit ? `${dmg}!` : String(dmg), crit);

    if (target.hp <= 0) {
      target.hp = 0;
      target.node.visible = false;
      target.hudEl.style.display = 'none';
      this.spawnRing(new THREE.Vector3(target.x, 0.35, target.z), 0xffd233, 2.2, 0.35);
      if (target.team === 'enemy' && this.activeAugments.has('dianshi')) {
        this.gold += 2;
        document.getElementById('lbl-gold')!.textContent = String(this.gold);
        this.spawnDmgPop(new THREE.Vector3(target.x, 2.5, target.z), '+2✦', true);
      }
    }
  }

  private resolveBattle(won: boolean) {
    document.getElementById('battle-dock')!.classList.add('hidden');
    if (won) {
      this.audio.playLevelUp(true);
      this.winStreak++;
      if (this.stageIdx >= STAGES.length - 1) {
        this.phase = 'end';
        document.getElementById('end-title')!.textContent = '♛ 问鼎磁州 · 完美通关！';
        document.getElementById('end-sub')!.textContent = '你已率领磁县历史天团镇服湾漳大墓·北齐镇墓兽！';
        document.getElementById('end-modal')!.classList.remove('hidden');
        return;
      }
      this.stageIdx++;
      const streakBonus = this.winStreak >= 2 ? this.winStreak : 0;
      const reward = 7 + this.stageIdx * 2 + streakBonus;
      this.gold += reward;
      this.showBanner(`★ 胜 利 ！赏金 +${reward}✦${streakBonus ? ` (🔥${this.winStreak}连胜!)` : ''}`, 1800);
      this.openAugmentModal();
      return;
    } else {
      this.winStreak = 0;
      this.life--;
      this.gold += 6;
      if (this.life <= 0) {
        this.phase = 'end';
        document.getElementById('end-title')!.textContent = '胜败乃兵家常事';
        document.getElementById('end-sub')!.textContent = `止步于第 ${this.stageIdx + 1} 回，调整站位与成语羁绊再战！`;
        document.getElementById('end-modal')!.classList.remove('hidden');
        return;
      }
      this.showBanner(`惜败！生命 -1，补偿 +6✦ 调整阵容再战！`, 1800);
      this.enterPrepPhase();
    }
  }

  // ==================== VFX ====================
  private spawnRing(pos: THREE.Vector3, colorHex: number, maxR = 2.5, life = 0.4) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 32), mat);
    mesh.rotation.x = Math.PI * 0.5;
    mesh.position.copy(pos);
    mesh.scale.setScalar(0.2);
    this.fxRoot.add(mesh);
    this.fxList.push({
      node: mesh, life, max: life,
      update: (p) => {
        const r = 0.2 + (maxR - 0.2) * (1 - Math.pow(1 - p, 2));
        mesh.scale.set(r, r, 1);
        mat.opacity = 1 - p;
      },
    });
  }

  private spawnBolt(from: THREE.Vector3, to: THREE.Vector3, colorHex: number) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 10),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    mesh.position.copy(from);
    this.fxRoot.add(mesh);
    this.fxList.push({
      node: mesh, life: 0.22, max: 0.22,
      update: (p) => { mesh.position.lerpVectors(from, to, p); },
    });
  }

  private spawnShieldDome(pos: THREE.Vector3, colorHex: number) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.36, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.15, 18, 14), mat);
    mesh.position.copy(pos);
    this.fxRoot.add(mesh);
    this.fxList.push({
      node: mesh, life: 0.75, max: 0.75,
      update: (p) => {
        mesh.scale.setScalar(0.85 + p * 0.35);
        mat.opacity = 0.38 * (1 - p);
      },
    });
  }

  private spawnCrescentArc(pos: THREE.Vector3, yaw: number) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.95, depthWrite: false });
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.16, 8, 24, Math.PI * 0.88), mat);
    arc.rotation.x = Math.PI * 0.5;
    const grp = new THREE.Group();
    grp.position.copy(pos);
    grp.rotation.y = yaw - Math.PI * 0.44;
    grp.add(arc);
    this.fxRoot.add(grp);
    this.fxList.push({
      node: grp, life: 0.38, max: 0.38,
      update: (p) => {
        grp.scale.setScalar(0.75 + p * 1.15);
        mat.opacity = 1 - p;
      },
    });
  }

  private spawnDingDrop(x: number, z: number) {
    const src = this.models['cixian/prop_ding'];
    const node = new THREE.Group();
    if (src) {
      const m = SkeletonUtils.clone(src);
      m.scale.setScalar(2.6);
      node.add(m);
    }
    node.position.set(x, 8, z);
    this.fxRoot.add(node);
    this.fxList.push({
      node, life: 0.65, max: 0.65,
      update: (p) => {
        if (p < 0.35) {
          const t = p / 0.35;
          node.position.y = 0.3 + 8 * (1 - t * t);
        } else {
          node.position.y = 0.3;
        }
      },
    });
    this.spawnRing(new THREE.Vector3(x, 0.35, z), 0xf5c242, 3.6, 0.5);
  }

  private spawnDmgPop(pos: THREE.Vector3, text: string, crit: boolean) {
    const el = document.createElement('div');
    el.className = `dmg-pop${crit ? ' crit' : ''}`;
    el.textContent = text;
    this.fxLayer.appendChild(el);
    this.dmgPops.push({ el, pos: pos.clone(), life: 0.6, max: 0.6 });
  }

  private projectHud(dt: number) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const proj = (pos: THREE.Vector3, el: HTMLElement, centerY = false) => {
      const v = pos.clone().project(this.camera);
      const sx = Math.round((v.x * 0.5 + 0.5) * w);
      const sy = Math.round((-v.y * 0.5 + 0.5) * h);
      el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, ${centerY ? '-50%' : '-100%'})`;
    };

    if (this.phase === 'prep') {
      this.prepMeshes.forEach((v) => {
        proj(new THREE.Vector3(v.group.position.x, 2.35, v.group.position.z), v.hudEl);
      });
      this.enemyPreviewMeshes.forEach((v) => {
        proj(new THREE.Vector3(v.group.position.x, 2.35, v.group.position.z), v.hudEl);
      });
    } else if (this.phase === 'battle') {
      for (const u of this.battleUnits) {
        if (u.hp <= 0) continue;
        u.hpEl.style.width = `${Math.max(0, (u.hp / u.maxHp) * 100)}%`;
        u.mpEl.style.width = `${Math.min(100, u.mana)}%`;
        proj(new THREE.Vector3(u.x, u.isBoss ? 3.5 : 2.35, u.z), u.hudEl);
      }
    }

    for (let i = this.dmgPops.length - 1; i >= 0; i--) {
      const d = this.dmgPops[i];
      d.life -= dt;
      if (d.life <= 0) { d.el.remove(); this.dmgPops.splice(i, 1); }
      else {
        d.pos.y += dt * 1.8;
        proj(d.pos, d.el, true);
        d.el.style.opacity = String(Math.min(1, (d.life / d.max) * 1.6));
      }
    }
  }

  // ==================== Main Loop ====================
  private loop(ts: number) {
    const dt = Math.min((ts - this.lastTs) / 1000, 0.033);
    this.lastTs = ts;
    this.elapsed += dt;

    // Animate floating golden museum dust motes
    if (this.board) {
      for (const m of this.board.dustMotes) {
        m.mesh.position.y = m.baseY + Math.sin(this.elapsed * m.speed + m.phase) * 0.45;
      }
    }

    // Rock-solid museum camera (zero shimmer/flicker!)
    if (this.phase === 'battle') {
      this.stepBattle(dt);
    }

    for (let i = this.fxList.length - 1; i >= 0; i--) {
      const f = this.fxList[i];
      f.life -= dt;
      if (f.life <= 0) { this.fxRoot.remove(f.node); this.fxList.splice(i, 1); }
      else f.update(1 - f.life / f.max, dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.projectHud(dt);
    requestAnimationFrame((t) => this.loop(t));
  }
}

new CixianAutoChessGame().init();

import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const COLS = 6;
export const ROWS = 4; // row 0,1 = Enemy; row 2,3 = Player
export const TILE_SIZE = 2.35;

export function tileToWorld(col: number, row: number): THREE.Vector3 {
  const x = (col - (COLS - 1) * 0.5) * TILE_SIZE;
  const z = (row - (ROWS - 1) * 0.5) * TILE_SIZE;
  return new THREE.Vector3(x, 0.28, z);
}

export interface BoardResult {
  group: THREE.Group;
  tileMeshes: THREE.Mesh[];
  dustMotes: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }[];
  highlightTile: (col: number, row: number, mode: 'none' | 'hover' | 'selected') => void;
}

/**
 * Luxury Palace Museum Carved Imperial Jade & Obsidian 6x4 Auto-Chess Board.
 * Uses our 2K Nano Banana carved jade/obsidian/gold-dragon PBR texture directly
 * on the main board slab, framed with brushed antique brass, corner bronze finials,
 * floating golden museum dust motes, and the spotlighted Cixian Drum Tower!
 */
export function buildMuseumChessboard(models: Record<string, THREE.Object3D>, maxAniso = 8): BoardResult {
  const group = new THREE.Group();
  const tileMeshes: THREE.Mesh[] = [];
  const dustMotes: BoardResult['dustMotes'] = [];

  const boardW = COLS * TILE_SIZE;
  const boardD = ROWS * TILE_SIZE;

  // 1. Transparent shadow-catcher gallery plane
  const studioFloor = new THREE.Mesh(
    new THREE.CircleGeometry(24, 48),
    new THREE.ShadowMaterial({ opacity: 0.5 })
  );
  studioFloor.rotation.x = -Math.PI * 0.5;
  studioFloor.position.y = -0.3;
  studioFloor.receiveShadow = true;
  group.add(studioFloor);

  // 2. Carved Rosewood & Obsidian Stepped Museum Plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(boardW + 1.5, 0.54, boardD + 1.5),
    new THREE.MeshStandardMaterial({
      color: 0x161012,
      roughness: 0.34,
      metalness: 0.42,
    })
  );
  plinth.position.y = -0.05;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // Brushed Antique Gold Outer Trim Frame + 4 Sculpted Corner Finials
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9aa4c,
    roughness: 0.22,
    metalness: 0.88,
  });
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(boardW + 1.62, 0.16, 0.18), brassMat);
  trimTop.position.set(0, 0.25, -(boardD * 0.5 + 0.74));
  const trimBot = trimTop.clone();
  trimBot.position.z = boardD * 0.5 + 0.74;
  const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, boardD + 1.62), brassMat);
  trimL.position.set(-(boardW * 0.5 + 0.74), 0.25, 0);
  const trimR = trimL.clone();
  trimR.position.x = boardW * 0.5 + 0.74;
  group.add(trimTop, trimBot, trimL, trimR);

  // 4 Corner Antique Bronze Lotus Lantern Finials
  const cornerGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc864, transparent: true, opacity: 0.9 });
  [
    [-(boardW * 0.5 + 0.74), -(boardD * 0.5 + 0.74)],
    [boardW * 0.5 + 0.74, -(boardD * 0.5 + 0.74)],
    [-(boardW * 0.5 + 0.74), boardD * 0.5 + 0.74],
    [boardW * 0.5 + 0.74, boardD * 0.5 + 0.74],
  ].forEach(([cx, cz]) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.32, 8), brassMat);
    cap.position.set(cx, 0.38, cz);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), cornerGlowMat);
    orb.position.set(cx, 0.62, cz);
    group.add(cap, orb);
  });

  // 3. Full 2K Nano Banana Carved Imperial Jade & Obsidian PBR Board Surface!
  const texLoader = new THREE.TextureLoader();
  const boardTex = texLoader.load('./ui/chessboard_pbr.jpg');
  boardTex.colorSpace = THREE.SRGBColorSpace;
  boardTex.anisotropy = Math.min(16, maxAniso);

  const boardSlab = new THREE.Mesh(
    new THREE.BoxGeometry(boardW, 0.12, boardD),
    new THREE.MeshStandardMaterial({
      map: boardTex,
      bumpMap: boardTex,
      bumpScale: 0.045,
      roughness: 0.26,
      metalness: 0.24,
    })
  );
  boardSlab.position.set(0, 0.21, 0);
  boardSlab.receiveShadow = true;
  group.add(boardSlab);

  // 4. Transparent Interactive Highlight Overlays for all 24 Tiles
  const hitGeo = new THREE.PlaneGeometry(TILE_SIZE - 0.1, TILE_SIZE - 0.1);
  const tileMap = new Map<string, THREE.MeshBasicMaterial>();

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf5d27a,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const tile = new THREE.Mesh(hitGeo, mat);
      tile.rotation.x = -Math.PI * 0.5;
      const pos = tileToWorld(c, r);
      tile.position.set(pos.x, 0.285, pos.z);
      tile.userData = { col: c, row: r, isTile: true };
      group.add(tile);
      tileMeshes.push(tile);
      tileMap.set(`${c},${r}`, mat);
    }
  }

  // 5. Museum Spotlighted Cixian Drum Tower Centerpiece behind the North Edge
  if (models['cixian/landmark_gulou']) {
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.3, 0.55, 32),
      new THREE.MeshStandardMaterial({ color: 0x1a1416, roughness: 0.34, metalness: 0.45 })
    );
    pedestal.position.set(0, 0.0, -(boardD * 0.5 + 4.4));
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(3.82, 0.08, 10, 48), brassMat);
    pedRing.rotation.x = Math.PI * 0.5;
    pedRing.position.set(0, 0.28, -(boardD * 0.5 + 4.4));

    const gulou = SkeletonUtils.clone(models['cixian/landmark_gulou']);
    gulou.scale.setScalar(6.2);
    gulou.position.set(0, 0.28, -(boardD * 0.5 + 4.4));
    group.add(pedestal, pedRing, gulou);
  }

  // Flanking Xiangtangshan Stone Pillars
  if (models['cixian/prop_pillar']) {
    [-6.6, 6.6].forEach((x) => {
      const p = SkeletonUtils.clone(models['cixian/prop_pillar']);
      p.scale.setScalar(3.5);
      p.position.set(x, -0.2, -(boardD * 0.5 + 3.6));
      group.add(p);
    });
  }

  // 6. Floating Golden Museum Dust Motes
  const moteGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xffe299, transparent: true, opacity: 0.65, depthWrite: false });
  for (let i = 0; i < 55; i++) {
    const m = new THREE.Mesh(moteGeo, moteMat);
    const baseY = 0.6 + Math.random() * 5.2;
    m.position.set((Math.random() - 0.5) * 18, baseY, (Math.random() - 0.5) * 14 - 1.5);
    group.add(m);
    dustMotes.push({ mesh: m, baseY, speed: 0.35 + Math.random() * 0.5, phase: Math.random() * Math.PI * 2 });
  }

  const highlightTile = (col: number, row: number, mode: 'none' | 'hover' | 'selected') => {
    const mat = tileMap.get(`${col},${row}`);
    if (!mat) return;
    if (mode === 'selected') {
      mat.color.setHex(0xffdf6b);
      mat.opacity = 0.38;
    } else if (mode === 'hover') {
      mat.color.setHex(0x48e8ff);
      mat.opacity = 0.24;
    } else {
      mat.opacity = 0.0;
    }
  };

  return { group, tileMeshes, dustMotes, highlightTile };
}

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
  highlightTile: (col: number, row: number, mode: 'none' | 'hover' | 'selected') => void;
}

/**
 * Luxury Museum Display Table & Carved Obsidian-Gold 6x4 Auto-Chess Board.
 * Zero cheap cartoon blocks — pure brushed antique brass, dark jade velvet,
 * beveled obsidian tiles, and the spotlighted Cixian Drum Tower centerpiece!
 */
export function buildMuseumChessboard(models: Record<string, THREE.Object3D>): BoardResult {
  const group = new THREE.Group();
  const tileMeshes: THREE.Mesh[] = [];

  const boardW = COLS * TILE_SIZE;
  const boardD = ROWS * TILE_SIZE;

  // 1. Dark museum gallery tabletop backdrop (seamless rich obsidian)
  const studioFloor = new THREE.Mesh(
    new THREE.CircleGeometry(46, 48),
    new THREE.MeshStandardMaterial({
      color: 0x0b1018,
      roughness: 0.82,
      metalness: 0.12,
    })
  );
  studioFloor.rotation.x = -Math.PI * 0.5;
  studioFloor.position.y = -0.32;
  studioFloor.receiveShadow = true;
  group.add(studioFloor);

  // 2. Luxury Carved Rosewood & Brushed Brass Chessboard Plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(boardW + 1.4, 0.52, boardD + 1.4),
    new THREE.MeshStandardMaterial({
      color: 0x181316,
      roughness: 0.36,
      metalness: 0.38,
    })
  );
  plinth.position.y = -0.04;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  // Brushed Antique Gold Outer Trim Frame (4 bars)
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad52,
    roughness: 0.24,
    metalness: 0.88,
  });
  const trimTop = new THREE.Mesh(new THREE.BoxGeometry(boardW + 1.56, 0.14, 0.16), brassMat);
  trimTop.position.set(0, 0.24, -(boardD * 0.5 + 0.72));
  const trimBot = trimTop.clone();
  trimBot.position.z = boardD * 0.5 + 0.72;
  const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, boardD + 1.56), brassMat);
  trimL.position.set(-(boardW * 0.5 + 0.72), 0.24, 0);
  const trimR = trimL.clone();
  trimR.position.x = boardW * 0.5 + 0.72;
  group.add(trimTop, trimBot, trimL, trimR);

  // Subtle Golden Center Divider Line between Enemy (rows 0-1) & Player (rows 2-3)
  const divider = new THREE.Mesh(
    new THREE.BoxGeometry(boardW + 0.2, 0.05, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xf7d070, emissive: 0xc89228, emissiveIntensity: 0.55, metalness: 0.8, roughness: 0.2 })
  );
  divider.position.set(0, 0.25, 0);
  group.add(divider);

  // 3. 6x4 Beveled Obsidian-Jade & Velvet-Crimson Chess Tiles
  const tileGeo = new THREE.BoxGeometry(TILE_SIZE - 0.14, 0.12, TILE_SIZE - 0.14);
  const tileMap = new Map<string, { mesh: THREE.Mesh; baseCol: number; baseEmissive: number }>();

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const isPlayer = r >= 2;
      const checker = (r + c) % 2 === 0;
      const baseCol = isPlayer
        ? (checker ? 0x162634 : 0x1c3142) // Deep royal jade-slate for player tiles
        : (checker ? 0x26171d : 0x311d24); // Deep imperial crimson-obsidian for enemy tiles
      const mat = new THREE.MeshStandardMaterial({
        color: baseCol,
        roughness: 0.28,
        metalness: 0.25,
        emissive: 0x000000,
        emissiveIntensity: 0.0,
      });
      const tile = new THREE.Mesh(tileGeo, mat);
      const pos = tileToWorld(c, r);
      tile.position.set(pos.x, 0.22, pos.z);
      tile.receiveShadow = true;
      tile.userData = { col: c, row: r, isTile: true };
      group.add(tile);
      tileMeshes.push(tile);
      tileMap.set(`${c},${r}`, { mesh: tile, baseCol, baseEmissive: 0x000000 });
    }
  }

  // 4. Museum Spotlighted Cixian Drum Tower Centerpiece behind the North Edge!
  if (models['cixian/landmark_gulou']) {
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 4.3, 0.55, 32),
      new THREE.MeshStandardMaterial({ color: 0x1b1719, roughness: 0.32, metalness: 0.45 })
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

  // Flanking Xiangtangshan Stone Pillars on museum display plinths (left & right of Drum Tower)
  if (models['cixian/prop_pillar']) {
    [-6.6, 6.6].forEach((x) => {
      const p = SkeletonUtils.clone(models['cixian/prop_pillar']);
      p.scale.setScalar(3.6);
      p.position.set(x, -0.2, -(boardD * 0.5 + 3.6));
      group.add(p);
    });
  }

  const highlightTile = (col: number, row: number, mode: 'none' | 'hover' | 'selected') => {
    const rec = tileMap.get(`${col},${row}`);
    if (!rec) return;
    const mat = rec.mesh.material as THREE.MeshStandardMaterial;
    if (mode === 'selected') {
      mat.emissive.setHex(0xf5c242);
      mat.emissiveIntensity = 0.55;
    } else if (mode === 'hover') {
      mat.emissive.setHex(0x38d8ff);
      mat.emissiveIntensity = 0.35;
    } else {
      mat.emissive.setHex(rec.baseEmissive);
      mat.emissiveIntensity = 0;
    }
  };

  return { group, tileMeshes, highlightTile };
}

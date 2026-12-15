import * as THREE from 'three';

export interface LabMaterials {
  steelDark: THREE.MeshStandardMaterial;
  steelBrushed: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  cobaltBob: THREE.MeshPhysicalMaterial;
  projectileRed: THREE.MeshPhysicalMaterial;
  ballAmber: THREE.MeshPhysicalMaterial;
  peakEmerald: THREE.MeshStandardMaterial;
  floorMat: THREE.MeshStandardMaterial;
  padMat: THREE.MeshStandardMaterial;
  plumbMat: THREE.LineBasicMaterial;
  arcMat: THREE.LineBasicMaterial;
  trailGoldMat: THREE.LineBasicMaterial;
  trailCyanMat: THREE.LineBasicMaterial;
}

export function createGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182130';
  ctx.fillRect(0, 0, size, size);

  // Fine sub-grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  const subStep = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * subStep;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major perimeter lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTargetPadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#243044';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const rings = [210, 150, 95, 45];
  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? '#38bdf8' : '#94a3b8';
    ctx.lineWidth = idx === 0 ? 6 : 3;
    ctx.stroke();
  });

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(size, cy);
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, size);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLabMaterials(maxAnisotropy: number): {
  materials: LabMaterials;
  textures: THREE.Texture[];
} {
  const gridTex = createGridTexture(maxAnisotropy);
  gridTex.repeat.set(16, 16);

  const padTex = createTargetPadTexture(maxAnisotropy);

  const materials: LabMaterials = {
    steelDark: new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.55,
      roughness: 0.55,
    }),
    steelBrushed: new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.28,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      metalness: 0.9,
      roughness: 0.22,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xc26d27,
      metalness: 0.88,
      roughness: 0.26,
    }),
    cobaltBob: new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      metalness: 0.72,
      roughness: 0.16,
      clearcoat: 0.7,
      clearcoatRoughness: 0.12,
    }),
    projectileRed: new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      metalness: 0.45,
      roughness: 0.24,
      clearcoat: 0.6,
      clearcoatRoughness: 0.15,
    }),
    ballAmber: new THREE.MeshPhysicalMaterial({
      color: 0xf97316,
      metalness: 0.15,
      roughness: 0.35,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2,
    }),
    peakEmerald: new THREE.MeshStandardMaterial({
      color: 0x10b981,
      metalness: 0.25,
      roughness: 0.35,
      emissive: 0x065f46,
      emissiveIntensity: 0.4,
    }),
    floorMat: new THREE.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.85,
      metalness: 0.1,
    }),
    padMat: new THREE.MeshStandardMaterial({
      map: padTex,
      roughness: 0.7,
      metalness: 0.15,
    }),
    plumbMat: new THREE.LineBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0.7,
    }),
    arcMat: new THREE.LineBasicMaterial({
      color: 0xfbbf24,
    }),
    trailGoldMat: new THREE.LineBasicMaterial({
      color: 0xf59e0b,
    }),
    trailCyanMat: new THREE.LineBasicMaterial({
      color: 0x38bdf8,
    }),
  };

  return { materials, textures: [gridTex, padTex] };
}

export function buildCoordinateAxes(origin: THREE.Vector3, length = 3.5): THREE.Group {
  const group = new THREE.Group();
  group.position.copy(origin);

  group.add(
    new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0, 0),
      length,
      0xef4444,
      0.45,
      0.22
    )
  );
  group.add(
    new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 0),
      length,
      0x22c55e,
      0.45,
      0.22
    )
  );
  group.add(
    new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, 0),
      length,
      0x3b82f6,
      0.45,
      0.22
    )
  );
  return group;
}

export function buildLabFloor(
  materials: LabMaterials,
  width: number,
  depth: number,
  centerX = 0
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(width, 0.24, depth);
  const floor = new THREE.Mesh(geo, materials.floorMat);
  floor.position.set(centerX, -0.12, 0);
  floor.receiveShadow = true;
  return floor;
}

export interface PendulumRig {
  root: THREE.Group;
  pivotPos: THREE.Vector3;
  rodMesh: THREE.Mesh;
  bobGroup: THREE.Group;
  arcLine: THREE.Line;
  trailLine: THREE.Line;
  trailPoints: number[];
  trailBuffer: Float32Array;
}

export function buildPendulumRig(
  materials: LabMaterials,
  pivotHeight = 6.2
): PendulumRig {
  const root = new THREE.Group();
  const pivotPos = new THREE.Vector3(0, pivotHeight, 0);

  // Composite Stand Assembly (Base + 4 feet + Column + Arm + Gusset + Pivot Axle + Bearing Cap)
  const standGroup = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.26, 2.2),
    materials.steelDark
  );
  base.position.set(-2.4, 0.13, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  standGroup.add(base);

  const footGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.08, 16);
  [
    [-3.35, -0.85],
    [-3.35, 0.85],
    [-1.45, -0.85],
    [-1.45, 0.85],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, materials.brass);
    foot.position.set(fx, 0.04, fz);
    standGroup.add(foot);
  });

  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.17, pivotHeight + 0.2, 24),
    materials.steelBrushed
  );
  column.position.set(-2.4, (pivotHeight + 0.2) / 2 + 0.2, 0);
  column.castShadow = true;
  standGroup.add(column);

  const topArm = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.22, 0.34),
    materials.steelDark
  );
  topArm.position.set(-1.05, pivotHeight + 0.28, 0);
  topArm.castShadow = true;
  standGroup.add(topArm);

  const pivotAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.52, 24),
    materials.brass
  );
  pivotAxle.rotation.x = Math.PI / 2;
  pivotAxle.position.copy(pivotPos);
  pivotAxle.castShadow = true;
  standGroup.add(pivotAxle);

  root.add(standGroup);

  // Equilibrium plumb reference line
  const plumbGeo = new THREE.BufferGeometry().setFromPoints([
    pivotPos.clone(),
    new THREE.Vector3(0, 0.2, 0),
  ]);
  const plumbLine = new THREE.Line(plumbGeo, materials.plumbMat);
  root.add(plumbLine);

  // Dynamic suspension rod (unit height cylinder scaled along Y)
  const rodGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.0, 16);
  const rodMesh = new THREE.Mesh(rodGeo, materials.steelBrushed);
  rodMesh.castShadow = true;
  root.add(rodMesh);

  // Composite Bob Group (collar + brass ring + cobalt sphere)
  const bobGroup = new THREE.Group();
  const sphereMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 32, 24),
    materials.cobaltBob
  );
  sphereMesh.castShadow = true;
  bobGroup.add(sphereMesh);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 0.16, 20),
    materials.brass
  );
  collar.position.set(0, 0.34, 0);
  bobGroup.add(collar);

  const equatorRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.325, 0.018, 12, 36),
    materials.brass
  );
  equatorRing.rotation.x = Math.PI / 2;
  bobGroup.add(equatorRing);

  root.add(bobGroup);

  // Angle arc indicator (25 points)
  const arcGeo = new THREE.BufferGeometry();
  const arcPositions = new Float32Array(25 * 3);
  arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));
  const arcLine = new THREE.Line(arcGeo, materials.arcMat);
  root.add(arcLine);

  // Trail buffer (up to 160 points)
  const maxTrail = 160;
  const trailBuffer = new Float32Array(maxTrail * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailBuffer, 3));
  trailGeo.setDrawRange(0, 0);
  const trailLine = new THREE.Line(trailGeo, materials.trailCyanMat);
  root.add(trailLine);

  return {
    root,
    pivotPos,
    rodMesh,
    bobGroup,
    arcLine,
    trailLine,
    trailPoints: [],
    trailBuffer,
  };
}

export interface ProjectileRig {
  root: THREE.Group;
  barrelGroup: THREE.Group;
  projectileGroup: THREE.Group;
  velocityArrow: THREE.ArrowHelper;
  peakMarker: THREE.Mesh;
  trailLine: THREE.Line;
  trailBuffer: Float32Array;
  trailCount: number;
}

export function buildProjectileRig(
  materials: LabMaterials,
  launchHeight = 1.2
): ProjectileRig {
  const root = new THREE.Group();

  // Composite Launch Platform Group
  const launcherBase = new THREE.Group();
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.5, 2.2),
    materials.steelDark
  );
  slab.position.set(0, 0.25, 0);
  slab.castShadow = true;
  slab.receiveShadow = true;
  launcherBase.add(slab);

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.65, 24),
    materials.steelBrushed
  );
  pedestal.position.set(0, 0.82, 0);
  pedestal.castShadow = true;
  launcherBase.add(pedestal);

  const trunnion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.8, 20),
    materials.brass
  );
  trunnion.rotation.x = Math.PI / 2;
  trunnion.position.set(0, launchHeight, 0);
  launcherBase.add(trunnion);
  root.add(launcherBase);

  // Rotating Barrel Assembly (pivoted at (0, launchHeight, 0))
  const barrelGroup = new THREE.Group();
  barrelGroup.position.set(0, launchHeight, 0);

  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.25, 2.2, 24),
    materials.copper
  );
  tube.rotation.z = -Math.PI / 2;
  tube.position.set(1.0, 0, 0);
  tube.castShadow = true;
  barrelGroup.add(tube);

  const muzzleRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.045, 14, 28),
    materials.brass
  );
  muzzleRing.rotation.y = Math.PI / 2;
  muzzleRing.position.set(2.08, 0, 0);
  barrelGroup.add(muzzleRing);

  const breechCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 20, 16),
    materials.steelDark
  );
  breechCap.position.set(-0.1, 0, 0);
  barrelGroup.add(breechCap);
  root.add(barrelGroup);

  // Distance marker blocks every 10 meters along +X
  const markerGeo = new THREE.BoxGeometry(0.22, 0.06, 1.1);
  for (let d = 0; d <= 120; d += 10) {
    const marker = new THREE.Mesh(markerGeo, materials.brass);
    marker.position.set(d, 0.03, 1.8);
    root.add(marker);
  }

  root.add(buildCoordinateAxes(new THREE.Vector3(0, 0.04, -2.5), 4.2));

  // Composite Projectile Group
  const projectileGroup = new THREE.Group();
  const projCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 28, 20),
    materials.projectileRed
  );
  projCore.castShadow = true;
  projectileGroup.add(projCore);

  const projBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.385, 0.024, 10, 28),
    materials.brass
  );
  projectileGroup.add(projBand);
  projectileGroup.position.set(0, launchHeight, 0);
  root.add(projectileGroup);

  // Velocity vector arrow
  const velocityArrow = new THREE.ArrowHelper(
    new THREE.Vector3(1, 1, 0).normalize(),
    new THREE.Vector3(0, launchHeight, 0),
    3.0,
    0x38bdf8,
    0.55,
    0.26
  );
  root.add(velocityArrow);

  // Peak Height Marker
  const peakMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    materials.peakEmerald
  );
  peakMarker.visible = false;
  root.add(peakMarker);

  // Trajectory Trail Buffer (up to 400 samples)
  const maxTrail = 400;
  const trailBuffer = new Float32Array(maxTrail * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailBuffer, 3));
  trailGeo.setDrawRange(0, 0);
  const trailLine = new THREE.Line(trailGeo, materials.trailGoldMat);
  root.add(trailLine);

  return {
    root,
    barrelGroup,
    projectileGroup,
    velocityArrow,
    peakMarker,
    trailLine,
    trailBuffer,
    trailCount: 0,
  };
}

export interface BouncingBallRig {
  root: THREE.Group;
  ballGroup: THREE.Group;
  velocityArrow: THREE.ArrowHelper;
  dropRing: THREE.Mesh;
  trailLine: THREE.Line;
  trailBuffer: Float32Array;
  trailCount: number;
}

export function buildBouncingBallRig(
  materials: LabMaterials,
  ballRadius = 0.58
): BouncingBallRig {
  const root = new THREE.Group();

  // Impact Target Pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.1, 4.4),
    materials.padMat
  );
  pad.position.set(0, 0.05, 0);
  pad.receiveShadow = true;
  root.add(pad);

  // Vertical Height Gauge Assembly
  const gaugeGroup = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.12, 21.0, 20),
    materials.steelBrushed
  );
  pole.position.set(-2.7, 10.5, 0);
  pole.castShadow = true;
  gaugeGroup.add(pole);

  const tickGeo = new THREE.BoxGeometry(0.55, 0.06, 0.12);
  for (let h = 0; h <= 20; h += 2) {
    const tick = new THREE.Mesh(
      tickGeo,
      h % 4 === 0 ? materials.brass : materials.steelBrushed
    );
    tick.position.set(-2.35, h + 0.1, 0);
    gaugeGroup.add(tick);
  }
  root.add(gaugeGroup);

  // Initial drop height laser reference ring
  const dropRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.03, 12, 42),
    materials.peakEmerald
  );
  dropRing.rotation.x = Math.PI / 2;
  dropRing.position.set(0, 10.0 + ballRadius, 0);
  root.add(dropRing);

  // Composite Ball Group (sphere + seam bands)
  const ballGroup = new THREE.Group();
  const sphereMesh = new THREE.Mesh(
    new THREE.SphereGeometry(ballRadius, 32, 24),
    materials.ballAmber
  );
  sphereMesh.castShadow = true;
  ballGroup.add(sphereMesh);

  const seamA = new THREE.Mesh(
    new THREE.TorusGeometry(ballRadius * 1.005, 0.022, 10, 36),
    materials.steelDark
  );
  ballGroup.add(seamA);

  const seamB = new THREE.Mesh(
    new THREE.TorusGeometry(ballRadius * 1.005, 0.022, 10, 36),
    materials.steelDark
  );
  seamB.rotation.y = Math.PI / 2;
  ballGroup.add(seamB);

  ballGroup.position.set(0, 10.0 + ballRadius, 0);
  root.add(ballGroup);

  // Velocity vector arrow
  const velocityArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, -1, 0),
    ballGroup.position.clone(),
    0.01,
    0x38bdf8,
    0.45,
    0.22
  );
  velocityArrow.visible = false;
  root.add(velocityArrow);

  // Vertical motion trail
  const maxTrail = 320;
  const trailBuffer = new Float32Array(maxTrail * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailBuffer, 3));
  trailGeo.setDrawRange(0, 0);
  const trailLine = new THREE.Line(trailGeo, materials.trailGoldMat);
  root.add(trailLine);

  return {
    root,
    ballGroup,
    velocityArrow,
    dropRing,
    trailLine,
    trailBuffer,
    trailCount: 0,
  };
}

export interface MenuShowcaseRig {
  root: THREE.Group;
  pendulumPivot: THREE.Vector3;
  pendulumRod: THREE.Mesh;
  pendulumBob: THREE.Mesh;
  projectileSphere: THREE.Mesh;
  bouncingBall: THREE.Mesh;
}

export function buildMenuShowcaseRig(materials: LabMaterials): MenuShowcaseRig {
  const root = new THREE.Group();

  // Left: Mini Pendulum
  const pendulumPivot = new THREE.Vector3(-4.8, 4.6, 0);
  const standBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.25, 1.8),
    materials.steelDark
  );
  standBase.position.set(-4.8, 0.125, 0);
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  root.add(standBase);

  const standPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 4.5, 16),
    materials.steelBrushed
  );
  standPost.position.set(-5.65, 2.4, 0);
  standPost.castShadow = true;
  root.add(standPost);

  const standArm = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.14, 0.22),
    materials.steelDark
  );
  standArm.position.set(-5.2, 4.68, 0);
  root.add(standArm);

  const pendulumRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 2.5, 12),
    materials.steelBrushed
  );
  pendulumRod.castShadow = true;
  root.add(pendulumRod);

  const pendulumBob = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 24, 20),
    materials.cobaltBob
  );
  pendulumBob.castShadow = true;
  root.add(pendulumBob);

  // Center: Mini Projectile Parabola
  const projBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.25, 1.8),
    materials.steelDark
  );
  projBase.position.set(0, 0.125, 0);
  projBase.receiveShadow = true;
  root.add(projBase);

  const arcPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const u = i / 32;
    arcPts.push(new THREE.Vector3(-1.3 + 2.6 * u, 0.45 + 3.0 * (4 * u * (1 - u)), 0));
  }
  const arcCurve = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(arcPts),
    materials.trailGoldMat
  );
  root.add(arcCurve);

  const projectileSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 18),
    materials.projectileRed
  );
  projectileSphere.castShadow = true;
  root.add(projectileSphere);

  // Right: Mini Bouncing Ball
  const ballBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.25, 1.8),
    materials.padMat
  );
  ballBase.position.set(4.8, 0.125, 0);
  ballBase.receiveShadow = true;
  root.add(ballBase);

  const bouncingBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 24, 20),
    materials.ballAmber
  );
  bouncingBall.castShadow = true;
  root.add(bouncingBall);

  return {
    root,
    pendulumPivot,
    pendulumRod,
    pendulumBob,
    projectileSphere,
    bouncingBall,
  };
}

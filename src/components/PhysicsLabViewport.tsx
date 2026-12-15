import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  bouncingBallStep,
  calculateNextBounceHeight,
  calculateProjectileMetrics,
  ExperimentId,
  pendulumStepRK4,
  projectileStateAtTime,
} from '../physics/calculations';
import {
  buildBouncingBallRig,
  buildLabFloor,
  buildMenuShowcaseRig,
  buildPendulumRig,
  buildProjectileRig,
  createLabMaterials,
} from '../three/labSceneBuilder';

export type ViewportMode = 'menu' | ExperimentId;
export type CameraPreset = 'default' | 'front' | 'side' | 'top';

export interface PendulumParams {
  lengthM: number;
  initialAngleDeg: number;
}

export interface ProjectileParams {
  initialVelocity: number;
  launchAngleDeg: number;
}

export interface BouncingBallParams {
  initialHeight: number;
  gravity: number;
  restitution: number;
}

export interface LiveTelemetry {
  elapsedTime: number;
  // Pendulum
  thetaDeg: number;
  omegaRadS: number;
  // Projectile
  projX: number;
  projY: number;
  projVx: number;
  projVy: number;
  projLanded: boolean;
  // Bouncing Ball
  ballHeight: number;
  ballVy: number;
  bounceCount: number;
  lastEnergyLossJ: number;
  lastEnergyLossPct: number;
  currentPeakHeight: number;
  ballAtRest: boolean;
}

interface PhysicsLabViewportProps {
  mode: ViewportMode;
  isPlaying: boolean;
  speedMultiplier: number;
  resetSignal: number;
  cameraPreset: CameraPreset;
  cameraPresetSignal: number;
  pendulumParams: PendulumParams;
  projectileParams: ProjectileParams;
  bouncingBallParams: BouncingBallParams;
  onTelemetry: (data: LiveTelemetry) => void;
  onAutoStop: (reason: 'landed' | 'rest') => void;
}

// Module-scope reusable math helpers (zero per-frame GC allocations)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecUp = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

function getCameraGoal(mode: ViewportMode, preset: CameraPreset) {
  if (mode === 'menu') {
    _camGoalTarget.set(0, 2.3, 0);
    _camGoalPos.set(0, 4.4, 13.5);
    return;
  }
  if (mode === 'pendulum') {
    _camGoalTarget.set(0, 3.6, 0);
    if (preset === 'front') _camGoalPos.set(0, 3.6, 10.5);
    else if (preset === 'side') _camGoalPos.set(10.5, 4.0, 0);
    else if (preset === 'top') _camGoalPos.set(0, 12.5, 0.4);
    else _camGoalPos.set(3.2, 4.8, 9.6);
    return;
  }
  if (mode === 'projectile') {
    _camGoalTarget.set(22, 6.5, 0);
    if (preset === 'front') _camGoalPos.set(22, 6.5, 36);
    else if (preset === 'side') _camGoalPos.set(-14, 7.5, 0);
    else if (preset === 'top') _camGoalPos.set(22, 48, 0.5);
    else _camGoalPos.set(14, 15, 36);
    return;
  }
  // bouncing_ball
  _camGoalTarget.set(-0.4, 6.0, 0);
  if (preset === 'front') _camGoalPos.set(-0.4, 6.0, 19);
  else if (preset === 'side') _camGoalPos.set(19, 6.5, 0);
  else if (preset === 'top') _camGoalPos.set(-0.4, 26, 0.5);
  else _camGoalPos.set(6.5, 9.2, 18.5);
}

export function PhysicsLabViewport({
  mode,
  isPlaying,
  speedMultiplier,
  resetSignal,
  cameraPreset,
  cameraPresetSignal,
  pendulumParams,
  projectileParams,
  bouncingBallParams,
  onTelemetry,
  onAutoStop,
}: PhysicsLabViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store latest React props in refs so the WebGL scene is never torn down on state changes
  const propsRef = useRef({
    mode,
    isPlaying,
    speedMultiplier,
    pendulumParams,
    projectileParams,
    bouncingBallParams,
    onTelemetry,
    onAutoStop,
  });
  propsRef.current = {
    mode,
    isPlaying,
    speedMultiplier,
    pendulumParams,
    projectileParams,
    bouncingBallParams,
    onTelemetry,
    onAutoStop,
  };

  const simRef = useRef({
    elapsedTime: 0,
    // Pendulum
    thetaRad: (pendulumParams.initialAngleDeg * Math.PI) / 180,
    omegaRadS: 0,
    // Projectile
    projX: 0,
    projY: 1.2,
    projVx: 0,
    projVy: 0,
    projLanded: false,
    // Bouncing Ball
    ballHeight: bouncingBallParams.initialHeight,
    ballVy: 0,
    bounceCount: 0,
    lastEnergyLossJ: 0,
    lastEnergyLossPct: 0,
    currentPeakHeight: bouncingBallParams.initialHeight,
    ballAtRest: false,
    squashTimer: 0,
    // Camera transition
    camAnimating: false,
    targetPreset: 'default' as CameraPreset,
  });

  const rigActionsRef = useRef<{
    applyModeVisibility: (m: ViewportMode) => void;
    resetCurrentExperiment: () => void;
    triggerCameraPreset: (p: CameraPreset) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(320, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a);
    scene.fog = new THREE.FogExp2(0x0f172a, 0.0085);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 220);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minDistance = 4;
    controls.maxDistance = 95;

    controls.addEventListener('start', () => {
      simRef.current.camAnimating = false;
    });

    // Studio 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(16, 28, 18);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 90;
    const d = 28;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-14, 12, -16);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const { materials, textures } = createLabMaterials(maxAniso);

    // Floors per mode (menu & single-chamber share 24x20 floor; projectile uses wide range floor)
    const chamberFloor = buildLabFloor(materials, 24, 18, 0);
    const rangeFloor = buildLabFloor(materials, 136, 22, 54);
    scene.add(chamberFloor);
    scene.add(rangeFloor);

    const menuRig = buildMenuShowcaseRig(materials);
    const pendulumRig = buildPendulumRig(materials, 6.2);
    const projectileRig = buildProjectileRig(materials, 1.2);
    const ballRig = buildBouncingBallRig(materials, 0.58);

    scene.add(menuRig.root);
    scene.add(pendulumRig.root);
    scene.add(projectileRig.root);
    scene.add(ballRig.root);

    const updatePendulumVisuals = (lengthM: number, thetaRad: number, recordTrail: boolean) => {
      const bx = lengthM * Math.sin(thetaRad);
      const by = pendulumRig.pivotPos.y - lengthM * Math.cos(thetaRad);
      pendulumRig.bobGroup.position.set(bx, by, 0);
      pendulumRig.bobGroup.rotation.z = thetaRad;

      _vecA.set(bx, by, 0).sub(pendulumRig.pivotPos);
      const len = _vecA.length();
      pendulumRig.rodMesh.scale.set(1, len, 1);
      pendulumRig.rodMesh.position
        .copy(pendulumRig.pivotPos)
        .addScaledVector(_vecA, 0.5);
      _vecB.copy(_vecA).normalize();
      _quat.setFromUnitVectors(_vecUp, _vecB);
      pendulumRig.rodMesh.quaternion.copy(_quat);

      // Update arc points
      const arcR = Math.min(1.2, lengthM * 0.45);
      const attr = pendulumRig.arcLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= 24; i++) {
        const a = (thetaRad * i) / 24;
        attr.setXYZ(
          i,
          arcR * Math.sin(a),
          pendulumRig.pivotPos.y - arcR * Math.cos(a),
          0.04
        );
      }
      attr.needsUpdate = true;

      if (recordTrail) {
        const pts = pendulumRig.trailPoints;
        pts.push(bx, by, 0);
        if (pts.length > 160 * 3) {
          pts.splice(0, 3);
        }
        for (let i = 0; i < pts.length; i++) {
          pendulumRig.trailBuffer[i] = pts[i];
        }
        const tAttr = pendulumRig.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        tAttr.needsUpdate = true;
        pendulumRig.trailLine.geometry.setDrawRange(0, pts.length / 3);
      }
    };

    const resetPendulum = () => {
      const { pendulumParams: p } = propsRef.current;
      const s = simRef.current;
      s.elapsedTime = 0;
      s.thetaRad = (p.initialAngleDeg * Math.PI) / 180;
      s.omegaRadS = 0;
      pendulumRig.trailPoints.length = 0;
      pendulumRig.trailLine.geometry.setDrawRange(0, 0);
      updatePendulumVisuals(p.lengthM, s.thetaRad, false);
    };

    const resetProjectile = () => {
      const { projectileParams: p } = propsRef.current;
      const s = simRef.current;
      const rad = (p.launchAngleDeg * Math.PI) / 180;
      s.elapsedTime = 0;
      s.projX = 0;
      s.projY = 1.2;
      s.projVx = p.initialVelocity * Math.cos(rad);
      s.projVy = p.initialVelocity * Math.sin(rad);
      s.projLanded = false;

      projectileRig.barrelGroup.rotation.z = rad;
      projectileRig.projectileGroup.position.set(0, 1.2, 0);
      projectileRig.peakMarker.visible = false;

      _vecA.set(s.projVx, s.projVy, 0);
      const spd = _vecA.length();
      projectileRig.velocityArrow.position.set(0, 1.2, 0);
      if (spd > 0.01) {
        projectileRig.velocityArrow.setDirection(_vecA.normalize());
        projectileRig.velocityArrow.setLength(Math.max(0.6, spd * 0.14), 0.5, 0.24);
      }

      projectileRig.trailCount = 1;
      projectileRig.trailBuffer[0] = 0;
      projectileRig.trailBuffer[1] = 1.2;
      projectileRig.trailBuffer[2] = 0;
      const tAttr = projectileRig.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      tAttr.needsUpdate = true;
      projectileRig.trailLine.geometry.setDrawRange(0, 1);
    };

    const updateBallVisuals = (height: number, vy: number, squashTimer: number) => {
      const r = 0.58;
      if (squashTimer > 0) {
        const sy = 0.72;
        const sxz = 1 / Math.sqrt(sy);
        ballRig.ballGroup.scale.set(sxz, sy, sxz);
        ballRig.ballGroup.position.set(0, height + r * sy, 0);
      } else {
        ballRig.ballGroup.scale.set(1, 1, 1);
        ballRig.ballGroup.position.set(0, height + r, 0);
      }

      ballRig.velocityArrow.position.copy(ballRig.ballGroup.position);
      if (Math.abs(vy) > 0.15) {
        ballRig.velocityArrow.visible = true;
        _vecA.set(0, vy >= 0 ? 1 : -1, 0);
        ballRig.velocityArrow.setDirection(_vecA);
        ballRig.velocityArrow.setLength(Math.min(5.0, Math.abs(vy) * 0.22), 0.45, 0.22);
      } else {
        ballRig.velocityArrow.visible = false;
      }
    };

    const resetBouncingBall = () => {
      const { bouncingBallParams: p } = propsRef.current;
      const s = simRef.current;
      s.elapsedTime = 0;
      s.ballHeight = p.initialHeight;
      s.ballVy = 0;
      s.bounceCount = 0;
      s.lastEnergyLossJ = 0;
      s.lastEnergyLossPct = 0;
      s.currentPeakHeight = p.initialHeight;
      s.ballAtRest = false;
      s.squashTimer = 0;

      ballRig.dropRing.position.set(0, p.initialHeight + 0.58, 0);
      ballRig.trailCount = 0;
      ballRig.trailLine.geometry.setDrawRange(0, 0);
      updateBallVisuals(s.ballHeight, 0, 0);
    };

    const applyModeVisibility = (m: ViewportMode) => {
      menuRig.root.visible = m === 'menu';
      pendulumRig.root.visible = m === 'pendulum';
      projectileRig.root.visible = m === 'projectile';
      ballRig.root.visible = m === 'bouncing_ball';
      chamberFloor.visible = m !== 'projectile';
      rangeFloor.visible = m === 'projectile';
    };

    const triggerCameraPreset = (preset: CameraPreset) => {
      simRef.current.targetPreset = preset;
      simRef.current.camAnimating = true;
    };

    const emitCurrentTelemetry = () => {
      const s = simRef.current;
      propsRef.current.onTelemetry({
        elapsedTime: s.elapsedTime,
        thetaDeg: (s.thetaRad * 180) / Math.PI,
        omegaRadS: s.omegaRadS,
        projX: s.projX,
        projY: s.projY,
        projVx: s.projVx,
        projVy: s.projVy,
        projLanded: s.projLanded,
        ballHeight: s.ballHeight,
        ballVy: s.ballVy,
        bounceCount: s.bounceCount,
        lastEnergyLossJ: s.lastEnergyLossJ,
        lastEnergyLossPct: s.lastEnergyLossPct,
        currentPeakHeight: s.currentPeakHeight,
        ballAtRest: s.ballAtRest,
      });
    };

    const resetCurrentExperiment = () => {
      const m = propsRef.current.mode;
      if (m === 'pendulum') resetPendulum();
      else if (m === 'projectile') resetProjectile();
      else if (m === 'bouncing_ball') resetBouncingBall();
      emitCurrentTelemetry();
    };

    rigActionsRef.current = {
      applyModeVisibility,
      resetCurrentExperiment,
      triggerCameraPreset,
    };

    // Initial mode setup
    applyModeVisibility(propsRef.current.mode);
    resetPendulum();
    resetProjectile();
    resetBouncingBall();
    getCameraGoal(propsRef.current.mode, 'default');
    camera.position.copy(_camGoalPos);
    controls.target.copy(_camGoalTarget);
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(200, Math.floor(entry.contentRect.width));
      const h = Math.max(200, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastWall = performance.now();
    let telemetryAccum = 0;
    let menuClock = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastWall) / 1000);
      lastWall = now;

      const {
        mode: currMode,
        isPlaying: playing,
        speedMultiplier: speed,
        pendulumParams: pParams,
        projectileParams: projParams,
        bouncingBallParams: bParams,
        onTelemetry: emitTelemetry,
        onAutoStop: emitAutoStop,
      } = propsRef.current;

      const s = simRef.current;

      // Smooth damped camera preset transitions
      if (s.camAnimating) {
        getCameraGoal(currMode, s.targetPreset);
        const factor = 1 - Math.exp(-6.5 * dt);
        camera.position.lerp(_camGoalPos, factor);
        controls.target.lerp(_camGoalTarget, factor);
        if (
          camera.position.distanceTo(_camGoalPos) < 0.03 &&
          controls.target.distanceTo(_camGoalTarget) < 0.03
        ) {
          camera.position.copy(_camGoalPos);
          controls.target.copy(_camGoalTarget);
          s.camAnimating = false;
        }
      }

      controls.update();

      if (currMode === 'menu') {
        menuClock += dt;
        const a = 0.45 * Math.sin(menuClock * 2.1);
        const bx = menuRig.pendulumPivot.x + 2.5 * Math.sin(a);
        const by = menuRig.pendulumPivot.y - 2.5 * Math.cos(a);
        menuRig.pendulumBob.position.set(bx, by, 0);
        _vecA.set(bx, by, 0).sub(menuRig.pendulumPivot);
        menuRig.pendulumRod.position
          .copy(menuRig.pendulumPivot)
          .addScaledVector(_vecA, 0.5);
        _vecB.copy(_vecA).normalize();
        _quat.setFromUnitVectors(_vecUp, _vecB);
        menuRig.pendulumRod.quaternion.copy(_quat);

        const u = (menuClock * 0.42) % 1;
        menuRig.projectileSphere.position.set(
          -1.3 + 2.6 * u,
          0.45 + 3.0 * (4 * u * (1 - u)),
          0
        );

        const bounce = Math.abs(Math.sin(menuClock * 2.6));
        menuRig.bouncingBall.position.set(4.8, 0.6 + 2.8 * bounce, 0);
      } else if (currMode === 'pendulum' && playing) {
        const simDt = dt * speed;
        const subSteps = 4;
        const subDt = simDt / subSteps;
        for (let i = 0; i < subSteps; i++) {
          const [nextTh, nextOm] = pendulumStepRK4(
            s.thetaRad,
            s.omegaRadS,
            pParams.lengthM,
            9.81,
            subDt
          );
          s.thetaRad = nextTh;
          s.omegaRadS = nextOm;
        }
        s.elapsedTime += simDt;
        updatePendulumVisuals(pParams.lengthM, s.thetaRad, true);
      } else if (currMode === 'projectile' && playing && !s.projLanded) {
        const simDt = dt * speed;
        s.elapsedTime += simDt;
        const metrics = calculateProjectileMetrics(
          projParams.initialVelocity,
          projParams.launchAngleDeg,
          9.81,
          1.2
        );
        if (s.elapsedTime >= metrics.totalFlightTime) {
          s.elapsedTime = metrics.totalFlightTime;
          s.projLanded = true;
          emitAutoStop('landed');
        }
        const st = projectileStateAtTime(
          projParams.initialVelocity,
          projParams.launchAngleDeg,
          s.elapsedTime,
          9.81,
          1.2
        );
        s.projX = st.x;
        s.projY = s.projLanded ? 0.38 : Math.max(0.38, st.y);
        s.projVx = st.vx;
        s.projVy = st.vy;

        projectileRig.projectileGroup.position.set(s.projX, s.projY, 0);
        _vecA.set(s.projVx, s.projVy, 0);
        const spd = _vecA.length();
        projectileRig.velocityArrow.position.set(s.projX, s.projY, 0);
        if (spd > 0.01) {
          projectileRig.velocityArrow.setDirection(_vecA.normalize());
          projectileRig.velocityArrow.setLength(Math.max(0.5, spd * 0.14), 0.5, 0.24);
        }

        if (s.elapsedTime >= metrics.timeToPeak && !projectileRig.peakMarker.visible) {
          projectileRig.peakMarker.position.set(
            metrics.vx0 * metrics.timeToPeak,
            metrics.maxHeight,
            0
          );
          projectileRig.peakMarker.visible = true;
        }

        if (projectileRig.trailCount < 399) {
          const idx = projectileRig.trailCount * 3;
          projectileRig.trailBuffer[idx] = st.x;
          projectileRig.trailBuffer[idx + 1] = Math.max(0.1, st.y);
          projectileRig.trailBuffer[idx + 2] = 0;
          projectileRig.trailCount += 1;
          const tAttr = projectileRig.trailLine.geometry.getAttribute(
            'position'
          ) as THREE.BufferAttribute;
          tAttr.needsUpdate = true;
          projectileRig.trailLine.geometry.setDrawRange(0, projectileRig.trailCount);
        }
      } else if (currMode === 'bouncing_ball' && playing && !s.ballAtRest) {
        const simDt = dt * speed;
        if (s.squashTimer > 0) {
          s.squashTimer = Math.max(0, s.squashTimer - dt);
        }
        const subSteps = 4;
        const subDt = simDt / subSteps;
        for (let i = 0; i < subSteps; i++) {
          const res = bouncingBallStep(
            s.ballHeight,
            s.ballVy,
            bParams.restitution,
            bParams.gravity,
            subDt,
            1.0
          );
          s.ballHeight = res.height;
          s.ballVy = res.vy;

          if (res.bounced) {
            s.bounceCount += 1;
            s.lastEnergyLossJ = res.energyLossJ;
            s.lastEnergyLossPct = res.energyLossPct;
            s.currentPeakHeight = calculateNextBounceHeight(
              s.currentPeakHeight,
              bParams.restitution
            );
            s.squashTimer = 0.09;
          } else if (s.ballHeight === 0 && s.ballVy === 0) {
            s.ballAtRest = true;
            emitAutoStop('rest');
            break;
          }
        }
        s.elapsedTime += simDt;
        updateBallVisuals(s.ballHeight, s.ballVy, s.squashTimer);

        if (ballRig.trailCount < 319) {
          const idx = ballRig.trailCount * 3;
          ballRig.trailBuffer[idx] = 0;
          ballRig.trailBuffer[idx + 1] = s.ballHeight + 0.58;
          ballRig.trailBuffer[idx + 2] = 0;
          ballRig.trailCount += 1;
          const tAttr = ballRig.trailLine.geometry.getAttribute(
            'position'
          ) as THREE.BufferAttribute;
          tAttr.needsUpdate = true;
          ballRig.trailLine.geometry.setDrawRange(0, ballRig.trailCount);
        }
      }

      if (currMode !== 'menu' && playing) {
        telemetryAccum += dt;
        if (telemetryAccum >= 0.05 || s.projLanded || s.ballAtRest) {
          telemetryAccum = 0;
          emitCurrentTelemetry();
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
        }
      });
      Object.values(materials).forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTex.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // React to mode changes cleanly without re-creating the WebGL context
  useEffect(() => {
    const actions = rigActionsRef.current;
    if (!actions) return;
    actions.applyModeVisibility(mode);
    actions.resetCurrentExperiment();
    actions.triggerCameraPreset('default');
  }, [mode]);

  // React to explicit reset signal or idle parameter adjustments
  useEffect(() => {
    rigActionsRef.current?.resetCurrentExperiment();
  }, [resetSignal]);

  // Update preview apparatus live when parameters change while paused at t=0
  useEffect(() => {
    const actions = rigActionsRef.current;
    if (!actions) return;
    if (!isPlaying && simRef.current.elapsedTime === 0) {
      actions.resetCurrentExperiment();
    }
  }, [
    isPlaying,
    pendulumParams.lengthM,
    pendulumParams.initialAngleDeg,
    projectileParams.initialVelocity,
    projectileParams.launchAngleDeg,
    bouncingBallParams.initialHeight,
  ]);

  // React to camera preset clicks
  useEffect(() => {
    if (cameraPresetSignal > 0) {
      rigActionsRef.current?.triggerCameraPreset(cameraPreset);
    }
  }, [cameraPreset, cameraPresetSignal]);

  return (
    <div className="relative w-full h-full bg-slate-900 rounded-xl overflow-hidden border border-slate-800">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900 text-slate-100 p-6 text-center">
          <p className="text-base font-semibold">3D WebGL Context Interrupted</p>
          <p className="text-sm text-slate-400 mt-1">
            Graphics context is recovering automatically. Please wait or reload the page.
          </p>
        </div>
      )}
    </div>
  );
}

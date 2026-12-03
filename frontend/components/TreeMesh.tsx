import React, { useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { COLORS, TREE_CONFIG } from '../constants';
import { PhotoData } from '../types';
import { getMemorySlot } from '../utils/math';
import { markStartup, measureStartup } from '../utils/startup';
import { getLeafMaterialProfile, type LeafDetail } from '../utils/performance';
import type { LeafBenchmarkMode } from '../utils/performanceDiagnostics';
import {
  getEconomyFoliageExperimentConfig,
  getHollowShellFoliageSample,
  getStratifiedFoliageSample,
  type EconomyFoliageExperiment,
} from '../utils/economyFoliage';

const memoryCenters = Array.from({ length: 6 }, (_, index) => {
  const slot = getMemorySlot(index);
  return new THREE.Vector3(slot.position[0], slot.position[1] - 1.25, slot.position[2]);
});

// Diagnostic-only multiplier: slightly lifts the instance colors without changing
// texture, geometry, lights or the production material. Values are linear RGB.
const LAMBERT_COLOR_RESPONSE = new THREE.Color().setRGB(1.06, 1.12, 1.06);

type AmbientLeafApproximation = 'normal-fill' | 'environment-diffuse';

const AMBIENT_LEAF_SHADER = {
  'normal-fill': /* glsl */ `
    vec3 leafWorldNormal = normalize( inverseTransformDirection( geometryNormal, viewMatrix ) );
    float leafSkyWeight = smoothstep( -0.35, 0.8, leafWorldNormal.y );
    vec3 leafAmbientFill = mix(
      vec3( 0.025, 0.042, 0.027 ),
      vec3( 0.082, 0.125, 0.078 ),
      leafSkyWeight
    );
    reflectedLight.indirectDiffuse += diffuseColor.rgb * leafAmbientFill;
  `,
  'environment-diffuse': /* glsl */ `
    vec3 leafWorldNormal = normalize( inverseTransformDirection( geometryNormal, viewMatrix ) );
    float leafVertical = leafWorldNormal.y;
    float leafQuadratic = 3.0 * leafVertical * leafVertical - 1.0;
    float leafWarmKey = max(
      dot( leafWorldNormal, normalize( vec3( 0.38, 0.72, 0.58 ) ) ),
      0.0
    );
    vec3 leafEnvironmentDiffuse =
      vec3( 0.052, 0.078, 0.055 ) +
      vec3( 0.026, 0.040, 0.036 ) * leafVertical +
      vec3( -0.008, -0.010, -0.006 ) * leafQuadratic +
      vec3( 0.022, 0.017, 0.009 ) * leafWarmKey * leafWarmKey;
    reflectedLight.indirectDiffuse += diffuseColor.rgb * max( leafEnvironmentDiffuse, vec3( 0.018 ) );
  `,
} as const;

const AmbientLambertLeafMaterial: React.FC<{
  approximation: AmbientLeafApproximation;
  map: THREE.Texture;
  side: THREE.Side;
}> = ({ approximation, map, side }) => {
  const material = useMemo(() => {
    const nextMaterial = new THREE.MeshLambertMaterial({ map, side });
    nextMaterial.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\n${AMBIENT_LEAF_SHADER[approximation]}`,
      );
    };
    nextMaterial.customProgramCacheKey = () => `ambient-leaf-${approximation}-v1`;
    return nextMaterial;
  }, [approximation, map, side]);

  useEffect(() => () => material.dispose(), [material]);

  return <primitive object={material} attach="material" />;
};

const seededRandom = (seed: number) => () => {
  seed |= 0;
  seed = seed + 0x6D2B79F5 | 0;
  let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
  value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value;
  return ((value ^ value >>> 14) >>> 0) / 4294967296;
};

const getLeafTexture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Fill with white so vertex colors show through perfectly
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);

    // Dark green for veins with lower opacity
    ctx.strokeStyle = 'rgba(15, 120, 50, 0.35)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const centerX = 128;
    const centerY = 128;
    const size = 220; // ~85% of 256

    // Central vein - from top to bottom
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - size/2);
    ctx.lineTo(centerX, centerY + size/2);
    ctx.stroke();

    // Side veins - pointing downwards (towards the base)
    ctx.lineWidth = 4;
    const numVeins = 5;
    for (let i = 0; i < numVeins; i++) {
      const y = (centerY - size/2 + 30) + i * (size / (numVeins + 1));
      const spread = 60 + i * 10;
      const drop = 35;
      // Left
      ctx.beginPath();
      ctx.moveTo(centerX, y);
      ctx.lineTo(centerX - spread, y + drop);
      ctx.stroke();
      // Right
      ctx.beginPath();
      ctx.moveTo(centerX, y);
      ctx.lineTo(centerX + spread, y + drop);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
};

interface TreeMeshProps {
  isExploded?: boolean;
  photos?: PhotoData[];
  particleCount?: number;
  leafDetail?: LeafDetail;
  animationsEnabled?: boolean;
  benchmarkMode?: LeafBenchmarkMode;
  economyFoliageExperiment?: EconomyFoliageExperiment;
}

const TreeMesh: React.FC<TreeMeshProps> = ({
  isExploded = false,
  photos = [],
  particleCount = TREE_CONFIG.PARTICLE_COUNT,
  leafDetail = 'full',
  animationsEnabled = true,
  benchmarkMode = 'original',
  economyFoliageExperiment = 'eco-0',
}) => {
  const innerMeshRef = useRef<THREE.InstancedMesh>(null);
  const outerMeshRef = useRef<THREE.InstancedMesh>(null);
  const explodeProgress = useRef(0);

  const leafTexture = useMemo(() => getLeafTexture(), []);
  useEffect(() => () => leafTexture.dispose(), [leafTexture]);

  const economyExperiment = getEconomyFoliageExperimentConfig(economyFoliageExperiment);
  const effectiveParticleCount = Math.round(particleCount * economyExperiment.densityScale);

  const leafGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const leafWidth = leafDetail === 'flat' && economyExperiment.branchLeafShape ? 0.9 : 0.8;
    const upperControlY = leafDetail === 'flat' && economyExperiment.branchLeafShape ? 0.78 : 0.8;
    const lowerControlY = leafDetail === 'flat' && economyExperiment.branchLeafShape ? -0.38 : -0.4;
    // Define a stylized leaf shape (pointy at both ends, wider in the middle)
    shape.moveTo(0, 1.6); // Top tip
    shape.bezierCurveTo(leafWidth, upperControlY, leafWidth, lowerControlY, 0, -1.2); // Right side
    shape.bezierCurveTo(-leafWidth, lowerControlY, -leafWidth, upperControlY, 0, 1.6); // Left side

    const geo = leafDetail === 'flat'
      ? new THREE.ShapeGeometry(shape, 6)
      : new THREE.ExtrudeGeometry(shape, {
          depth: 0.2,
          bevelEnabled: true,
          bevelSegments: leafDetail === 'reduced' ? 1 : 3,
          curveSegments: leafDetail === 'reduced' ? 8 : 12,
          steps: 1,
          bevelSize: 0.1,
          bevelThickness: 0.05,
        });
    geo.center();

    // Normalize UVs for the front/back faces to fit the texture perfectly
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const min = new THREE.Vector2(Infinity, Infinity);
    const max = new THREE.Vector2(-Infinity, -Infinity);

    for (let i = 0; i < pos.count; i++) {
      min.x = Math.min(min.x, pos.getX(i));
      min.y = Math.min(min.y, pos.getY(i));
      max.x = Math.max(max.x, pos.getX(i));
      max.y = Math.max(max.y, pos.getY(i));
    }

    const range = new THREE.Vector2().subVectors(max, min);
    for (let i = 0; i < uv.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      // Map X/Y positions to 0-1 UV range
      uv.setXY(i, (x - min.x) / range.x, (y - min.y) / range.y);
    }
    uv.needsUpdate = true;

    return geo;
  }, [economyExperiment.branchLeafShape, leafDetail]);
  useEffect(() => () => leafGeometry.dispose(), [leafGeometry]);
  const leafMaterial = getLeafMaterialProfile(leafDetail);
  const isLambertBenchmark = ['lambert', 'lambert-front-side', 'lambert-emissive', 'lambert-color'].includes(benchmarkMode);
  const ambientApproximation = benchmarkMode === 'lambert-normal-ambient'
    ? 'normal-fill'
    : benchmarkMode === 'lambert-environment-diffuse'
      ? 'environment-diffuse'
      : null;

  // Generate particles for the tree body
  const { innerParticles, outerParticles } = useMemo(() => {
    markStartup('geometry_start');
    const inner = [];
    const outer = [];
    const random = seededRandom(0x25122026);

    for (let i = 0; i < effectiveParticleCount; i++) {
      let x = 0, y = 0, z = 0, yNorm = 0, r = 0, rMax = 0;
      let shellOuterLayer = false;
      let attempts = 0;
      let collides = true;

      while (collides && attempts < 10) {
        const shellSample = economyExperiment.hollowShell
          ? getHollowShellFoliageSample(i, attempts, effectiveParticleCount, economyExperiment.coverageRefinement, economyExperiment.shellProfile)
          : null;
        shellOuterLayer = shellSample?.outerLayer ?? false;
        if (shellSample) {
          // Preserve the original seeded sequence for wobble, color and scale.
          // CASCA replaces only the three position samples at this point.
          random();
          random();
          random();
        }
        const stratified = economyExperiment.stratifiedDistribution
          ? getStratifiedFoliageSample(i, attempts, effectiveParticleCount)
          : null;
        const rawRandom = shellSample?.heightUnit ?? stratified?.heightUnit ?? random();
        // Higher exponent (1.5) biases more particles towards the bottom (yNorm near 0)
        yNorm = Math.pow(rawRandom, 1.5);

        y = (yNorm * TREE_CONFIG.HEIGHT) - (TREE_CONFIG.HEIGHT / 2);
        rMax = TREE_CONFIG.RADIUS_BOTTOM * (1 - yNorm);

        r = shellSample
          ? shellSample.radialFraction * rMax
          : Math.sqrt(random()) * rMax;
        const theta = shellSample?.angle ?? stratified?.angle ?? random() * Math.PI * 2;

        x = r * Math.cos(theta);
        z = r * Math.sin(theta);

        collides = false;
        for (const center of memoryCenters) {
          const dx = x - center.x;
          const dy = y - center.y;
          const dz = z - center.z;
          const distSq = dx*dx + dy*dy + dz*dz;
          if (distSq < TREE_CONFIG.COLLISION_RADIUS ** 2) {
            collides = true;
            break;
          }
        }
        attempts++;
      }

      if (collides) continue;

      // Determine if it's an outer particle (heart) or inner (simple shape)
      // Thicker heart layer at the bottom (up to 25% of radius) tapering to 15% at the top
      const outerThreshold = 0.85 - (1 - yNorm) * 0.1;
      const isOuter = economyExperiment.hollowShell
        ? shellOuterLayer
        : r > rMax * outerThreshold;

      // Calculate orientation
      const posVec = new THREE.Vector3(x, y, z);
      const apex = new THREE.Vector3(0, TREE_CONFIG.HEIGHT / 2, 0);
      const tangent = new THREE.Vector3().subVectors(apex, posVec).normalize();
      const horizontalTangent = new THREE.Vector3(-z, 0, x).normalize();
      const normal = new THREE.Vector3().crossVectors(horizontalTangent, tangent).normalize();

      const matrix = new THREE.Matrix4().makeBasis(horizontalTangent, tangent, normal);
      const quaternion = new THREE.Quaternion().setFromRotationMatrix(matrix);

      // Random wobble to make it look "raw" and natural
      // Randomness decreases as we go up the tree (yNorm: 0 at bottom, 1 at top)
      const wobbleFactor = 0.6 * (1 - yNorm * 0.85);
      const wobble = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          (random() * 1.2 - 0.1) * wobbleFactor,
          (random() - 0.5) * wobbleFactor,
          (random() - 0.5) * wobbleFactor
        )
      );
      quaternion.multiply(wobble);
      if (economyExperiment.branchOrientation) {
        const layerDirection = Math.floor(yNorm * 12) % 2 === 0 ? 1 : -1;
        quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(
          -0.08 * (1 - yNorm),
          layerDirection * 0.11,
          (random() - 0.5) * 0.14,
        )));
      }
      if (economyExperiment.coverageRefinement) {
        const layerDirection = Math.floor(yNorm * 14) % 2 === 0 ? 1 : -1;
        quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(
          -0.06 * (1 - yNorm),
          layerDirection * 0.085,
          (i % 5 - 2) * 0.018,
        )));
      }

      const explodeDir = new THREE.Vector3(x, y, z).normalize().multiplyScalar(10 + random() * 20);
      const color = new THREE.Color().lerpColors(
        new THREE.Color(COLORS.TREE_BOTTOM),
        new THREE.Color(COLORS.TREE_TOP),
        yNorm
      );

      // Add random color variation for leaf particles
      if (isOuter) {
        const hueShift = (random() - 0.5) * 0.05;
        const saturationShift = (random() - 0.5) * 0.1;
        const lightnessShift = (random() - 0.5) * 0.1;

        const hsl = { h: 0, s: 0, l: 0 };
        color.getHSL(hsl);
        color.setHSL(
          THREE.MathUtils.clamp(hsl.h + hueShift, 0, 1),
          THREE.MathUtils.clamp(hsl.s + saturationShift, 0, 1),
          THREE.MathUtils.clamp(hsl.l + lightnessShift, 0, 1)
        );
      }

      if (economyExperiment.layeredVariation) {
        const layerWave = Math.sin(yNorm * Math.PI * 10);
        const hsl = { h: 0, s: 0, l: 0 };
        color.getHSL(hsl);
        color.setHSL(
          THREE.MathUtils.clamp(hsl.h + layerWave * 0.006, 0, 1),
          THREE.MathUtils.clamp(hsl.s + layerWave * 0.018, 0, 1),
          THREE.MathUtils.clamp(hsl.l + layerWave * 0.022, 0, 1),
        );
      }

      const heightScale = 1.0 - (yNorm * 0.4);
      const scaleVariation = economyExperiment.layeredVariation
        ? 0.94 + Math.sin(yNorm * Math.PI * 8 + r) * 0.06
        : 1;
      const particleData = {
        position: [x, y, z],
        quaternion: [quaternion.x, quaternion.y, quaternion.z, quaternion.w],
        scale: (random() * 0.5 + 0.5) * heightScale ** 2 * scaleVariation,
        thickness: 0.2 + random() * 0.05, // Thinner leaves
        color,
        explodeDir: [explodeDir.x, explodeDir.y, explodeDir.z]
      };

      if (isOuter) {
        outer.push(particleData);
      } else {
        inner.push(particleData);
      }
    }
    markStartup('geometry_ready');
    measureStartup('tree-geometry', 'geometry_start', 'geometry_ready');
    return { innerParticles: inner, outerParticles: outer };
  }, [economyExperiment.branchOrientation, economyExperiment.coverageRefinement, economyExperiment.hollowShell, economyExperiment.layeredVariation, economyExperiment.shellProfile, economyExperiment.stratifiedDistribution, effectiveParticleCount]);

  useFrame((state, delta) => {
    const updateMesh = (mesh: THREE.InstancedMesh | null, particles: any[]) => {
      if (!mesh) return;

      // Base rotation
      mesh.rotation.y = animationsEnabled ? Math.sin(state.clock.elapsedTime * 0.15) * 0.03 : 0;

      const targetProgress = isExploded ? 1 : 0;
      const lerpFactor = isExploded ? 0.05 : 0.12;
      const nextProgress = THREE.MathUtils.lerp(explodeProgress.current, targetProgress, lerpFactor);

      // Only update instance matrices if we are exploding/imploding
      // or if we are currently exploded (to handle the extra rotation)
      const isTransitioning = Math.abs(nextProgress - explodeProgress.current) > 0.0001;
      const needsUpdate = isTransitioning || isExploded || (explodeProgress.current > 0.001);

      explodeProgress.current = nextProgress;

      if (!needsUpdate) return;

      const tempObject = new THREE.Object3D();
      const tempQuat = new THREE.Quaternion();

      particles.forEach((p, i) => {
        const ex = p.explodeDir as number[];
        const pos = p.position as number[];
        const q = p.quaternion as number[];

        tempObject.position.set(
          pos[0] + ex[0] * explodeProgress.current,
          pos[1] + ex[1] * explodeProgress.current,
          pos[2] + ex[2] * explodeProgress.current
        );

        tempQuat.set(q[0], q[1], q[2], q[3]);
        if (isExploded) {
          const extraRot = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(
              state.clock.elapsedTime * explodeProgress.current,
              state.clock.elapsedTime * explodeProgress.current,
              0
            )
          );
          tempQuat.multiply(extraRot);
        }
        tempObject.quaternion.copy(tempQuat);

        const baseScale = p.scale as number * TREE_CONFIG.PARTICLE_SIZE;
        // Make outer hearts 1.5x larger than inner particles
        const isOuterParticle = particles === outerParticles;
        const scale = (baseScale * (isOuterParticle ? 1.5 : 1.0)) * (1 - explodeProgress.current * 0.5);
        const thickness = (p.thickness || 1.0) * scale;

        tempObject.scale.set(scale, scale, thickness);
        tempObject.updateMatrix();
        mesh.setMatrixAt(i, tempObject.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };

    updateMesh(innerMeshRef.current, innerParticles);
    updateMesh(outerMeshRef.current, outerParticles);
  });

  useLayoutEffect(() => {
    const setupMesh = (mesh: THREE.InstancedMesh | null, particles: any[]) => {
      if (!mesh) return;
      const tempObject = new THREE.Object3D();

      particles.forEach((p, i) => {
        tempObject.position.set(p.position[0] as number, p.position[1] as number, p.position[2] as number);
        const q = p.quaternion as number[];
        tempObject.quaternion.set(q[0], q[1], q[2], q[3]);

        const baseScale = p.scale as number * TREE_CONFIG.PARTICLE_SIZE;
        const isOuterParticle = particles === outerParticles;
        const scale = baseScale * (isOuterParticle ? 1.5 : 1.0);
        const thickness = (p.thickness || 1.0) * scale;

        tempObject.scale.set(scale, scale, thickness);
        tempObject.updateMatrix();

        mesh.setMatrixAt(i, tempObject.matrix);
        mesh.setColorAt(i, p.color as THREE.Color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingBox();
      mesh.computeBoundingSphere();
    };

    setupMesh(innerMeshRef.current, innerParticles);
    setupMesh(outerMeshRef.current, outerParticles);
  }, [innerParticles, outerParticles]);

  return (
    <group>
      {/* Inner filling with simple shapes */}
      <instancedMesh ref={innerMeshRef} args={[undefined, undefined, innerParticles.length]}>
        <tetrahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={0.8} metalness={0.1} />
      </instancedMesh>

      {/* Outer layers with leaf shapes */}
      <instancedMesh ref={outerMeshRef} args={[leafGeometry, undefined, outerParticles.length]}>
        {benchmarkMode === 'opaque' && <meshBasicMaterial key={benchmarkMode} color="#2d7f43" side={THREE.FrontSide} />}
        {benchmarkMode === 'unlit-textured' && <meshBasicMaterial key={benchmarkMode} map={leafTexture} side={leafDetail === 'full' ? THREE.FrontSide : THREE.DoubleSide} />}
        {isLambertBenchmark && <meshLambertMaterial
          key={benchmarkMode}
          map={leafTexture}
          color={benchmarkMode === 'lambert-color' ? LAMBERT_COLOR_RESPONSE : '#ffffff'}
          emissive={benchmarkMode === 'lambert-emissive' ? leafMaterial.emissive : '#000000'}
          emissiveIntensity={benchmarkMode === 'lambert-emissive' ? leafMaterial.emissiveIntensity : 0}
          side={benchmarkMode === 'lambert-front-side' || leafDetail === 'full' ? THREE.FrontSide : THREE.DoubleSide}
        />}
        {ambientApproximation && <AmbientLambertLeafMaterial
          key={benchmarkMode}
          approximation={ambientApproximation}
          map={leafTexture}
          side={leafDetail === 'full' ? THREE.FrontSide : THREE.DoubleSide}
        />}
        {!['opaque', 'unlit-textured', 'lambert', 'lambert-front-side', 'lambert-emissive', 'lambert-color', 'lambert-normal-ambient', 'lambert-environment-diffuse'].includes(benchmarkMode) && <meshStandardMaterial key={benchmarkMode}
              map={benchmarkMode === 'no-texture' ? null : leafTexture}
              roughness={leafMaterial.roughness}
              metalness={leafMaterial.metalness}
              emissive={leafMaterial.emissive}
              emissiveIntensity={leafMaterial.emissiveIntensity}
              side={benchmarkMode === 'front-side' || leafDetail === 'full' ? THREE.FrontSide : THREE.DoubleSide}
              depthWrite={benchmarkMode !== 'no-depth-write'}
            />}
      </instancedMesh>
    </group>
  );
};

export default TreeMesh;

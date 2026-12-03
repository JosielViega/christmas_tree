import * as THREE from 'three';
import type { LeafDetail } from './performance.ts';

export type BalancedLeafGeometryExperiment = 'geo-124' | 'geo-96' | 'geo-80' | 'geo-64';

const REDUCED_CURVE_SEGMENTS: Record<BalancedLeafGeometryExperiment, number> = {
  'geo-124': 8,
  'geo-96': 6,
  'geo-80': 5,
  'geo-64': 4,
};

export const BALANCED_LEAF_TRIANGLES: Record<BalancedLeafGeometryExperiment, number> = {
  'geo-124': 124,
  'geo-96': 92,
  'geo-80': 76,
  'geo-64': 60,
};

export const createLeafGeometry = (
  leafDetail: LeafDetail,
  branchLeafShape: boolean,
  experiment: BalancedLeafGeometryExperiment,
): THREE.BufferGeometry => {
  const shape = new THREE.Shape();
  const leafWidth = leafDetail === 'flat' && branchLeafShape ? 0.9 : 0.8;
  const upperControlY = leafDetail === 'flat' && branchLeafShape ? 0.78 : 0.8;
  const lowerControlY = leafDetail === 'flat' && branchLeafShape ? -0.38 : -0.4;
  shape.moveTo(0, 1.6);
  shape.bezierCurveTo(leafWidth, upperControlY, leafWidth, lowerControlY, 0, -1.2);
  shape.bezierCurveTo(-leafWidth, lowerControlY, -leafWidth, upperControlY, 0, 1.6);

  const geometry = leafDetail === 'flat'
    ? new THREE.ShapeGeometry(shape, 6)
    : new THREE.ExtrudeGeometry(shape, {
        depth: 0.2,
        bevelEnabled: true,
        bevelSegments: leafDetail === 'reduced' ? 1 : 3,
        curveSegments: leafDetail === 'reduced' ? REDUCED_CURVE_SEGMENTS[experiment] : 12,
        steps: 1,
        bevelSize: 0.1,
        bevelThickness: 0.05,
      });
  geometry.center();

  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const min = new THREE.Vector2(Infinity, Infinity);
  const max = new THREE.Vector2(-Infinity, -Infinity);
  for (let index = 0; index < position.count; index++) {
    min.x = Math.min(min.x, position.getX(index));
    min.y = Math.min(min.y, position.getY(index));
    max.x = Math.max(max.x, position.getX(index));
    max.y = Math.max(max.y, position.getY(index));
  }

  const range = new THREE.Vector2().subVectors(max, min);
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(
      index,
      (position.getX(index) - min.x) / range.x,
      (position.getY(index) - min.y) / range.y,
    );
  }
  uv.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
};

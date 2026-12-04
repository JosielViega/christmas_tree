import * as THREE from 'three';

export interface FoliageInstanceParticle {
  position: number[];
  quaternion: number[];
  scale: number;
  thickness?: number;
  color: THREE.Color;
}

export const initializeFoliageInstances = (
  mesh: THREE.InstancedMesh,
  particles: readonly FoliageInstanceParticle[],
  particleSize: number,
  scaleMultiplier: number,
): void => {
  const capacity = mesh.instanceMatrix.count;
  if (particles.length > capacity) {
    throw new RangeError(`InstancedMesh capacity ${capacity} is smaller than ${particles.length} foliage particles.`);
  }

  const transform = new THREE.Object3D();
  particles.forEach((particle, index) => {
    transform.position.set(particle.position[0], particle.position[1], particle.position[2]);
    transform.quaternion.set(
      particle.quaternion[0],
      particle.quaternion[1],
      particle.quaternion[2],
      particle.quaternion[3],
    );

    const scale = particle.scale * particleSize * scaleMultiplier;
    transform.scale.set(scale, scale, (particle.thickness ?? 1) * scale);
    transform.updateMatrix();

    mesh.setMatrixAt(index, transform.matrix);
    mesh.setColorAt(index, particle.color);
  });

  mesh.count = particles.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
};

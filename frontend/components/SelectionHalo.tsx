import React, { useRef } from 'react';
import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface SelectionHaloProps {
  radius: number;
  position?: [number, number, number];
  animated?: boolean;
  intensity?: number;
}

const SelectionHalo: React.FC<SelectionHaloProps> = ({ radius, position = [0, 0, 0], animated = true, intensity = 1 }) => {
  const group = useRef<THREE.Group>(null);
  const outerMaterial = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!group.current || !outerMaterial.current || !animated) return;
    const pulse = (Math.sin(clock.elapsedTime * 2.2) + 1) * 0.5;
    group.current.scale.setScalar(1 + pulse * 0.045);
    outerMaterial.current.opacity = (0.28 + pulse * 0.14) * intensity;
  });

  return (
    <Billboard position={position} follow>
      <group ref={group}>
        <mesh renderOrder={80} raycast={() => null}>
          <ringGeometry args={[radius * 0.88, radius, 48]} />
          <meshBasicMaterial
            color="#fff1a1"
            transparent
            opacity={0.62 * intensity}
            depthTest={false}
            depthWrite={false}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
        <mesh renderOrder={79} raycast={() => null}>
          <ringGeometry args={[radius, radius * 1.22, 48]} />
          <meshBasicMaterial
            ref={outerMaterial}
            color="#e7b84b"
            transparent
            opacity={0.34 * intensity}
            depthTest={false}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
        <pointLight color="#fff1a1" intensity={0.42 * intensity} distance={3.4} decay={2} />
      </group>
    </Billboard>
  );
};

export default SelectionHalo;

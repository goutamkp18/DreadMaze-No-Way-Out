import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getPalaceTextures } from '../environment/proceduralTextures';

export interface GhostRigRefs {
  root: THREE.Group | null;
  torso: THREE.Group | null;
  head: THREE.Group | null;
  leftArm: THREE.Group | null;
  rightArm: THREE.Group | null;
  leftLeg: THREE.Group | null;
  rightLeg: THREE.Group | null;
}

interface GhostCharacterMeshProps {
  spawnPos: [number, number, number];
  isChasing: boolean;
  isStunned: boolean;
  registerRig: (rig: GhostRigRefs) => void;
}

/**
 * Detailed articulated humanoid character model for Rajkumari Chhaya
 * wearing worn traditional royal Indian attire, tattered pallu shawl,
 * tarnished jewelry, and disturbing ashen facial features.
 */
export const GhostCharacterMesh: React.FC<GhostCharacterMeshProps> = ({
  spawnPos,
  isChasing,
  isStunned,
  registerRig,
}) => {
  const textures = useMemo(() => getPalaceTextures(), []);
  const rig = useMemo<GhostRigRefs>(
    () => ({
      root: null,
      torso: null,
      head: null,
      leftArm: null,
      rightArm: null,
      leftLeg: null,
      rightLeg: null,
    }),
    []
  );

  const skinColor = isStunned ? '#6f7c8c' : '#8d877f'; // Pale ashen corpse skin
  const sareeColor = isStunned ? '#344152' : isChasing ? '#650810' : '#4a1b20';
  const shawlColor = '#544e43';

  return (
    <group
      ref={(el) => {
        rig.root = el;
        registerRig(rig);
      }}
      position={spawnPos}
    >
      {/* Articulated Legs & Lower Tattered Ghagra Skirt */}
      <group
        ref={(el) => {
          rig.leftLeg = el;
        }}
        position={[-0.12, 0.82, 0]}
      >
        <mesh position={[0, -0.38, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.055, 0.76, 8]} />
          <meshStandardMaterial color={skinColor} roughness={0.85} />
        </mesh>
        {/* Anklet / Ghungroo */}
        <mesh position={[0, -0.7, 0]}>
          <torusGeometry args={[0.065, 0.015, 6, 12]} />
          <meshStandardMaterial color="#b89b65" metalness={0.65} roughness={0.4} />
        </mesh>
      </group>

      <group
        ref={(el) => {
          rig.rightLeg = el;
        }}
        position={[0.12, 0.82, 0]}
      >
        <mesh position={[0, -0.38, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.055, 0.76, 8]} />
          <meshStandardMaterial color={skinColor} roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.7, 0]}>
          <torusGeometry args={[0.065, 0.015, 6, 12]} />
          <meshStandardMaterial color="#b89b65" metalness={0.65} roughness={0.4} />
        </mesh>
      </group>

      {/* Worn Traditional Pleated Ghagra / Saree Lower Drape */}
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.36, 0.88, 12, 1, true]} />
        <meshStandardMaterial
          map={textures.carpetMap}
          color={sareeColor}
          roughness={0.94}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Tarnished Antique Gold Saree Border */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.35, 0.37, 0.08, 12, 1, true]} />
        <meshStandardMaterial color="#8f7545" roughness={0.7} metalness={0.4} side={THREE.DoubleSide} />
      </mesh>

      {/* Upper Torso Group (leans forward during CHASE) */}
      <group
        ref={(el) => {
          rig.torso = el;
        }}
        position={[0, 0.92, 0]}
      >
        {/* Choli / Upper Blouse & Ribbed Torso */}
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.14, 0.48, 10]} />
          <meshStandardMaterial map={textures.fabricMap} color={sareeColor} roughness={0.92} />
        </mesh>

        {/* Tattered Diagonal Saree Pallu Shawl */}
        <mesh position={[0.02, 0.28, 0.02]} rotation={[0.1, 0.15, -0.45]} castShadow>
          <boxGeometry args={[0.14, 0.56, 0.26]} />
          <meshStandardMaterial map={textures.fabricMap} color={shawlColor} roughness={0.95} />
        </mesh>

        {/* Neck */}
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.055, 0.065, 0.14, 8]} />
          <meshStandardMaterial color={skinColor} roughness={0.85} />
        </mesh>

        {/* Articulated Left Arm + Clawed Hand */}
        <group
          ref={(el) => {
            rig.leftArm = el;
          }}
          position={[-0.22, 0.46, 0]}
        >
          <mesh position={[0, -0.24, 0]} castShadow>
            <cylinderGeometry args={[0.048, 0.036, 0.52, 8]} />
            <meshStandardMaterial color={skinColor} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.52, 0.03]}>
            <boxGeometry args={[0.06, 0.11, 0.06]} />
            <meshStandardMaterial color="#5e5750" roughness={0.9} />
          </mesh>
          {/* Antique Bangles */}
          <mesh position={[0, -0.42, 0]}>
            <torusGeometry args={[0.044, 0.01, 6, 10]} />
            <meshStandardMaterial color="#b89b65" metalness={0.6} roughness={0.45} />
          </mesh>
        </group>

        {/* Articulated Right Arm + Clawed Hand */}
        <group
          ref={(el) => {
            rig.rightArm = el;
          }}
          position={[0.22, 0.46, 0]}
        >
          <mesh position={[0, -0.24, 0]} castShadow>
            <cylinderGeometry args={[0.048, 0.036, 0.52, 8]} />
            <meshStandardMaterial color={skinColor} roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.52, 0.03]}>
            <boxGeometry args={[0.06, 0.11, 0.06]} />
            <meshStandardMaterial color="#5e5750" roughness={0.9} />
          </mesh>
          <mesh position={[0, -0.42, 0]}>
            <torusGeometry args={[0.044, 0.01, 6, 10]} />
            <meshStandardMaterial color="#b89b65" metalness={0.6} roughness={0.45} />
          </mesh>
        </group>

        {/* Articulated Head & Disturbing Facial Appearance */}
        <group
          ref={(el) => {
            rig.head = el;
          }}
          position={[0, 0.72, 0.02]}
        >
          {/* Gaunt Cranium */}
          <mesh castShadow>
            <sphereGeometry args={[0.145, 14, 14]} />
            <meshStandardMaterial color={skinColor} roughness={0.82} />
          </mesh>

          {/* Messy Long Dark Hair Mass & Side Strands */}
          <mesh position={[0, 0.04, -0.05]} castShadow>
            <sphereGeometry args={[0.155, 12, 12]} />
            <meshStandardMaterial color="#161417" roughness={0.96} />
          </mesh>
          <mesh position={[-0.12, -0.14, 0.03]}>
            <boxGeometry args={[0.06, 0.34, 0.1]} />
            <meshStandardMaterial color="#161417" roughness={0.96} />
          </mesh>
          <mesh position={[0.12, -0.14, 0.03]}>
            <boxGeometry args={[0.06, 0.34, 0.1]} />
            <meshStandardMaterial color="#161417" roughness={0.96} />
          </mesh>

          {/* Sunken Dark Eye Sockets */}
          <mesh position={[-0.052, 0.02, 0.125]}>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial color="#12090c" roughness={0.9} />
          </mesh>
          <mesh position={[0.052, 0.02, 0.125]}>
            <sphereGeometry args={[0.028, 8, 8]} />
            <meshStandardMaterial color="#12090c" roughness={0.9} />
          </mesh>

          {/* Eerie Pinpoint Pupils (visible in low light without cartoon neon glow) */}
          <mesh position={[-0.052, 0.022, 0.145]}>
            <sphereGeometry args={[0.011, 6, 6]} />
            <meshBasicMaterial color={isChasing ? '#d92638' : '#d6cdb8'} />
          </mesh>
          <mesh position={[0.052, 0.022, 0.145]}>
            <sphereGeometry args={[0.011, 6, 6]} />
            <meshBasicMaterial color={isChasing ? '#d92638' : '#d6cdb8'} />
          </mesh>

          {/* Hollowed Dark Jaw / Scowl */}
          <mesh position={[0, -0.065, 0.128]}>
            <boxGeometry args={[0.072, 0.038, 0.025]} />
            <meshStandardMaterial color="#1f0b0e" roughness={0.95} />
          </mesh>

          {/* Tarnished Royal Maang-Tikka & Broken Crown */}
          <mesh position={[0, 0.14, 0.02]}>
            <cylinderGeometry args={[0.08, 0.11, 0.06, 6]} />
            <meshStandardMaterial color="#b89b65" metalness={0.6} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.075, 0.142]}>
            <sphereGeometry args={[0.016, 6, 6]} />
            <meshStandardMaterial color="#a11220" roughness={0.4} />
          </mesh>
        </group>
      </group>

      {/* Subtle cold supernatural aura so ghost remains clearly visible even without flashlight */}
      <pointLight
        color={isChasing ? '#a11220' : '#96aab8'}
        intensity={isChasing ? 3.8 : 2.2}
        distance={7.5}
        decay={1.6}
        position={[0, 1.4, 0.35]}
      />
    </group>
  );
};

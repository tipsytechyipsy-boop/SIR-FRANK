import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Float, MeshDistortMaterial, Sparkles, Stars, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

const LIME = '#c6ff3d';
const VIOLET = '#7c5cff';
const CORAL = '#ff7a6b';
const SKY = '#5ad8ff';

/* Pulsing "knowledge core" in the middle */
function Core() {
  const wire = useRef();
  const [hovered, setHovered] = useState(false);
  useFrame((state, dt) => {
    wire.current.rotation.y += dt * 0.15;
    wire.current.rotation.x += dt * 0.07;
  });
  return (
    <Float speed={1.4} rotationIntensity={0.4} floatIntensity={0.8}>
      <mesh
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        scale={hovered ? 1.12 : 1}
      >
        <icosahedronGeometry args={[1.25, 12]} />
        <MeshDistortMaterial
          color={VIOLET}
          emissive="#2a1680"
          emissiveIntensity={0.6}
          roughness={0.15}
          metalness={0.35}
          distort={hovered ? 0.55 : 0.35}
          speed={hovered ? 4 : 2}
        />
      </mesh>
      <mesh ref={wire} scale={1.75}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color={LIME} wireframe transparent opacity={0.35} />
      </mesh>
    </Float>
  );
}

function Book({ color = CORAL, ...props }) {
  return (
    <group {...props}>
      <RoundedBox args={[0.9, 1.2, 0.22]} radius={0.04} smoothness={4}>
        <meshStandardMaterial color={color} roughness={0.4} />
      </RoundedBox>
      <mesh position={[0.04, 0, 0]}>
        <boxGeometry args={[0.84, 1.12, 0.18]} />
        <meshStandardMaterial color="#f4f1e8" roughness={0.9} />
      </mesh>
      <mesh position={[-0.12, 0.25, 0.115]}>
        <boxGeometry args={[0.45, 0.08, 0.01]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function Pencil(props) {
  return (
    <group {...props}>
      <mesh>
        <cylinderGeometry args={[0.09, 0.09, 1.4, 6]} />
        <meshStandardMaterial color="#ffd23f" roughness={0.5} />
      </mesh>
      <mesh position={[0, -0.82, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.09, 0.25, 6]} />
        <meshStandardMaterial color="#e8c9a0" />
      </mesh>
      <mesh position={[0, -0.92, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.03, 0.07, 6]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh position={[0, 0.76, 0]}>
        <cylinderGeometry args={[0.095, 0.095, 0.14, 12]} />
        <meshStandardMaterial color={CORAL} />
      </mesh>
    </group>
  );
}

function GradCap(props) {
  return (
    <group {...props}>
      <mesh>
        <boxGeometry args={[1.3, 0.06, 1.3]} />
        <meshStandardMaterial color="#14152e" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[0.42, 0.46, 0.4, 32]} />
        <meshStandardMaterial color="#14152e" roughness={0.6} />
      </mesh>
      <mesh position={[0.55, -0.2, 0.55]}>
        <cylinderGeometry args={[0.02, 0.02, 0.4, 8]} />
        <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0.55, -0.42, 0.55]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshStandardMaterial color={LIME} emissive={LIME} emissiveIntensity={0.5} />
      </mesh>
    </group>
  );
}

function Atom(props) {
  const ref = useRef();
  useFrame((_, dt) => (ref.current.rotation.z += dt * 0.6));
  return (
    <group ref={ref} {...props}>
      <mesh>
        <sphereGeometry args={[0.14, 24, 24]} />
        <meshStandardMaterial color={SKY} emissive={SKY} emissiveIntensity={1.2} />
      </mesh>
      {[0, Math.PI / 3, -Math.PI / 3].map((r) => (
        <mesh key={r} rotation={[Math.PI / 2, r, 0]}>
          <torusGeometry args={[0.55, 0.02, 12, 64]} />
          <meshStandardMaterial color={SKY} emissive={SKY} emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/* Paper plane made from a custom triangle geometry */
function PaperPlane(props) {
  const geo = useMemo(() => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 0, 0.8, -0.5, 0, -0.4, 0, -0.12, -0.3, 0, 0, 0.8, 0, -0.12, -0.3, 0.5, 0, -0.4],
      3
    )
  );
  geo.computeVertexNormals();
  return geo;
  }, []);
  return (
    <mesh geometry={geo} {...props}>
      <meshStandardMaterial color="#ffffff" side={THREE.DoubleSide} roughness={0.7} />
    </mesh>
  );
}

/* Ring of study objects orbiting slowly around the core */
function Orbit() {
  const ref = useRef();
  useFrame((_, dt) => (ref.current.rotation.y += dt * 0.08));
  const items = [
    { el: <Book color={CORAL} rotation={[0.3, 0.5, 0.2]} />, angle: 0, r: 3.2, y: 0.8 },
    { el: <Pencil rotation={[0.2, 0, 0.9]} />, angle: 1.1, r: 3.4, y: -1.1 },
    { el: <GradCap rotation={[0.35, 0.4, -0.1]} />, angle: 2.2, r: 3.1, y: 1.3 },
    { el: <Atom />, angle: 3.2, r: 3.3, y: -0.6 },
    { el: <Book color={VIOLET} rotation={[-0.2, -0.6, -0.3]} scale={0.8} />, angle: 4.2, r: 3.5, y: 0.2 },
    { el: <PaperPlane rotation={[0.2, 1.2, 0.3]} />, angle: 5.2, r: 3.0, y: -1.4 },
  ];
  return (
    <group ref={ref}>
      {items.map(({ el, angle, r, y }, i) => (
        <Float key={i} speed={1.5 + i * 0.2} rotationIntensity={1.2} floatIntensity={1.4}>
          <group position={[Math.cos(angle) * r, y, Math.sin(angle) * r]}>{el}</group>
        </Float>
      ))}
    </group>
  );
}

/* Camera follows the mouse a little for a parallax feel */
function Rig() {
  useFrame((state) => {
    const { pointer, camera } = state;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, pointer.x * 1.6, 0.04);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.6 + pointer.y * 1.0, 0.04);
    camera.lookAt(0, 0, 0);
  });
  return null;
}

/* On wide screens shift the scene right so it doesn't sit behind the headline */
function Scene() {
  const width = useThree((s) => s.viewport.width);
  const x = width > 9 ? Math.min(width * 0.22, 3.2) : 0;
  return (
    <group position={[x, 0, 0]}>
      <Core />
      <Orbit />
    </group>
  );
}

export default function Hero3D() {
  return (
    <Canvas
      className="hero-canvas"
      camera={{ position: [0, 0.6, 8], fov: 45 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 5, 5]} intensity={1.4} />
      <pointLight position={[-4, -2, 3]} intensity={30} color={LIME} />
      <pointLight position={[4, 2, -3]} intensity={30} color={CORAL} />
      <Stars radius={60} depth={40} count={2500} factor={3} fade speed={0.6} />
      <Sparkles count={70} scale={9} size={2.2} speed={0.4} color={LIME} />
      <Scene />
      <Rig />
    </Canvas>
  );
}

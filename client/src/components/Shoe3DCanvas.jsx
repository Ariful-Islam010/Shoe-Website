import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

function createSoleShape(length = 2.5, width = 0.88) {
  const s = new THREE.Shape();
  const hl = length / 2;
  const hw = width / 2;
  s.moveTo(-hl * 0.88, -hw * 0.72);
  s.bezierCurveTo(-hl * 1.02, -hw * 0.25, -hl * 1.02, hw * 0.35, -hl * 0.84, hw * 0.72);
  s.bezierCurveTo(-hl * 0.4, hw * 0.96, hl * 0.32, hw * 1.05, hl * 0.74, hw * 0.86);
  s.bezierCurveTo(hl * 1.04, hw * 0.65, hl * 1.06, -hw * 0.52, hl * 0.76, -hw * 0.82);
  s.bezierCurveTo(hl * 0.3, -hw * 0.98, -hl * 0.38, -hw * 0.92, -hl * 0.88, -hw * 0.72);
  return s;
}

function createUpperProfileShape() {
  const s = new THREE.Shape();
  // Side silhouette in XY plane (heel on left -1.12, toe on right +1.18)
  s.moveTo(-1.12, 0.0);
  s.lineTo(1.14, 0.0);
  s.bezierCurveTo(1.22, 0.14, 1.18, 0.28, 0.94, 0.34);
  s.bezierCurveTo(0.62, 0.42, 0.34, 0.56, 0.04, 0.78);
  s.bezierCurveTo(-0.14, 0.89, -0.34, 0.76, -0.52, 0.68);
  s.bezierCurveTo(-0.74, 0.62, -0.9, 0.72, -1.04, 0.78);
  s.bezierCurveTo(-1.16, 0.56, -1.18, 0.24, -1.12, 0.0);
  return s;
}

function createQuarterPanelShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.66, 0.04);
  s.lineTo(0.32, 0.04);
  s.bezierCurveTo(0.36, 0.26, 0.24, 0.48, 0.02, 0.68);
  s.bezierCurveTo(-0.22, 0.62, -0.48, 0.56, -0.7, 0.58);
  s.bezierCurveTo(-0.76, 0.36, -0.74, 0.16, -0.66, 0.04);
  return s;
}

function ArchitecturalShoe({ scrollStateRef, reducedMotion, isMobile }) {
  const rootRef = useRef(null);
  const outsoleRef = useRef(null);
  const midsoleRef = useRef(null);
  const corkRef = useRef(null);
  const upperRef = useRef(null);
  const smoothedProgress = useRef(0);

  const geometries = useMemo(() => {
    const soleShape = createSoleShape(2.46, 0.88);
    const outsoleGeo = new THREE.ExtrudeGeometry(soleShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 4,
      curveSegments: 24,
    });
    outsoleGeo.rotateX(Math.PI / 2);
    outsoleGeo.center();

    const midsoleShape = createSoleShape(2.38, 0.82);
    const midsoleGeo = new THREE.ExtrudeGeometry(midsoleShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 20,
    });
    midsoleGeo.rotateX(Math.PI / 2);
    midsoleGeo.center();

    const corkShape = createSoleShape(2.26, 0.75);
    const corkGeo = new THREE.ExtrudeGeometry(corkShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 18,
    });
    corkGeo.rotateX(Math.PI / 2);
    corkGeo.center();

    const upperProfile = createUpperProfileShape();
    const upperGeo = new THREE.ExtrudeGeometry(upperProfile, {
      depth: 0.62,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 5,
      curveSegments: 22,
    });
    upperGeo.translate(0, 0, -0.31);

    const quarterShape = createQuarterPanelShape();
    const quarterGeo = new THREE.ExtrudeGeometry(quarterShape, {
      depth: 0.79,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 16,
    });
    quarterGeo.translate(0, 0, -0.395);

    return { outsoleGeo, midsoleGeo, corkGeo, upperGeo, quarterGeo };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
    };
  }, [geometries]);

  useFrame((state, delta) => {
    const root = rootRef.current;
    if (!root) return;

    const target = reducedMotion ? 0 : scrollStateRef.current.progress;
    smoothedProgress.current = THREE.MathUtils.lerp(
      smoothedProgress.current,
      target,
      Math.min(1, delta * 8)
    );
    const p = smoothedProgress.current;

    // Explode amount peaks smoothly at mid-scroll (0.5) and rejoins cleanly at 1.0
    const explode = reducedMotion ? 0 : Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);

    if (outsoleRef.current) {
      outsoleRef.current.position.y = -0.32 - explode * 0.34;
    }
    if (midsoleRef.current) {
      midsoleRef.current.position.y = -0.17 - explode * 0.1;
    }
    if (corkRef.current) {
      corkRef.current.position.y = -0.09 + explode * 0.16;
    }
    if (upperRef.current) {
      upperRef.current.position.y = -0.08 + explode * 0.44;
    }

    if (reducedMotion) {
      root.rotation.set(0.18, -0.58, 0.04);
      root.position.y = 0;
      return;
    }

    // Scroll choreography: 3/4 view -> side profile -> rotated heel detail
    const scrollYaw = -0.58 + p * Math.PI * 1.15;
    const pointerYaw = isMobile ? 0 : state.pointer.x * 0.22;
    const pointerPitch = isMobile ? 0 : -state.pointer.y * 0.12;

    root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, scrollYaw + pointerYaw, 0.08);
    root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, 0.2 + pointerPitch, 0.08);
    root.position.y = Math.sin(state.clock.elapsedTime * 1.1) * 0.025;
  });

  return (
    <group ref={rootRef} scale={isMobile ? 0.88 : 1.0} rotation={[0.18, -0.58, 0.03]}>
      {/* 04 · Natural Gum Outsole */}
      <group ref={outsoleRef} position={[0, -0.32, 0]}>
        <mesh geometry={geometries.outsoleGeo} castShadow={!isMobile} receiveShadow={!isMobile}>
          <meshStandardMaterial color="#c99f67" roughness={0.86} metalness={0.02} />
        </mesh>
      </group>

      {/* 03 · Vegetable-Tanned Leather Midsole */}
      <group ref={midsoleRef} position={[0, -0.17, 0]}>
        <mesh geometry={geometries.midsoleGeo} castShadow={!isMobile}>
          <meshStandardMaterial color="#dfd1ba" roughness={0.78} metalness={0.02} />
        </mesh>
      </group>

      {/* 02 · Granulated Portuguese Cork Footbed */}
      <group ref={corkRef} position={[0, -0.09, 0]}>
        <mesh geometry={geometries.corkGeo}>
          <meshStandardMaterial color="#b48453" roughness={0.94} metalness={0.0} />
        </mesh>
      </group>

      {/* 01 · Calfskin & Waxed Suede Upper */}
      <group ref={upperRef} position={[0, -0.08, 0]}>
        <mesh geometry={geometries.upperGeo} castShadow={!isMobile}>
          <meshStandardMaterial color="#e7dfd2" roughness={0.84} metalness={0.03} />
        </mesh>

        {/* Side Calfskin Quarter Panel */}
        <mesh geometry={geometries.quarterGeo}>
          <meshStandardMaterial color="#f2ece2" roughness={0.62} metalness={0.04} />
        </mesh>

        {/* Burnt Terracotta Heel Tab (Brand Accent) */}
        <mesh position={[-1.08, 0.56, 0]} rotation={[0, 0, 0.2]}>
          <boxGeometry args={[0.18, 0.28, 0.44]} />
          <meshStandardMaterial color="#b84a27" roughness={0.72} metalness={0.05} />
        </mesh>

        {/* Collar Opening */}
        <mesh position={[-0.68, 0.67, 0]} rotation={[0, 0, -0.18]}>
          <cylinderGeometry args={[0.25, 0.27, 0.16, 20]} />
          <meshStandardMaterial color="#cfc5b6" roughness={0.9} />
        </mesh>

        {/* Cotton Laces */}
        {[0, 1, 2, 3].map((idx) => (
          <mesh
            key={idx}
            position={[0.08 + idx * 0.16, 0.68 - idx * 0.08, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.02, 0.02, 0.52, 10]} />
            <meshStandardMaterial color="#faf7f2" roughness={0.85} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export default function Shoe3DCanvas({ scrollStateRef, reducedMotion, isMobile }) {
  return (
    <Canvas
      dpr={isMobile ? 1 : [1, 1.5]}
      shadows={!isMobile}
      camera={{ position: [0.4, 0.7, 3.85], fov: 36 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#f7f4ee']} />
      <ambientLight intensity={0.85} />
      <directionalLight
        position={[-3.5, 4.5, 3.5]}
        intensity={1.35}
        color="#fff9f0"
        castShadow={!isMobile}
      />
      <directionalLight position={[3.5, 2.2, -2.5]} intensity={0.55} color="#f3dfd1" />

      <ArchitecturalShoe
        scrollStateRef={scrollStateRef}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      {!isMobile ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.78, 0]} receiveShadow>
          <planeGeometry args={[8, 8]} />
          <shadowMaterial opacity={0.1} />
        </mesh>
      ) : null}
    </Canvas>
  );
}

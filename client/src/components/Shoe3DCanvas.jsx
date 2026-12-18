import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

/**
 * Generates an organic, anatomically contoured sneaker upper mesh by deforming
 * a high-resolution closed capsule/ellipsoid along a shoe last profile.
 */
function createSculptedUpperGeometry() {
  const geo = new THREE.SphereGeometry(1, 56, 36);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    // Normalized x: -1 (heel) to +1 (toe)
    const nx = v.x;
    const ny = v.y;
    const nz = v.z;

    // Length stretch: 2.34 units total
    const x = nx * 1.17;

    // Width profile (narrower at heel & midfoot waist, wider at forefoot ball, rounded at toe)
    let halfWidth = 0.38;
    if (nx > 0.1) {
      // Forefoot flare then smooth toe taper
      const t = (nx - 0.1) / 0.9;
      halfWidth = 0.38 + Math.sin(t * Math.PI * 0.72) * 0.08 - Math.pow(t, 2.4) * 0.14;
    } else {
      // Heel curve
      const t = Math.abs(nx - 0.1) / 1.1;
      halfWidth = 0.38 - Math.pow(t, 2) * 0.09;
    }
    const z = nz * halfWidth;

    // Height profile: flat sole bed at y = 0, sculpted instep + lower sleek toe + ankle collar scoop
    let y = ny;
    if (y < 0) {
      // Flatten bottom slightly so it sits cleanly on the footbed
      y = y * 0.06;
    } else {
      // Top silhouette curve along length
      let topHeight = 0.56;
      if (nx > 0.05) {
        // Taper down smoothly toward toe box
        const t = (nx - 0.05) / 0.95;
        topHeight = 0.56 - Math.pow(t, 1.35) * 0.32;
      } else if (nx < -0.15 && nx > -0.68) {
        // Ankle collar dip
        const mid = (-0.15 + -0.68) / 2;
        const dist = Math.abs(nx - mid) / 0.265;
        topHeight = 0.44 + dist * dist * 0.14;
      } else if (nx <= -0.68) {
        // Heel counter rise
        topHeight = 0.58 - ((Math.abs(nx) - 0.68) / 0.32) * 0.08;
      } else {
        // Instep peak
        topHeight = 0.61;
      }

      // Flatten top slightly where laces sit
      const laceFlat = nx > -0.12 && nx < 0.58 && Math.abs(nz) < 0.35 ? 0.93 : 1.0;
      y = Math.pow(y, 0.78) * topHeight * laceFlat;
    }

    // Subtle lateral arch curve in Z
    const archCurve = Math.sin((nx + 0.2) * Math.PI * 0.5) * 0.025;
    pos.setXYZ(i, x, y, z + archCurve);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an anatomical gum cupsole matching the sculpted upper footprint.
 */
function createSoleGeometry(scaleXZ = 1, height = 0.19, bevel = 0.03) {
  const s = new THREE.Shape();
  const hl = 1.21 * scaleXZ;
  const hw = 0.42 * scaleXZ;

  s.moveTo(-hl * 0.86, -hw * 0.66);
  s.bezierCurveTo(-hl * 1.02, -hw * 0.24, -hl * 1.02, hw * 0.32, -hl * 0.84, hw * 0.68);
  s.bezierCurveTo(-hl * 0.42, hw * 0.9, hl * 0.26, hw * 1.06, hl * 0.72, hw * 0.88);
  s.bezierCurveTo(hl * 1.04, hw * 0.64, hl * 1.05, -hw * 0.5, hl * 0.74, -hw * 0.84);
  s.bezierCurveTo(hl * 0.28, -hw * 0.98, -hl * 0.36, -hw * 0.88, -hl * 0.86, -hw * 0.66);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 32,
  });
  geo.rotateX(Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Generates curved 3D cotton lace tubes across the instep.
 */
function createLaceGeometries() {
  const pairs = [
    { x: 0.44, yTop: 0.38, width: 0.19 },
    { x: 0.29, yTop: 0.45, width: 0.2 },
    { x: 0.14, yTop: 0.52, width: 0.21 },
    { x: -0.01, yTop: 0.58, width: 0.2 },
  ];

  return pairs.map(({ x, yTop, width }) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x - 0.03, yTop - 0.05, -width),
      new THREE.Vector3(x, yTop + 0.015, 0),
      new THREE.Vector3(x + 0.03, yTop - 0.05, width),
    ]);
    return new THREE.TubeGeometry(curve, 16, 0.015, 10, false);
  });
}

function SculptedSneaker({ scrollStateRef, exploded, reducedMotion, isMobile }) {
  const rootRef = useRef(null);
  const outsoleRef = useRef(null);
  const midsoleRef = useRef(null);
  const corkRef = useRef(null);
  const upperRef = useRef(null);
  const explodeValue = useRef(0);

  const assets = useMemo(() => {
    const upperGeo = createSculptedUpperGeometry();
    const outsoleGeo = createSoleGeometry(1.0, 0.16, 0.032);
    const midsoleGeo = createSoleGeometry(0.96, 0.065, 0.014);
    const corkGeo = createSoleGeometry(0.91, 0.04, 0.01);
    const laceGeos = createLaceGeometries();

    // Suede toe overlay cap
    const toeCapGeo = new THREE.SphereGeometry(0.39, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.52);
    toeCapGeo.scale(1.15, 0.54, 0.96);

    // Recessed ankle opening ellipse
    const collarGeo = new THREE.TorusGeometry(0.24, 0.055, 16, 36);
    collarGeo.scale(1.38, 0.85, 1.0);

    // Sculpted terracotta heel tab
    const heelTabGeo = new THREE.CapsuleGeometry(0.11, 0.13, 8, 16);
    heelTabGeo.scale(0.52, 1.0, 1.38);

    return {
      upperGeo,
      outsoleGeo,
      midsoleGeo,
      corkGeo,
      laceGeos,
      toeCapGeo,
      collarGeo,
      heelTabGeo,
    };
  }, []);

  useEffect(() => {
    return () => {
      assets.upperGeo.dispose();
      assets.outsoleGeo.dispose();
      assets.midsoleGeo.dispose();
      assets.corkGeo.dispose();
      assets.toeCapGeo.dispose();
      assets.collarGeo.dispose();
      assets.heelTabGeo.dispose();
      assets.laceGeos.forEach((g) => g.dispose());
    };
  }, [assets]);

  useFrame((state, delta) => {
    const root = rootRef.current;
    if (!root) return;

    const scrollProgress = reducedMotion ? 0 : scrollStateRef.current.progress;
    const targetExplode = reducedMotion
      ? exploded
        ? 1
        : 0
      : exploded
        ? 1
        : Math.min(1, scrollProgress * 1.15);

    explodeValue.current = THREE.MathUtils.lerp(
      explodeValue.current,
      targetExplode,
      Math.min(1, delta * 6.5)
    );
    const e = explodeValue.current;

    if (outsoleRef.current) outsoleRef.current.position.y = -0.25 - e * 0.28;
    if (midsoleRef.current) midsoleRef.current.position.y = -0.12 - e * 0.08;
    if (corkRef.current) corkRef.current.position.y = -0.05 + e * 0.12;
    if (upperRef.current) upperRef.current.position.y = -0.03 + e * 0.34;

    if (reducedMotion) {
      root.rotation.set(0.22, -0.62, 0.04);
      root.position.y = 0;
      return;
    }

    const idleSpin = Math.sin(state.clock.elapsedTime * 0.45) * 0.18;
    const scrollSpin = scrollProgress * 0.9;
    const pointerYaw = isMobile ? 0 : state.pointer.x * 0.28;
    const pointerPitch = isMobile ? 0 : -state.pointer.y * 0.14;

    root.rotation.y = THREE.MathUtils.lerp(
      root.rotation.y,
      -0.62 + idleSpin + scrollSpin + pointerYaw,
      0.07
    );
    root.rotation.x = THREE.MathUtils.lerp(root.rotation.x, 0.22 + pointerPitch, 0.07);
    root.position.y = Math.sin(state.clock.elapsedTime * 1.15) * 0.025;
  });

  return (
    <group ref={rootRef} scale={isMobile ? 0.96 : 1.08} rotation={[0.22, -0.62, 0.04]}>
      {/* 04 · Natural Plantation Gum Outsole */}
      <group ref={outsoleRef} position={[0, -0.25, 0]}>
        <mesh geometry={assets.outsoleGeo} castShadow={!isMobile} receiveShadow={!isMobile}>
          <meshStandardMaterial color="#c99f67" roughness={0.86} metalness={0.02} />
        </mesh>
      </group>

      {/* 03 · Vegetable-Tanned Leather Midsole */}
      <group ref={midsoleRef} position={[0, -0.12, 0]}>
        <mesh geometry={assets.midsoleGeo} castShadow={!isMobile}>
          <meshStandardMaterial color="#e5d9c5" roughness={0.76} metalness={0.02} />
        </mesh>
      </group>

      {/* 02 · Granulated Portuguese Cork Footbed */}
      <group ref={corkRef} position={[0, -0.05, 0]}>
        <mesh geometry={assets.corkGeo}>
          <meshStandardMaterial color="#b48453" roughness={0.94} />
        </mesh>
      </group>

      {/* 01 · Sculpted Calfskin & Suede Upper */}
      <group ref={upperRef} position={[0, -0.03, 0]}>
        <mesh geometry={assets.upperGeo} castShadow={!isMobile}>
          <meshStandardMaterial color="#ede6da" roughness={0.76} metalness={0.03} />
        </mesh>

        {/* Suede Toe Cap Accent */}
        <mesh geometry={assets.toeCapGeo} position={[0.66, 0.02, 0.015]} rotation={[0, 0, -0.08]}>
          <meshStandardMaterial color="#ddd3c2" roughness={0.92} metalness={0.01} />
        </mesh>

        {/* Padded Collar Ring */}
        <mesh
          geometry={assets.collarGeo}
          position={[-0.56, 0.45, 0]}
          rotation={[Math.PI / 2, 0.12, 0]}
        >
          <meshStandardMaterial color="#d4cab8" roughness={0.88} />
        </mesh>

        {/* Inner Sockliner Cavity */}
        <mesh position={[-0.56, 0.42, 0]} rotation={[0, 0, 0.12]}>
          <cylinderGeometry args={[0.21, 0.19, 0.08, 24]} />
          <meshStandardMaterial color="#5e554a" roughness={0.95} />
        </mesh>

        {/* Burnt Terracotta Heel Tab */}
        <mesh
          geometry={assets.heelTabGeo}
          position={[-1.02, 0.34, -0.01]}
          rotation={[0, 0, 0.24]}
        >
          <meshStandardMaterial color="#b84a27" roughness={0.7} metalness={0.04} />
        </mesh>

        {/* Curved Cotton Laces */}
        {assets.laceGeos.map((laceGeo, idx) => (
          <mesh key={idx} geometry={laceGeo}>
            <meshStandardMaterial color="#faf7f2" roughness={0.85} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export default function Shoe3DCanvas({ scrollStateRef, exploded, reducedMotion, isMobile }) {
  return (
    <Canvas
      dpr={isMobile ? 1 : [1, 1.5]}
      shadows={!isMobile}
      camera={{ position: [0.35, 0.68, 3.35], fov: 35 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      <color attach="background" args={['#f4efe6']} />
      <ambientLight intensity={0.88} />
      <directionalLight
        position={[-3.2, 4.4, 3.6]}
        intensity={1.35}
        color="#fffaf2"
        castShadow={!isMobile}
      />
      <directionalLight position={[3.2, 2.0, -2.6]} intensity={0.55} color="#ecd6c5" />

      <SculptedSneaker
        scrollStateRef={scrollStateRef}
        exploded={exploded}
        reducedMotion={reducedMotion}
        isMobile={isMobile}
      />

      {!isMobile ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.66, 0]} receiveShadow>
          <planeGeometry args={[8, 8]} />
          <shadowMaterial opacity={0.11} />
        </mesh>
      ) : null}
    </Canvas>
  );
}

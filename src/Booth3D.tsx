import { Component, Suspense, createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber"
import { clone as klonMitSkelett } from "three/examples/jsm/utils/SkeletonUtils.js"
import { ContactShadows, Environment, Grid, Lightformer, OrbitControls, RoundedBox, SpotLight, useAnimations, useGLTF } from "@react-three/drei"
import * as THREE from "three"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"
import { type Bewegung, type EigenesObjekt, type Form, type StandConfig, bodenHex, waende } from "./config"
import { GB_B, GB_H, STELE_B, WAND, grossbildOrt, type Layout, type Teil, type WandTeil } from "./layout"
import { useGrafik } from "./grafik"

const ALU = "#C9CED3"
const reduce =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

type V3 = [number, number, number]

export interface Szene {
  bg: string
  halle: string
  gang: string
  gridCell: string
  gridSection: string
  hemi: number
  nacht: boolean
}

/* ---------------------------------------------------------------- Animation */

function damp3(v: THREE.Vector3, ziel: V3, k: number, dt: number) {
  v.x = THREE.MathUtils.damp(v.x, ziel[0], k, dt)
  v.y = THREE.MathUtils.damp(v.y, ziel[1], k, dt)
  v.z = THREE.MathUtils.damp(v.z, ziel[2], k, dt)
}

/** Quader, der weich zu Position, Größe und Farbe gleitet und aus dem Boden wächst. */
function Block({
  pos,
  size,
  color,
  show = true,
  delay = 0,
  roughness = 0.8,
  metalness = 0,
  map,
}: {
  pos: V3
  size: V3
  color: string
  show?: boolean
  delay?: number
  roughness?: number
  metalness?: number
  map?: THREE.Texture | null
}) {
  const mesh = useRef<THREE.Mesh>(null!)
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  const start = useRef<number | null>(null)
  const target = useMemo(() => new THREE.Color(color), [color])

  useFrame((state, dt) => {
    if (start.current === null) start.current = state.clock.elapsedTime
    const live = show && state.clock.elapsedTime - start.current > (reduce ? 0 : delay)
    const k = reduce ? 1000 : 7
    const m = mesh.current
    damp3(m.scale, [size[0], live ? size[1] : 0.0001, size[2]], k, dt)
    damp3(m.position, [pos[0], live ? pos[1] : pos[1] - size[1] / 2, pos[2]], k, dt)
    m.visible = m.scale.y > 0.002
    mat.current.color.lerp(target, 1 - Math.exp(-k * dt))
  })

  return (
    <mesh ref={mesh} castShadow receiveShadow position={[pos[0], 0, pos[2]]} scale={[size[0], 0.0001, size[2]]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial ref={mat} color={map ? "#ffffff" : color} roughness={roughness} metalness={metalness} map={map ?? null} />
    </mesh>
  )
}

/** Gruppe, die weich an ihren Platz gleitet und aus dem Boden wächst. */
function Anim({
  pos,
  rot = 0,
  show = true,
  delay = 0,
  children,
}: {
  pos: V3
  rot?: number
  show?: boolean
  delay?: number
  children: ReactNode
}) {
  const g = useRef<THREE.Group>(null!)
  const start = useRef<number | null>(null)
  useFrame((state, dt) => {
    if (start.current === null) start.current = state.clock.elapsedTime
    const live = show && state.clock.elapsedTime - start.current > (reduce ? 0 : delay)
    const k = reduce ? 1000 : 7
    damp3(g.current.position, pos, k, dt)
    g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, rot, k, dt)
    const s = g.current.scale
    s.y = THREE.MathUtils.damp(s.y, live ? 1 : 0.0001, k, dt)
    s.x = s.z = THREE.MathUtils.damp(s.x, live ? 1 : 0.85, k, dt)
    g.current.visible = s.y > 0.002
  })
  return (
    <group ref={g} position={pos} rotation-y={rot} scale={[0.85, 0.0001, 0.85]}>
      {children}
    </group>
  )
}

/* ---------------------------------------------------------------- Möbel */

function Stoff({ color }: { color: string }) {
  return <meshStandardMaterial color={color} roughness={1} />
}

function Couch({ bezug }: { bezug: string }) {
  const dunkler = useMemo(() => "#" + new THREE.Color(bezug).multiplyScalar(0.82).getHexString(), [bezug])
  const beine: V3[] = [
    [-0.95, 0.06, 0.34],
    [0.95, 0.06, 0.34],
    [-0.95, 0.06, -0.34],
    [0.95, 0.06, -0.34],
  ]
  return (
    <group>
      {beine.map((p, i) => (
        <mesh key={i} position={p} castShadow>
          <cylinderGeometry args={[0.022, 0.018, 0.12, 12]} />
          <meshStandardMaterial color="#1b1e23" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      <RoundedBox args={[2.1, 0.18, 0.86]} radius={0.04} position={[0, 0.21, 0]} castShadow receiveShadow>
        <Stoff color={dunkler} />
      </RoundedBox>
      {[-0.47, 0.47].map((x) => (
        <RoundedBox key={`s${x}`} args={[0.93, 0.17, 0.66]} radius={0.07} smoothness={5} position={[x, 0.38, 0.07]} castShadow>
          <Stoff color={bezug} />
        </RoundedBox>
      ))}
      {[-0.47, 0.47].map((x) => (
        <RoundedBox
          key={`r${x}`}
          args={[0.93, 0.46, 0.2]}
          radius={0.08}
          smoothness={5}
          position={[x, 0.6, -0.31]}
          rotation-x={-0.12}
          castShadow
        >
          <Stoff color={bezug} />
        </RoundedBox>
      ))}
      {[-0.98, 0.98].map((x) => (
        <RoundedBox key={`a${x}`} args={[0.16, 0.5, 0.86]} radius={0.06} smoothness={4} position={[x, 0.4, 0]} castShadow>
          <Stoff color={dunkler} />
        </RoundedBox>
      ))}
    </group>
  )
}

function Couchtisch() {
  return (
    <group>
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <cylinderGeometry args={[0.2, 0.22, 0.02, 32]} />
        <meshStandardMaterial color="#1b1e23" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.21, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 0.4, 16]} />
        <meshStandardMaterial color="#1b1e23" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.035, 48]} />
        <meshStandardMaterial color="#C79E74" roughness={0.55} />
      </mesh>
    </group>
  )
}

function Stehtisch({ husse }: { husse: string }) {
  return (
    <group>
      <mesh position={[0, 0.54, 0]} castShadow>
        <cylinderGeometry args={[0.33, 0.27, 1.08, 40, 1, true]} />
        <meshStandardMaterial color={husse} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.095, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.35, 0.35, 0.03, 40]} />
        <meshStandardMaterial color="#F7F7F8" roughness={0.5} />
      </mesh>
    </group>
  )
}

function Pflanze({ seed = 1 }: { seed?: number }) {
  const blaetter = useMemo(() => {
    let s = seed * 9301
    const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    return Array.from({ length: 9 }, () => ({
      p: [(r() - 0.5) * 0.42, 0.62 + r() * 0.75, (r() - 0.5) * 0.42] as V3,
      s: 0.16 + r() * 0.12,
    }))
  }, [seed])
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.15, 0.44, 32]} />
        <meshStandardMaterial color="#ECEDEE" roughness={0.6} />
      </mesh>
      {blaetter.map((b, i) => (
        <mesh key={i} position={b.p} castShadow>
          <icosahedronGeometry args={[b.s, 1]} />
          <meshStandardMaterial color={i % 2 ? "#4F7C55" : "#3F6B47"} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  )
}

function Theke({ front }: { front: THREE.Texture | null }) {
  return (
    <group>
      <mesh position={[0, 0.05, -0.02]} receiveShadow>
        <boxGeometry args={[1.34, 0.1, 0.48]} />
        <meshStandardMaterial color="#1b1e23" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.575, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 0.95, 0.56]} />
        <meshStandardMaterial color="#F6F7F8" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.575, 0.2815]}>
        <planeGeometry args={[1.4, 0.95]} />
        <meshStandardMaterial map={front} color="#ffffff" roughness={0.75} />
      </mesh>
      <RoundedBox args={[1.54, 0.045, 0.68]} radius={0.012} position={[0, 1.07, -0.02]} castShadow receiveShadow>
        <meshStandardMaterial color="#23272E" roughness={0.35} metalness={0.1} />
      </RoundedBox>
    </group>
  )
}

function Stuhl() {
  const beine: V3[] = [
    [-0.19, 0.22, 0.19],
    [0.19, 0.22, 0.19],
    [-0.19, 0.22, -0.19],
    [0.19, 0.22, -0.19],
  ]
  return (
    <group>
      {beine.map((p, i) => (
        <mesh key={i} position={p} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.44, 8]} />
          <meshStandardMaterial color="#1b1e23" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      <RoundedBox args={[0.46, 0.05, 0.46]} radius={0.02} position={[0, 0.465, 0]} castShadow>
        <meshStandardMaterial color="#F2F3F5" roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[0.46, 0.38, 0.04]} radius={0.018} position={[0, 0.7, -0.21]} rotation-x={-0.1} castShadow>
        <meshStandardMaterial color="#F2F3F5" roughness={0.6} />
      </RoundedBox>
    </group>
  )
}

function Bank() {
  return (
    <group>
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.21, 0]} castShadow>
          <boxGeometry args={[0.05, 0.42, 0.36]} />
          <meshStandardMaterial color="#1b1e23" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
      <RoundedBox args={[1.7, 0.06, 0.42]} radius={0.015} position={[0, 0.45, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#B98E62" roughness={0.55} />
      </RoundedBox>
    </group>
  )
}

function Barhocker() {
  return (
    <group>
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.02, 24]} />
        <meshStandardMaterial color="#1b1e23" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.38, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.74, 10]} />
        <meshStandardMaterial color="#1b1e23" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.77, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.17, 0.07, 28]} />
        <meshStandardMaterial color="#2A2F36" roughness={0.8} />
      </mesh>
    </group>
  )
}

function Bar({ front, farbe }: { front: THREE.Texture | null; farbe: string }) {
  return (
    <group>
      <mesh position={[0, 0.05, -0.02]} receiveShadow>
        <boxGeometry args={[2.36, 0.1, 0.5]} />
        <meshStandardMaterial color="#1b1e23" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 1.0, 0.6]} />
        <meshStandardMaterial color={farbe} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.6, 0.3015]}>
        <planeGeometry args={[1.4, 0.95]} />
        <meshStandardMaterial map={front} color="#ffffff" roughness={0.75} />
      </mesh>
      <RoundedBox args={[2.55, 0.05, 0.75]} radius={0.015} position={[0, 1.125, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#C79E74" roughness={0.5} />
      </RoundedBox>
      {/* Gläser auf dem Tresen */}
      {[-0.6, -0.45, 0.5].map((x, i) => (
        <mesh key={i} position={[x, 1.2, -0.1]}>
          <cylinderGeometry args={[0.035, 0.03, 0.12, 14]} />
          <meshStandardMaterial color="#dfe8ef" transparent opacity={0.5} roughness={0.1} />
        </mesh>
      ))}
      {[-0.8, 0, 0.8].map((x) => (
        <group key={x} position={[x, 0, 0.75]}>
          <Barhocker />
        </group>
      ))}
    </group>
  )
}

function Sideboard() {
  return (
    <group>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 0.72, 0.45]} />
        <meshStandardMaterial color="#F6F7F8" roughness={0.65} />
      </mesh>
      {[-0.4, 0, 0.4].map((x) => (
        <mesh key={x} position={[x, 0.4, 0.2255]}>
          <planeGeometry args={[0.006, 0.66]} />
          <meshBasicMaterial color="#c9ced3" />
        </mesh>
      ))}
      <mesh position={[0, 0.775, 0]} castShadow>
        <boxGeometry args={[1.64, 0.03, 0.48]} />
        <meshStandardMaterial color="#C79E74" roughness={0.5} />
      </mesh>
    </group>
  )
}

function Vitrine({ farbe }: { farbe: string }) {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.9, 0.6]} />
        <meshStandardMaterial color="#F6F7F8" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.92, 0]}>
        <boxGeometry args={[0.56, 0.04, 0.56]} />
        <meshStandardMaterial color="#ffffff" emissive="#fff3d6" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0.05, 1.04, 0.03]} castShadow>
        <boxGeometry args={[0.22, 0.2, 0.16]} />
        <meshStandardMaterial color={farbe} roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[-0.12, 0.99, -0.1]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.12, 20]} />
        <meshStandardMaterial color="#2A2F36" roughness={0.3} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.27, 0]}>
        <boxGeometry args={[0.6, 0.7, 0.6]} />
        <meshStandardMaterial color="#e8f1f7" transparent opacity={0.16} roughness={0.05} depthWrite={false} />
      </mesh>
    </group>
  )
}

/** Bildschirm mit Rahmen. Das Bild leuchtet von selbst. */
function Bildschirm({ w, h, tex }: { w: number; h: number; tex: THREE.Texture | null }) {
  return (
    <group>
      <RoundedBox args={[w + 0.05, h + 0.05, 0.07]} radius={0.015} castShadow>
        <meshStandardMaterial color="#111317" roughness={0.3} metalness={0.4} />
      </RoundedBox>
      <mesh position={[0, 0, 0.0365]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} color={tex ? "#ffffff" : "#1E2A44"} toneMapped={false} />
      </mesh>
    </group>
  )
}


function Stele({ h, vorne, hinten }: { h: number; vorne: THREE.Texture | null; hinten: THREE.Texture | null }) {
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[STELE_B, h, 0.14]} />
        <meshStandardMaterial color="#F4F5F6" roughness={0.8} />
      </mesh>
      {/* Bedruckte Flächen vorn und hinten */}
      <mesh position={[0, h / 2, 0.0705]}>
        <planeGeometry args={[STELE_B, h]} />
        <meshStandardMaterial map={vorne} color={vorne ? "#ffffff" : "#F4F5F6"} roughness={0.9} />
      </mesh>
      <mesh position={[0, h / 2, -0.0705]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[STELE_B, h]} />
        <meshStandardMaterial map={hinten} color={hinten ? "#ffffff" : "#F4F5F6"} roughness={0.9} />
      </mesh>
      {[-1.1, 1.1].map((x) => (
        <mesh key={x} position={[x, 0.03, 0]} castShadow>
          <boxGeometry args={[0.12, 0.06, 0.7]} />
          <meshStandardMaterial color="#1b1e23" />
        </mesh>
      ))}
    </group>
  )
}

/** Lichtkegel vom Beamer zur Projektionsfläche */
/** Lichtpyramide vom Beamer zu den vier Ecken der Projektionsfläche */
function Lichtkegel({ von, mitte, rot, w, h }: { von: V3; mitte: V3; rot: number; w: number; h: number }) {
  const geo = useMemo(() => {
    const rx = Math.cos(rot)
    const rz = -Math.sin(rot)
    const ecke = (sx: number, sy: number) => [mitte[0] + rx * sx * w / 2, mitte[1] + sy * h / 2, mitte[2] + rz * sx * w / 2]
    const e = [ecke(-1, -1), ecke(1, -1), ecke(1, 1), ecke(-1, 1)]
    const pos: number[] = []
    for (let i = 0; i < 4; i++) pos.push(...von, ...e[i], ...e[(i + 1) % 4])
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    return g
  }, [von[0], von[1], von[2], mitte[0], mitte[1], mitte[2], rot, w, h]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <mesh geometry={geo}>
      <meshBasicMaterial color="#FFF3D1" transparent opacity={0.06} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
  )
}

/** Beamer an der Traverse, Objektiv zeigt auf die Fläche */
function Beamer({ pos, ziel, traverseY }: { pos: V3; ziel: V3; traverseY: number }) {
  const gier = Math.atan2(ziel[0] - pos[0], ziel[2] - pos[2])
  const neig = -Math.atan2(ziel[1] - pos[1], Math.hypot(ziel[0] - pos[0], ziel[2] - pos[2]))
  return (
    <group>
      <mesh position={[pos[0], (pos[1] + traverseY) / 2, pos[2]]}>
        <cylinderGeometry args={[0.015, 0.015, traverseY - pos[1], 8]} />
        <meshStandardMaterial color="#1b1e23" />
      </mesh>
      <group position={pos} rotation={[neig, gier, 0, "YXZ"]}>
        <mesh castShadow>
          <boxGeometry args={[0.34, 0.14, 0.38]} />
          <meshStandardMaterial color="#E9EBEE" roughness={0.5} />
        </mesh>
        <mesh position={[0.07, 0, 0.2]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.045, 0.05, 0.04, 20]} />
          <meshStandardMaterial color="#1b1e23" roughness={0.3} metalness={0.4} />
        </mesh>
        <mesh position={[0.07, 0, 0.222]}>
          <circleGeometry args={[0.035, 20]} />
          <meshBasicMaterial color="#FFF3D1" toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/* ---------------------------------------------------------------- Traverse */

function Traverse({ b, t, y, show }: { b: number; t: number; y: number; show: boolean }) {
  const inst = useRef<THREE.InstancedMesh>(null!)
  const grp = useRef<THREE.Group>(null!)
  const glieder = useMemo(() => {
    const out: { a: THREE.Vector3; b: THREE.Vector3; r: number }[] = []
    const q = 0.145 // halbe Kantenlänge 29 cm
    const inset = 0.3
    const ecken: [number, number][] = [
      [-b / 2 + inset, -t / 2 + inset],
      [b / 2 - inset, -t / 2 + inset],
      [b / 2 - inset, t / 2 - inset],
      [-b / 2 + inset, t / 2 - inset],
    ]
    for (let s = 0; s < 4; s++) {
      const [x0, z0] = ecken[s]
      const [x1, z1] = ecken[(s + 1) % 4]
      const dir = new THREE.Vector3(x1 - x0, 0, z1 - z0)
      const L = dir.length()
      dir.normalize()
      const quer = new THREE.Vector3(-dir.z, 0, dir.x)
      const kanten = [
        [q, q],
        [q, -q],
        [-q, -q],
        [-q, q],
      ]
      const p = (u: number, k: number[]) =>
        new THREE.Vector3(x0, y, z0).addScaledVector(dir, u).addScaledVector(quer, k[0]).add(new THREE.Vector3(0, k[1], 0))
      for (const k of kanten) out.push({ a: p(0, k), b: p(L, k), r: 0.024 })
      const n = Math.max(2, Math.round(L / 0.5))
      for (let f = 0; f < 4; f++) {
        const k0 = kanten[f]
        const k1 = kanten[(f + 1) % 4]
        for (let i = 0; i < n; i++) {
          const u0 = (i / n) * L
          const u1 = ((i + 1) / n) * L
          out.push(i % 2 ? { a: p(u0, k0), b: p(u1, k1), r: 0.01 } : { a: p(u0, k1), b: p(u1, k0), r: 0.01 })
        }
      }
    }
    return out
  }, [b, t, y])

  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const up = new THREE.Vector3(0, 1, 0)
    glieder.forEach((g, i) => {
      const d = g.b.clone().sub(g.a)
      const len = d.length()
      const quat = new THREE.Quaternion().setFromUnitVectors(up, d.normalize())
      m.compose(g.a.clone().add(g.b).multiplyScalar(0.5), quat, new THREE.Vector3(g.r / 0.02, len, g.r / 0.02))
      inst.current.setMatrixAt(i, m)
    })
    inst.current.count = glieder.length
    inst.current.instanceMatrix.needsUpdate = true
    inst.current.computeBoundingSphere()
  }, [glieder])

  useFrame((_, dt) => {
    const ziel = show ? 0 : 5
    grp.current.position.y = THREE.MathUtils.damp(grp.current.position.y, ziel, reduce ? 1000 : 3.5, dt)
    grp.current.visible = grp.current.position.y < 4.6
  })

  return (
    <group ref={grp} position-y={reduce ? 0 : 5}>
      <instancedMesh ref={inst} args={[undefined, undefined, 1200]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 1, 6]} />
        <meshStandardMaterial color={ALU} metalness={0.85} roughness={0.3} />
      </instancedMesh>
    </group>
  )
}

/** Spot an der Traverse, der auf ein Ziel zeigt. Im Nachtmodus mit sichtbarem Kegel. */
function SpotDose({ pos, an, nacht }: { pos: V3; an: boolean; nacht: boolean }) {
  return (
    <mesh position={pos} visible={an}>
      <cylinderGeometry args={[0.07, 0.09, 0.2, 16]} />
      <meshStandardMaterial color="#1b1e23" emissive="#FFE7B5" emissiveIntensity={nacht ? 1.2 : 0.4} />
    </mesh>
  )
}

function Spot({ pos, ziel, an, nacht }: { pos: V3; ziel: V3; an: boolean; nacht: boolean }) {
  const light = useRef<THREE.SpotLight>(null!)
  const { scene } = useThree()
  useLayoutEffect(() => {
    light.current.target.position.set(...ziel)
    scene.add(light.current.target)
    light.current.target.updateMatrixWorld()
    return () => {
      scene.remove(light.current.target)
    }
  })
  useFrame((_, dt) => {
    light.current.intensity = THREE.MathUtils.damp(light.current.intensity, an ? (nacht ? 28 : 12) : 0, 3, dt)
  })
  return (
    <group>
      <SpotLight
        ref={light}
        position={pos}
        color="#FFE7B5"
        angle={0.5}
        penumbra={0.7}
        distance={8}
        attenuation={6}
        anglePower={4}
        opacity={an ? (nacht ? 0.55 : 0.18) : 0}
        intensity={0}
        volumetric
      />
      <mesh position={pos} visible={an}>
        <cylinderGeometry args={[0.07, 0.09, 0.2, 16]} />
        <meshStandardMaterial color="#1b1e23" emissive="#FFE7B5" emissiveIntensity={0.25} />
      </mesh>
    </group>
  )
}

/* ---------------------------------------------------------------- Passanten */

const wp = new THREE.Vector3()

function Passant({ z, speed, phase, farbe, achse = "x" }: { z: number; speed: number; phase: number; farbe: string; achse?: "x" | "z" }) {
  const { camera } = useThree()
  const g = useRef<THREE.Group>(null!)
  const l = useRef<THREE.Group>(null!)
  const r = useRef<THREE.Group>(null!)
  const dir = Math.sign(speed)
  useFrame(({ clock }) => {
    const tt = reduce ? phase : clock.elapsedTime + phase
    const span = 34
    const x = ((((tt * speed) % span) + span) % span) - span / 2
    if (achse === "x") g.current.position.set(x, 0, z)
    else g.current.position.set(z, 0, x)
    const schritt = reduce ? 0 : Math.sin(tt * Math.abs(speed) * 5.5)
    g.current.position.y = Math.abs(schritt) * 0.025
    // Im Besucherblick nicht durch die Kamera laufen
    g.current.visible = g.current.getWorldPosition(wp).setY(camera.position.y).distanceTo(camera.position) > 1.1
    l.current.rotation.x = schritt * 0.45
    r.current.rotation.x = -schritt * 0.45
  })
  const mat = <meshStandardMaterial color={farbe} roughness={0.95} transparent opacity={0.62} depthWrite={false} />
  return (
    <group ref={g} rotation-y={achse === "x" ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI}>
      <mesh position={[0, 1.22, 0]} castShadow>
        <capsuleGeometry args={[0.19, 0.48, 6, 16]} />
        {mat}
      </mesh>
      <mesh position={[0, 1.67, 0]} castShadow>
        <sphereGeometry args={[0.12, 24, 16]} />
        {mat}
      </mesh>
      <group position={[-0.085, 0.86, 0]} ref={l}>
        <mesh position={[0, -0.42, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.68, 4, 10]} />
          {mat}
        </mesh>
      </group>
      <group position={[0.085, 0.86, 0]} ref={r}>
        <mesh position={[0, -0.42, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.68, 4, 10]} />
          {mat}
        </mesh>
      </group>
    </group>
  )
}

/* ---------------------------------------------------------------- Bausteine aus dem Grundriss */

function Kabine({ h, tex, farbe }: { h: number; tex: THREE.Texture | null; farbe: string }) {
  // Außenflächen tragen dieselbe Markengrafik wie die Seitenwände, die Tür bleibt davor sichtbar
  const flaeche = (pos: [number, number, number], rotY: number) => (
    <mesh position={pos} rotation={[0, rotY, 0]}>
      <planeGeometry args={[1.5, h]} />
      {tex ? <meshStandardMaterial map={tex} roughness={0.85} /> : <meshStandardMaterial color={farbe} roughness={0.85} />}
    </mesh>
  )
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, h, 1.5]} />
        <meshStandardMaterial color={farbe} roughness={0.8} />
      </mesh>
      {flaeche([0, h / 2, 0.752], 0)}
      {flaeche([0.752, h / 2, 0], Math.PI / 2)}
      {flaeche([-0.752, h / 2, 0], -Math.PI / 2)}
      <mesh position={[0.25, 1.05, 0.756]}>
        <planeGeometry args={[0.85, 2.05]} />
        <meshStandardMaterial color="#E6E8EB" roughness={0.6} />
      </mesh>
      <mesh position={[0.55, 1.05, 0.765]}>
        <boxGeometry args={[0.03, 0.2, 0.02]} />
        <meshStandardMaterial color="#1b1e23" metalness={0.6} />
      </mesh>
    </group>
  )
}

/** Couch hinten, Tisch davor: so groß wie die Grundfläche im Planer */
function Lounge({ bezug }: { bezug: string }) {
  return (
    <group>
      <group position={[0, -0.064, -0.55]}>
        <Couch bezug={bezug} />
      </group>
      <group position={[0, 0, 0.5]}>
        <Couchtisch />
      </group>
    </group>
  )
}

function GlbModell({ url, b, t, h }: { url: string; b: number; t: number; h: number }) {
  const { scene, animations } = useGLTF(url)
  const wurzel = useRef<THREE.Group>(null!)
  const { actions } = useAnimations(animations, wurzel)
  useEffect(() => {
    // Alle Animationen aus dem Modell in Schleife abspielen
    const laufend = Object.values(actions).filter(Boolean)
    laufend.forEach((a) => a!.reset().setLoop(THREE.LoopRepeat, Infinity).play())
    return () => laufend.forEach((a) => a!.stop())
  }, [actions])
  const kopie = useMemo(() => {
    const k = klonMitSkelett(scene) as THREE.Group
    const box = new THREE.Box3().setFromObject(k)
    const g = box.getSize(new THREE.Vector3())
    const s = Math.min(b / Math.max(g.x, 0.001), t / Math.max(g.z, 0.001), h / Math.max(g.y, 0.001))
    k.scale.setScalar(s)
    const mitte = box.getCenter(new THREE.Vector3())
    k.position.set(-mitte.x * s, -box.min.y * s, -mitte.z * s)
    k.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true
    })
    return k
  }, [scene, b, t, h])
  return (
    <group ref={wurzel}>
      <primitive object={kopie} />
    </group>
  )
}

/** Fängt kaputte Modelle ab, damit die Szene weiterläuft */
class ModellGrenze extends Component<{ ersatz: ReactNode; children: ReactNode }, { fehler: boolean }> {
  state = { fehler: false }
  static getDerivedStateFromError() {
    return { fehler: true }
  }
  render() {
    return this.state.fehler ? this.props.ersatz : this.props.children
  }
}

/** 3D-Objekt, das die KI des Nutzers übergeben hat: GLB oder einfache Formen */
function ObjektModell({ o }: { o: EigenesObjekt | undefined }) {
  if (!o) return null
  const sockel = o.sockel ?? (o.vitrine ? 0.4 : 0)
  const inhalt = <ObjektInhalt o={o} />
  if (o.vitrine) return <VitrineNachMass b={o.b} t={o.t} h={o.h} sockel={sockel}>{inhalt}</VitrineNachMass>
  if (sockel > 0)
    return (
      <group>
        <mesh position={[0, sockel / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[o.b + 0.1, sockel, o.t + 0.1]} />
          <meshStandardMaterial color="#F1F2F4" roughness={0.6} />
        </mesh>
        <group position={[0, sockel, 0]}>{inhalt}</group>
      </group>
    )
  return inhalt
}

function ObjektInhalt({ o }: { o: EigenesObjekt }) {
  if (o.glb) {
    const platzhalter = (
      <mesh position={[0, o.h / 2, 0]}>
        <boxGeometry args={[o.b, o.h, o.t]} />
        <meshStandardMaterial color="#9aa3ad" wireframe />
      </mesh>
    )
    return (
      <ModellGrenze ersatz={platzhalter}>
        <Suspense fallback={platzhalter}>
          <GlbModell url={o.glb} b={o.b} t={o.t} h={o.h} />
        </Suspense>
      </ModellGrenze>
    )
  }
  const formen = o.formen ?? []
  const bewegt = new Set((o.bewegungen ?? []).map((b) => b.gruppe))
  return (
    <group>
      {formen.filter((f) => !f.gruppe || !bewegt.has(f.gruppe)).map((f, i) => <FormTeil key={i} f={f} />)}
      {(o.bewegungen ?? []).map((b, i) => (
        <Pendel key={`b${i}`} b={b}>
          {formen.filter((f) => f.gruppe === b.gruppe).map((f, k) => (
            <FormTeil key={k} f={f} versatz={b.drehpunkt} />
          ))}
        </Pendel>
      ))}
    </group>
  )
}

const RAD = Math.PI / 180

function FormTeil({ f, versatz = [0, 0, 0] }: { f: Form; versatz?: [number, number, number] }) {
  const d = f.drehung ?? [0, 0, 0]
  const flaeche = f.oberflaeche ?? "matt"
  const material = {
    color: f.farbe,
    roughness: flaeche === "metall" ? 0.28 : flaeche === "glanz" ? 0.18 : 0.6,
    metalness: flaeche === "metall" ? 0.85 : 0,
    envMapIntensity: flaeche === "metall" ? 1.4 : 1,
    emissive: f.leuchtet ? f.farbe : "#000000",
    emissiveIntensity: f.leuchtet ? 1.6 : 0,
    toneMapped: !f.leuchtet,
  }
  return (
    <mesh position={[f.pos[0] - versatz[0], f.pos[1] - versatz[1], f.pos[2] - versatz[2]]} rotation={[d[0] * RAD, d[1] * RAD, d[2] * RAD]} castShadow={!f.leuchtet} receiveShadow>
      {f.form === "box" && <boxGeometry args={f.groesse} />}
      {f.form === "zylinder" && <cylinderGeometry args={[f.groesse[0] / 2, f.groesse[0] / 2, f.groesse[1], 40]} />}
      {f.form === "kegel" && <coneGeometry args={[f.groesse[0] / 2, f.groesse[1], 40]} />}
      {f.form === "kugel" && <sphereGeometry args={[f.groesse[0] / 2, 40, 24]} />}
      {f.textur ? (
        <ModellGrenze ersatz={<meshStandardMaterial {...material} />}>
          <Suspense fallback={<meshStandardMaterial {...material} />}>
            <TexturMaterial url={f.textur} m={material} />
          </Suspense>
        </ModellGrenze>
      ) : (
        <meshStandardMaterial {...material} />
      )}
    </mesh>
  )
}

function TexturMaterial({ url, m }: { url: string; m: Record<string, unknown> }) {
  const tex = useLoader(THREE.TextureLoader, url)
  tex.colorSpace = THREE.SRGBColorSpace
  return <meshStandardMaterial {...m} color="#ffffff" map={tex} />
}

/** Schwingt eine Formgruppe um ihren Drehpunkt */
function Pendel({ b, children }: { b: Bewegung; children: ReactNode }) {
  const g = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    const w = Math.sin(clock.elapsedTime * Math.PI * 2 * Math.min(3, Math.max(0.1, b.tempo))) * Math.min(90, Math.abs(b.grad)) * RAD
    g.current.rotation.set(b.achse === "x" ? w : 0, b.achse === "y" ? w : 0, b.achse === "z" ? w : 0)
  })
  return (
    <group position={b.drehpunkt}>
      <group ref={g}>{children}</group>
    </group>
  )
}

/** Display oder Projektionsfläche */
function Grossflaeche({ art, w, h, tex }: { art: StandConfig["grossbild"]; w: number; h: number; tex: THREE.Texture | null }) {
  if (art === "display") return <Bildschirm w={w} h={h} tex={tex} />
  return (
    <mesh position={[0, 0, 0.005]}>
      <planeGeometry args={[w * 1.05, h * 1.05]} />
      <meshBasicMaterial map={tex} color={tex ? "#ffffff" : "#d8dde2"} toneMapped={false} />
    </mesh>
  )
}

/** Glasvitrine nach Maß mit Sockel für eigene Objekte */
function VitrineNachMass({ b, t, h, sockel, children }: { b: number; t: number; h: number; sockel: number; children: ReactNode }) {
  const gb = b + 0.12
  const gt = t + 0.12
  const gh = h + 0.12
  return (
    <group>
      <mesh position={[0, sockel / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[gb + 0.04, sockel, gt + 0.04]} />
        <meshStandardMaterial color="#F1F2F4" roughness={0.6} />
      </mesh>
      <group position={[0, sockel, 0]}>{children}</group>
      <mesh position={[0, sockel + gh / 2, 0]}>
        <boxGeometry args={[gb, gh, gt]} />
        <meshPhysicalMaterial color="#ffffff" transmission={0.92} roughness={0.05} thickness={0.02} transparent opacity={0.18} depthWrite={false} />
      </mesh>
      {/* Kanten aus Aluminium, damit das Glas als Körper lesbar ist */}
      {[
        [-gb / 2, -gt / 2],
        [gb / 2, -gt / 2],
        [-gb / 2, gt / 2],
        [gb / 2, gt / 2],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, sockel + gh / 2, z]}>
          <boxGeometry args={[0.025, gh, 0.025]} />
          <meshStandardMaterial color="#C9CED4" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      {[-gt / 2, gt / 2].map((z, i) => (
        <mesh key={`q${i}`} position={[0, sockel + gh, z]}>
          <boxGeometry args={[gb, 0.025, 0.025]} />
          <meshStandardMaterial color="#C9CED4" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      {[-gb / 2, gb / 2].map((x, i) => (
        <mesh key={`l${i}`} position={[x, sockel + gh, 0]}>
          <boxGeometry args={[0.025, 0.025, gt]} />
          <meshStandardMaterial color="#C9CED4" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------------------------------------------------------------- Verschieben */

export interface Verschieben {
  pruefe: (id: string, x: number, z: number, rot: number) => boolean
  setze: (id: string, x: number, z: number, rot: number) => void
}

const ZiehenCtx = createContext<{ v: Verschieben | null; orbit: (an: boolean) => void; stand: React.RefObject<THREE.Group | null> } | null>(null)

/** Teil auf der Fläche: lässt sich ziehen, Doppelklick dreht um 90 Grad */
function Verschiebbar({ p, delay, children }: { p: Teil; delay: number; children: ReactNode }) {
  const ctx = useContext(ZiehenCtx)
  const [zug, setZug] = useState<{ x: number; z: number; ok: boolean } | null>(null)
  const greif = useRef<{ dx: number; dz: number } | null>(null)
  const ebene = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), [])
  const punkt = useMemo(() => new THREE.Vector3(), [])
  const zuletzt = useRef(0)

  const lokal = (ray: THREE.Ray) => {
    if (!ray.intersectPlane(ebene, punkt) || !ctx?.stand.current) return null
    const v = ctx.stand.current.worldToLocal(punkt.clone())
    return { x: v.x, z: v.z }
  }
  const raster = (v: number) => Math.round(v * 20) / 20
  const quer = Math.abs(Math.sin(p.rot)) > 0.5
  const fb = quer ? p.t : p.b
  const ft = quer ? p.b : p.t
  const y = p.art === "kabine" || p.art === "lounge" ? 0.064 : 0.064

  return (
    <group
      onPointerDown={(e) => {
        if (!ctx?.v) return
        e.stopPropagation()
        const v = lokal(e.ray)
        if (!v) return
        ;(e.target as Element).setPointerCapture?.(e.pointerId)
        greif.current = { dx: v.x - p.x, dz: v.z - p.z }
        ctx.orbit(false)
        setZug({ x: p.x, z: p.z, ok: true })
      }}
      onPointerMove={(e) => {
        if (!greif.current || !ctx?.v) return
        e.stopPropagation()
        const v = lokal(e.ray)
        if (!v) return
        const x = raster(v.x - greif.current.dx)
        const z = raster(v.z - greif.current.dz)
        const jetzt = performance.now()
        let ok = zug?.ok ?? true
        if (jetzt - zuletzt.current > 90) {
          zuletzt.current = jetzt
          ok = ctx.v.pruefe(p.id, x, z, p.rot)
        }
        setZug({ x, z, ok })
      }}
      onPointerUp={(e) => {
        if (!greif.current || !ctx?.v) return
        e.stopPropagation()
        greif.current = null
        ctx.orbit(true)
        if (zug && (Math.abs(zug.x - p.x) > 0.02 || Math.abs(zug.z - p.z) > 0.02)) ctx.v.setze(p.id, zug.x, zug.z, p.rot)
        setZug(null)
      }}
      onDoubleClick={(e) => {
        if (!ctx?.v) return
        e.stopPropagation()
        ctx.v.setze(p.id, p.x, p.z, Math.round(((p.rot + Math.PI / 2) / (Math.PI / 2)) % 4) * (Math.PI / 2))
      }}
      onPointerOver={() => {
        if (ctx?.v) document.body.style.cursor = "grab"
      }}
      onPointerOut={() => {
        document.body.style.cursor = ""
      }}
    >
      <Anim pos={zug ? [zug.x, y, zug.z] : [p.x, p.art === "kabine" ? 0 : y, p.z]} rot={p.rot} delay={delay}>
        {children}
      </Anim>
      {zug && (
        <mesh position={[zug.x, 0.08, zug.z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[fb + 0.1, ft + 0.1]} />
          <meshBasicMaterial color={zug.ok ? "#3DDC84" : "#FF4D4D"} transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

/** Display oder Screen an der Wand: ziehen verschiebt entlang der Wand, auch in der Höhe */
function WandVerschiebbar({ wt, z, delay, children }: { wt: WandTeil; z: number; delay: number; children: ReactNode }) {
  const ctx = useContext(ZiehenCtx)
  const [zug, setZug] = useState<{ x: number; y: number; ok: boolean } | null>(null)
  const greif = useRef<{ dx: number; dy: number } | null>(null)
  const zuletzt = useRef(0)
  const lokal = (ray: THREE.Ray) => {
    const st = ctx?.stand.current
    if (!st) return null
    const p0 = st.localToWorld(new THREE.Vector3(0, 0, z))
    const n = new THREE.Vector3(0, 0, 1).transformDirection(st.matrixWorld)
    const ebene = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p0)
    const v = new THREE.Vector3()
    if (!ray.intersectPlane(ebene, v)) return null
    st.worldToLocal(v)
    return { x: v.x, y: v.y }
  }
  const raster = (v: number) => Math.round(v * 20) / 20
  return (
    <group
      onPointerDown={(e) => {
        if (!ctx?.v) return
        e.stopPropagation()
        const v = lokal(e.ray)
        if (!v) return
        ;(e.target as Element).setPointerCapture?.(e.pointerId)
        greif.current = { dx: v.x - wt.x, dy: v.y - wt.y }
        ctx.orbit(false)
        setZug({ x: wt.x, y: wt.y, ok: true })
      }}
      onPointerMove={(e) => {
        if (!greif.current || !ctx?.v) return
        e.stopPropagation()
        const v = lokal(e.ray)
        if (!v) return
        const x = raster(v.x - greif.current.dx)
        const y = raster(v.y - greif.current.dy)
        let ok = zug?.ok ?? true
        const jetzt = performance.now()
        if (jetzt - zuletzt.current > 90) {
          zuletzt.current = jetzt
          ok = ctx.v.pruefe(wt.id, x, y, 0)
        }
        setZug({ x, y, ok })
      }}
      onPointerUp={(e) => {
        if (!greif.current || !ctx?.v) return
        e.stopPropagation()
        greif.current = null
        ctx.orbit(true)
        if (zug && (Math.abs(zug.x - wt.x) > 0.02 || Math.abs(zug.y - wt.y) > 0.02)) ctx.v.setze(wt.id, zug.x, zug.y, 0)
        setZug(null)
      }}
      onPointerOver={() => {
        if (ctx?.v) document.body.style.cursor = "grab"
      }}
      onPointerOut={() => {
        document.body.style.cursor = ""
      }}
    >
      <Anim pos={zug ? [zug.x, zug.y, z] : [wt.x, wt.y, z]} delay={delay}>
        {children}
      </Anim>
      {zug && (
        <mesh position={[zug.x, zug.y, z - 0.01]}>
          <planeGeometry args={[wt.b + 0.1, wt.h + 0.1]} />
          <meshBasicMaterial color={zug.ok ? "#3DDC84" : "#FF4D4D"} transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
    </group>
  )
}

/* ---------------------------------------------------------------- Stand */

function Stand({ c, nacht, l }: { c: StandConfig; nacht: boolean; l: Layout }) {
  const b = c.breite
  const t = c.tiefe
  const h = Number(c.hoehe)
  const w = waende(c.typ)
  const insel = c.typ === "insel"
  const marke = { farbe1: c.farbe1, farbe2: c.farbe2, firma: c.firma, logo: c.logo, schrift: c.schrift }
  const teil = (id: string) => l.teile.find((p) => p.id === id) ?? null

  // Rückwand bzw. Turm in der Mitte bei Insel
  const turmB = l.turmB
  const rueckB = l.rueckB
  const rueckH = insel ? h + 0.3 : h
  const rueckZ = l.rueckZ
  const kabine = teil("kabine")
  const versatz = kabine && !insel && kabine.x < 0 ? Math.min(0.2, 1.75 / b / 2) : 0

  const stele = teil("stele")
  const steleH = Math.min(h, 2.8)
  const gbOrt = l.gb?.ort ?? grossbildOrt(c)

  // Logo rückt zur Seite, wenn das Großbild mittig an der Rückwand hängt oder die Stele davor steht
  let markenVersatz = l.gb && gbOrt === "rueckwand" ? (kabine && !insel ? 0.32 : -0.32) : versatz
  if (stele && Math.abs(stele.z - rueckZ) < 2.5) {
    // Den größeren freien Bereich neben der Stele nutzen
    const links0 = -rueckB / 2
    const links1 = Math.min(rueckB / 2, stele.x - STELE_B / 2)
    const rechts0 = Math.max(-rueckB / 2, stele.x + STELE_B / 2)
    const rechts1 = rueckB / 2
    const [f0, f1] = rechts1 - rechts0 >= links1 - links0 ? [rechts0, rechts1] : [links0, links1]
    if (f1 - f0 > 0.9) markenVersatz = (f0 + f1) / 2 / rueckB
  }
  const texRueck = useGrafik({ ...marke, breite: rueckB, hoehe: rueckH, motiv: c.motivRueck, versatz: markenVersatz, art: "wand" })
  const seitenT = t - WAND
  const texLinks = useGrafik({ ...marke, breite: seitenT, hoehe: h, motiv: c.motivLinks, art: "seite" })
  const texRechts = useGrafik({ ...marke, breite: seitenT, hoehe: h, motiv: c.motivRechts, art: "seite" })
  const texKabine = useGrafik({ ...marke, breite: 1.5, hoehe: h, motiv: c.motivLinks ?? c.motivRechts ?? c.motivRueck, art: "seite" })
  const texFront = useGrafik({ ...marke, breite: 1.4, hoehe: 0.95, motiv: null, art: "front" })
  const texScreen = useGrafik({ ...marke, breite: 2.2, hoehe: 1.24, motiv: c.motivRueck ?? c.motivLinks ?? c.motivRechts, art: "screen" })

  const texTurmHinten = useGrafik({ ...marke, breite: rueckB, hoehe: rueckH, motiv: c.motivRueck, art: "wand" })
  const texSteleVorn = useGrafik({ ...marke, breite: STELE_B, hoehe: steleH, motiv: c.motivLinks ?? c.motivRueck, art: "stele" })
  const texSteleHinten = useGrafik({ ...marke, breite: STELE_B, hoehe: steleH, motiv: c.motivRechts ?? c.motivRueck, art: "seite" })

  // Großbild aus dem Grundriss
  const gbW = GB_B
  const gbH = GB_H
  const gb: { pos: V3; rot: number; normal: V3 } = l.gb ?? { pos: [0, 1.6, rueckZ + 0.04], rot: 0, normal: [0, 0, 1] }

  const traversY = h + 0.45
  const beamerAbstand = Math.min(3.2, gb.normal[0] !== 0 ? b * 0.55 : t * 0.7)
  const innenT = 0.3
  const beamerPos: V3 = [
    Math.max(-b / 2 + innenT, Math.min(b / 2 - innenT, gb.pos[0] + gb.normal[0] * beamerAbstand)),
    traversY - 0.3,
    Math.max(-t / 2 + innenT, Math.min(t / 2 - innenT, gb.pos[2] + gb.normal[2] * beamerAbstand)),
  ]

  // Spots als Kranz an der Traverse
  const inset = 0.3
  const umfang = 2 * (b - 2 * inset) + 2 * (t - 2 * inset)
  const spots = Array.from({ length: c.licht ? c.spots : 0 }, (_, i) => {
    let u = ((i + 0.5) / c.spots) * umfang
    const bw = b - 2 * inset
    const tw = t - 2 * inset
    let x = 0
    let z = 0
    if (u < bw) {
      x = -bw / 2 + u
      z = tw / 2
    } else if ((u -= bw) < tw) {
      x = bw / 2
      z = tw / 2 - u
    } else if ((u -= tw) < bw) {
      x = bw / 2 - u
      z = -tw / 2
    } else {
      u -= bw
      x = -bw / 2
      z = -tw / 2 + u
    }
    return { pos: [x, h + 0.45 - 0.22, z] as V3, ziel: [x * 0.55, 0.9, z * 0.4 - (insel ? 0 : t * 0.15)] as V3 }
  })
  // Nur einige Spots werfen echtes Licht, damit es flüssig bleibt
  const echteSpots = new Set(spots.length <= 4 ? spots.map((_, i) => i) : [0, Math.floor(spots.length / 3), Math.floor((2 * spots.length) / 3), spots.length - 1])

  const bezug = c.polster ? c.farbe1 : "#4A525C"

  return (
    <group>
      {/* Boden mit Alukante */}
      <Block pos={[0, 0.03, 0]} size={[b + 0.04, 0.06, t + 0.04]} color={ALU} metalness={0.7} roughness={0.35} />
      <Block pos={[0, 0.032, 0]} size={[b - 0.02, 0.064, t - 0.02]} color={bodenHex(c.boden, c.bodenFarbe)} roughness={c.boden.startsWith("teppich") || c.boden === "eigen" ? 1 : 0.5} />

      {/* Wände */}
      <Block pos={[0, h / 2, -t / 2 + WAND / 2]} size={[b, h, WAND]} color="#F4F5F6" show={w.hinten} delay={0.15} />
      <Block pos={[-b / 2 + WAND / 2, h / 2, 0]} size={[WAND, h, t]} color="#F4F5F6" show={w.links} delay={0.3} />
      <Block pos={[b / 2 - WAND / 2, h / 2, 0]} size={[WAND, h, t]} color="#F4F5F6" show={w.rechts} delay={0.3} />
      <Block pos={[0, (h + 0.3) / 2, -0.3]} size={[turmB, h + 0.3, 0.24]} color="#F4F5F6" show={insel} delay={0.15} />

      {/* Grafik Rückwand bzw. Turm */}
      <Block pos={[0, rueckH / 2, rueckZ]} size={[rueckB, rueckH, 0.012]} color="#ffffff" map={texRueck} roughness={0.9} show={w.hinten || insel} delay={0.45} />
      {/* Insel: Turm auch hinten bedruckt */}
      <group rotation={[0, Math.PI, 0]}>
        <Block pos={[0, rueckH / 2, 0.3 + 0.13]} size={[rueckB, rueckH, 0.012]} color="#ffffff" map={texTurmHinten} roughness={0.9} show={insel} delay={0.5} />
      </group>
      {/* Grafik Seitenwände */}
      <Block pos={[-b / 2 + WAND + 0.006, h / 2, WAND / 2]} size={[0.012, h, seitenT]} color="#ffffff" map={texLinks} roughness={0.9} show={w.links} delay={0.5} />
      <Block pos={[b / 2 - WAND - 0.006, h / 2, WAND / 2]} size={[0.012, h, seitenT]} color="#ffffff" map={texRechts} roughness={0.9} show={w.rechts} delay={0.5} />

      {/* Großbild an der Seitenwand: fest */}
      {gbOrt === "seitenwand" && (
        <Anim pos={gb.pos} rot={gb.rot} delay={0.75}>
          <Grossflaeche art={c.grossbild} w={gbW} h={gbH} tex={texScreen} />
        </Anim>
      )}
      {c.grossbild === "beamer" && l.gb && (
        <group>
          <Beamer pos={beamerPos} ziel={gb.pos} traverseY={traversY} />
          <Lichtkegel von={[beamerPos[0], beamerPos[1], beamerPos[2]]} mitte={gb.pos} rot={gb.rot} w={gbW * 1.05} h={gbH * 1.05} />
        </group>
      )}

      {/* An der Rückwand: Großbild und Screens, entlang der Wand verschiebbar */}
      {l.wand.map((wt, i) => (
        <WandVerschiebbar key={wt.id} wt={wt} z={rueckZ + 0.04} delay={0.75 + i * 0.06}>
          {wt.art === "grossbild" ? <Grossflaeche art={c.grossbild} w={gbW} h={gbH} tex={texScreen} /> : <Bildschirm w={1.21} h={0.68} tex={texScreen} />}
        </WandVerschiebbar>
      ))}

      {/* Alle Teile aus dem Grundriss */}
      {l.teile.map((p, i) => (
        <Verschiebbar key={p.id} p={p} delay={0.6 + i * 0.04}>
          {p.art === "kabine" && <Kabine h={h} tex={texKabine} farbe={c.farbe1} />}
          {p.art === "stele" && (
            <group>
              <Stele h={steleH} vorne={texSteleVorn} hinten={texSteleHinten} />
              {c.grossbild !== "keins" && (
                <group position={[0, Math.min(steleH - 0.85, 1.7) - 0.064, 0.08]}>
                  <Grossflaeche art={c.grossbild} w={gbW} h={gbH} tex={texScreen} />
                </group>
              )}
            </group>
          )}
          {p.art === "theke" && <Theke front={texFront} />}
          {p.art === "bar" && (
            <group position={[0, 0, -0.4]}>
              <Bar front={texFront} farbe={c.farbe1} />
            </group>
          )}
          {p.art === "lounge" && <Lounge bezug={bezug} />}
          {p.art === "sideboard" && <Sideboard />}
          {p.art === "vitrine" && <Vitrine farbe={c.farbe1} />}
          {p.art === "stehtisch" && <Stehtisch husse={c.farbe2} />}
          {p.art === "pflanze" && <Pflanze seed={i * 4 + 3} />}
          {p.art === "vortrag" &&
            p.sitze?.map((st, k) => (
              <group key={k} position={[st.x, 0, st.z]} rotation-y={Math.PI}>
                {st.art === "stuhl" ? <Stuhl /> : <Bank />}
              </group>
            ))}
          {p.art === "objekt" && <ObjektModell o={c.objekte.find((o) => o.id === p.id)} />}
        </Verschiebbar>
      ))}
      {/* Traverse mit Spot-Kranz */}
      <Traverse b={b} t={t} y={traversY} show={c.licht} />
      {spots.map((sp, i) =>
        echteSpots.has(i) ? (
          <Spot key={`spot${i}-${spots.length}`} pos={sp.pos} ziel={sp.ziel} an={c.licht} nacht={nacht} />
        ) : (
          <SpotDose key={`dose${i}-${spots.length}`} pos={sp.pos} an={c.licht} nacht={nacht} />
        ),
      )}

      {/* Maße */}
      <Masslabel text={`${String(b).replace(".", ",")} m`} pos={[0, 0.003, t / 2 + 0.45]} />
      <Masslabel text={`${String(t).replace(".", ",")} m`} pos={[b / 2 + 0.45, 0.003, 0]} drehen />
    </group>
  )
}

function Masslabel({ text, pos, drehen = false }: { text: string; pos: V3; drehen?: boolean }) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas")
    c.width = 256
    c.height = 96
    const g = c.getContext("2d")!
    g.fillStyle = "#ffffff"
    g.beginPath()
    g.roundRect(8, 14, 240, 68, 34)
    g.fill()
    g.fillStyle = "#1A1F27"
    g.font = '750 46px "Archivo Variable", sans-serif'
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText(text, 128, 50)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [text])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <mesh position={pos} rotation={[-Math.PI / 2, 0, drehen ? Math.PI / 2 : 0]}>
      <planeGeometry args={[1.25, 0.47]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  )
}

/** Kamera fährt mit, wenn der Stand größer oder kleiner wird. */
function KameraAbstand({ c, controls }: { c: StandConfig; controls: React.RefObject<OrbitControlsImpl | null> }) {
  const { camera, size } = useThree()
  const dir = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    const ctl = controls.current
    if (!ctl) return
    const soll = (6.8 + Math.max(c.breite, c.tiefe * 1.3) * 1.05) * 1.3 * (size.width / size.height < 0.9 ? 1.35 : 1)
    dir.copy(camera.position).sub(ctl.target)
    const neu = THREE.MathUtils.damp(dir.length(), soll, 3, dt)
    camera.position.copy(ctl.target).add(dir.setLength(neu))
  })
  return null
}

/** Schiebt das Bild nach rechts unten, damit die Überschrift Platz hat. */
function Bildausschnitt() {
  const { camera, size } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const breit = size.width / size.height > 1.15
    cam.setViewOffset(size.width, size.height, breit ? -size.width * 0.17 : 0, breit ? -size.height * 0.06 : -size.height * 0.16, size.width, size.height)
    cam.updateProjectionMatrix()
    return () => {
      cam.clearViewOffset()
      cam.updateProjectionMatrix()
    }
  }, [camera, size])
  return null
}

/**
 * Zeichnet höchstens 30 Bilder pro Sekunde und nur, solange die Bühne sichtbar ist.
 * Spart Hauptthread und Akku; Animationen laufen über delta weiter flüssig.
 */
function Takt({ fps = 30 }: { fps?: number }) {
  const { invalidate, gl } = useThree()
  useEffect(() => {
    let sichtbar = true
    const io = new IntersectionObserver(([e]) => {
      sichtbar = e.isIntersecting
    })
    io.observe(gl.domElement)
    let raf = 0
    let zuletzt = 0
    const schleife = (t: number) => {
      raf = requestAnimationFrame(schleife)
      if (!sichtbar || document.hidden) return
      if (t - zuletzt >= 1000 / fps - 2) {
        zuletzt = t
        invalidate()
      }
    }
    raf = requestAnimationFrame(schleife)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [invalidate, gl, fps])
  return null
}

export type Blick = "ueberblick" | "augenhoehe" | "vorbeigehen"

const AUGE = 1.65
const SCHRITT = 1.15 // m/s, gemütliches Messetempo

/**
 * Besucherblick: Kamera auf Augenhöhe im Gang. „augenhoehe“ steht vor dem Stand,
 * „vorbeigehen“ läuft den Gang entlang und biegt beim Eckstand um die Ecke.
 * Der Kopf dreht sich zum Stand, solange er nah ist.
 */
function Besucherkamera({ blick, c, l, controls }: { blick: Blick; c: StandConfig; l: Layout; controls: React.RefObject<OrbitControlsImpl | null> }) {
  const { camera, size, gl } = useThree()
  const pov = blick !== "ueberblick"
  const blickZiel = useRef(new THREE.Vector3(0, 1.4, 0.3))
  const start = useRef(0)
  const v = useMemo(() => ({ pos: new THREE.Vector3(), ziel: new THREE.Vector3(), vor: new THREE.Vector3() }), [])
  const standMitte = useMemo(() => new THREE.Vector3(0, 1.45, 0.3), [])

  // Weg durch den Gang, in Weltkoordinaten (Stand liegt bei z + 0.3)
  const weg = useMemo(() => {
    const zG = c.tiefe / 2 + 2.1 + 0.3
    const xG = c.breite / 2 + 2.1
    const p = [new THREE.Vector3(-c.breite / 2 - 8, AUGE, zG)]
    if (l.offen.includes("rechts")) {
      p.push(new THREE.Vector3(xG - 2.2, AUGE, zG), new THREE.Vector3(xG - 0.3, AUGE, zG - 0.4), new THREE.Vector3(xG, AUGE, zG - 2.2), new THREE.Vector3(xG, AUGE, -c.tiefe / 2 + 0.6))
    } else {
      p.push(new THREE.Vector3(0, AUGE, zG + 0.15), new THREE.Vector3(c.breite / 2 + 8, AUGE, zG))
    }
    return new THREE.CatmullRomCurve3(p, false, "centripetal")
  }, [c.breite, c.tiefe, l.offen])

  // Blickwinkel: nur bei Moduswechsel oder echter Größenänderung, nicht beim Scrollen
  const hoch = size.width / size.height < 0.9
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = pov ? (hoch ? 70 : 56) : 34
    if (pov) cam.clearViewOffset()
    cam.updateProjectionMatrix()
  }, [pov, hoch, camera])

  // Ausgangslage, nur wenn der Modus wechselt
  const vorher = useRef<Blick>(blick)
  useEffect(() => {
    if (vorher.current === blick) return
    vorher.current = blick
    start.current = performance.now()
    umsehen.current = { gier: 0, nick: 0 }
    if (blick === "ueberblick") {
      camera.position.set(7.5, 4.3, 10.5)
      controls.current?.target.set(0, 1.2, 0)
      controls.current?.update()
    } else {
      blickZiel.current.copy(standMitte)
    }
  }, [blick, camera, controls, standMitte])

  // Augenhöhe: mit der Maus umsehen (ziehen nach links, rechts, oben, unten)
  const umsehen = useRef({ gier: 0, nick: 0 })
  useEffect(() => {
    if (blick !== "augenhoehe") return
    const el = gl.domElement
    let zieht: { x: number; y: number; g: number; n: number } | null = null
    const runter = (e: PointerEvent) => {
      zieht = { x: e.clientX, y: e.clientY, g: umsehen.current.gier, n: umsehen.current.nick }
      el.setPointerCapture(e.pointerId)
      el.style.cursor = "grabbing"
    }
    const zug = (e: PointerEvent) => {
      if (!zieht) return
      const k = 0.0025
      umsehen.current.gier = THREE.MathUtils.clamp(zieht.g + (e.clientX - zieht.x) * k, -1.9, 1.9)
      umsehen.current.nick = THREE.MathUtils.clamp(zieht.n + (e.clientY - zieht.y) * k, -0.7, 0.7)
    }
    const hoch = (e: PointerEvent) => {
      zieht = null
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
      el.style.cursor = "grab"
    }
    // Pfeiltasten für Tastatur
    const taste = (e: KeyboardEvent) => {
      if (document.activeElement && document.activeElement !== document.body && document.activeElement !== el) return
      const s = 0.12
      if (e.key === "ArrowLeft") umsehen.current.gier = Math.min(1.9, umsehen.current.gier + s)
      else if (e.key === "ArrowRight") umsehen.current.gier = Math.max(-1.9, umsehen.current.gier - s)
      else if (e.key === "ArrowUp") umsehen.current.nick = Math.min(0.7, umsehen.current.nick + s)
      else if (e.key === "ArrowDown") umsehen.current.nick = Math.max(-0.7, umsehen.current.nick - s)
      else return
      e.preventDefault()
    }
    el.style.cursor = "grab"
    el.style.touchAction = "none"
    el.addEventListener("pointerdown", runter)
    el.addEventListener("pointermove", zug)
    el.addEventListener("pointerup", hoch)
    el.addEventListener("pointercancel", hoch)
    window.addEventListener("keydown", taste)
    return () => {
      el.style.cursor = ""
      el.style.touchAction = ""
      el.removeEventListener("pointerdown", runter)
      el.removeEventListener("pointermove", zug)
      el.removeEventListener("pointerup", hoch)
      el.removeEventListener("pointercancel", hoch)
      window.removeEventListener("keydown", taste)
    }
  }, [blick, gl])

  useFrame((_, dt) => {
    const ctl = controls.current
    if (ctl) ctl.enabled = !pov
    if (!pov) return
    const zG = c.tiefe / 2 + 2.1 + 0.3
    const t = (performance.now() - start.current) / 1000
    if (blick === "augenhoehe") {
      // steht im Gang, leicht seitlich, schaut auf die Mitte des Stands
      v.pos.set(c.breite * 0.18, AUGE + Math.sin(t * 0.7) * 0.006, zG + 0.6)
      // Grundrichtung zur Standmitte, gedreht um den Mausblick
      const r = standMitte.clone().sub(v.pos)
      const abstand = r.length()
      const gier = Math.atan2(r.x, r.z) + umsehen.current.gier
      const nick = Math.asin(r.y / abstand) - umsehen.current.nick
      v.ziel.set(v.pos.x + Math.sin(gier) * Math.cos(nick) * abstand, v.pos.y + Math.sin(nick) * abstand, v.pos.z + Math.cos(gier) * Math.cos(nick) * abstand)
    } else {
      const lang = weg.getLength()
      const u = ((t * SCHRITT) / lang) % 1
      weg.getPointAt(u, v.pos)
      v.pos.y += Math.abs(Math.sin(t * SCHRITT * 5.2)) * 0.035 // Schritt
      // Der Blick bleibt die ganze Zeit beim Stand
      v.ziel.copy(standMitte)
    }
    camera.position.lerp(v.pos, 1 - Math.exp(-dt * (blick === "vorbeigehen" ? 6 : 3)))
    blickZiel.current.lerp(v.ziel, 1 - Math.exp(-dt * (blick === "augenhoehe" ? 12 : 2.5)))
    camera.lookAt(blickZiel.current)
  })
  return null
}

export function Booth3D({ c, szene, l, v, blick = "ueberblick" }: { c: StandConfig; szene: Szene; l: Layout; v: Verschieben | null; blick?: Blick }) {
  const controls = useRef<OrbitControlsImpl | null>(null)
  const stand = useRef<THREE.Group | null>(null)
  const gangZ = c.tiefe / 2 + 2.1
  const gangX = c.breite / 2 + 2.1
  const ziehen = useMemo(
    () => ({
      v: blick === "ueberblick" ? v : null,
      stand,
      orbit: (an: boolean) => {
        if (controls.current) controls.current.enabled = an
      },
    }),
    [v, blick],
  )
  const farben = szene.nacht ? ["#9AA3AD", "#7E8893", "#8C96A1"] : ["#D5D9DE", "#C3C9D0", "#CBD0D6"]

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      frameloop="demand"
      camera={{ position: [7.5, 4.3, 10.5], fov: 34 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      resize={{ scroll: false }}
      role="application"
      aria-label="3D-Ansicht deines Messestands. Ziehen zum Drehen."
    >
      <Takt />
      <color attach="background" args={[szene.bg]} />
      <fog attach="fog" args={[szene.bg, 20, 38]} />
      <hemisphereLight args={["#ffffff", szene.halle, szene.hemi]} />
      <directionalLight
        position={[6, 10, 6]}
        intensity={szene.nacht ? 0.9 : 1.5}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-bias={-0.0004}
      />
      <Environment resolution={256}>
        <Lightformer intensity={szene.nacht ? 0.6 : 2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
        <Lightformer intensity={0.8} position={[-6, 3, 4]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
      </Environment>

      <group position={[0, 0, 0.3]} ref={stand}>
        <ZiehenCtx.Provider value={ziehen}>
          <Stand c={c} nacht={szene.nacht} l={l} />
        </ZiehenCtx.Provider>
        {/* Gänge mit Passanten an allen offenen Seiten */}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.0015, gangZ]} receiveShadow>
          <planeGeometry args={[60, 3]} />
          <meshStandardMaterial color={szene.gang} roughness={1} />
        </mesh>
        <Passant z={gangZ - 0.6} speed={0.75} phase={4} farbe={farben[0]} />
        <Passant z={gangZ + 0.5} speed={-0.62} phase={11} farbe={farben[1]} />
        <Passant z={gangZ + 0.1} speed={0.9} phase={27} farbe={farben[2]} />
        {l.offen.includes("links") && (
          <group>
            <mesh rotation-x={-Math.PI / 2} position={[-gangX, 0.0014, 0]} receiveShadow>
              <planeGeometry args={[3, 60]} />
              <meshStandardMaterial color={szene.gang} roughness={1} />
            </mesh>
            <Passant achse="z" z={-gangX + 0.4} speed={0.7} phase={8} farbe={farben[1]} />
            <Passant achse="z" z={-gangX - 0.5} speed={-0.8} phase={19} farbe={farben[0]} />
          </group>
        )}
        {l.offen.includes("rechts") && (
          <group>
            <mesh rotation-x={-Math.PI / 2} position={[gangX, 0.0014, 0]} receiveShadow>
              <planeGeometry args={[3, 60]} />
              <meshStandardMaterial color={szene.gang} roughness={1} />
            </mesh>
            <Passant achse="z" z={gangX - 0.4} speed={-0.66} phase={3} farbe={farben[2]} />
            <Passant achse="z" z={gangX + 0.5} speed={0.85} phase={14} farbe={farben[1]} />
          </group>
        )}
        {l.offen.includes("hinten") && (
          <group>
            <mesh rotation-x={-Math.PI / 2} position={[0, 0.0013, -gangZ]} receiveShadow>
              <planeGeometry args={[60, 3]} />
              <meshStandardMaterial color={szene.gang} roughness={1} />
            </mesh>
            <Passant z={-gangZ + 0.3} speed={-0.72} phase={6} farbe={farben[0]} />
            <Passant z={-gangZ - 0.4} speed={0.8} phase={22} farbe={farben[2]} />
          </group>
        )}
      </group>

      <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial color={szene.halle} roughness={1} />
      </mesh>
      <Grid
        position={[0, 0.0005, 0]}
        args={[60, 60]}
        cellSize={1}
        cellThickness={0.6}
        cellColor={szene.gridCell}
        sectionSize={5}
        sectionThickness={1}
        sectionColor={szene.gridSection}
        fadeDistance={28}
        fadeStrength={1.5}
        infiniteGrid
      />
      <ContactShadows position={[0, 0.003, 0.3]} opacity={szene.nacht ? 0.6 : 0.35} scale={24} blur={2.4} far={6} />

      <OrbitControls
        ref={controls}
        target={[0, 1.2, 0]}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.5}
        maxPolarAngle={1.38}
      />
      {blick === "ueberblick" && <KameraAbstand c={c} controls={controls} />}
      {blick === "ueberblick" && <Bildausschnitt />}
      <Besucherkamera blick={blick} c={c} l={l} controls={controls} />
    </Canvas>
  )
}

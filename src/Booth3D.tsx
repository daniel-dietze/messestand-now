import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react"
import { Canvas, useFrame, useThree } from "@react-three/fiber"
import { ContactShadows, Environment, Grid, Lightformer, OrbitControls, RoundedBox, SpotLight } from "@react-three/drei"
import * as THREE from "three"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"
import { type StandConfig, bodenHex, waende } from "./config"
import { useGrafik } from "./grafik"

const WAND = 0.08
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

function Stele({ h }: { h: number }) {
  return (
    <group>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.6, h, 0.14]} />
        <meshStandardMaterial color="#F4F5F6" roughness={0.8} />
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
function Lichtkegel({ von, nach, breite }: { von: V3; nach: V3; breite: number }) {
  const ref = useRef<THREE.Mesh>(null!)
  const a = new THREE.Vector3(...von)
  const b = new THREE.Vector3(...nach)
  const len = a.distanceTo(b)
  useLayoutEffect(() => {
    const m = ref.current
    m.position.copy(a).add(b).multiplyScalar(0.5)
    m.lookAt(b)
    m.rotateX(Math.PI / 2)
  })
  return (
    <mesh ref={ref}>
      <cylinderGeometry args={[0.04, breite * 0.62, len, 4, 1, true]} />
      <meshBasicMaterial color="#FFF3D1" transparent opacity={0.07} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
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

function Passant({ z, speed, phase, farbe }: { z: number; speed: number; phase: number; farbe: string }) {
  const g = useRef<THREE.Group>(null!)
  const l = useRef<THREE.Group>(null!)
  const r = useRef<THREE.Group>(null!)
  const dir = Math.sign(speed)
  useFrame(({ clock }) => {
    const tt = reduce ? phase : clock.elapsedTime + phase
    const span = 34
    const x = ((((tt * speed) % span) + span) % span) - span / 2
    g.current.position.set(x, 0, z)
    const schritt = reduce ? 0 : Math.sin(tt * Math.abs(speed) * 5.5)
    g.current.position.y = Math.abs(schritt) * 0.025
    l.current.rotation.x = schritt * 0.45
    r.current.rotation.x = -schritt * 0.45
  })
  const mat = <meshStandardMaterial color={farbe} roughness={0.95} transparent opacity={0.62} depthWrite={false} />
  return (
    <group ref={g} rotation-y={dir > 0 ? Math.PI / 2 : -Math.PI / 2}>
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

/* ---------------------------------------------------------------- Stand */

function Stand({ c, nacht }: { c: StandConfig; nacht: boolean }) {
  const b = c.breite
  const t = c.tiefe
  const h = Number(c.hoehe)
  const w = waende(c.typ)
  const insel = c.typ === "insel"
  const hatSeite = w.links || w.rechts
  const marke = { farbe1: c.farbe1, farbe2: c.farbe2, firma: c.firma, logo: c.logo, schrift: c.schrift }

  // Rückwand bzw. Turm in der Mitte bei Insel
  const turmB = Math.min(3.2, b - 1.2)
  const rueckB = insel ? turmB : b - WAND * 2
  const rueckH = insel ? h + 0.3 : h
  const rueckZ = insel ? -0.3 + 0.13 : -t / 2 + WAND + 0.006
  const versatz = c.kabine && !insel ? Math.min(0.2, 1.75 / b / 2) : 0

  // Logo und Name rücken zur Seite, wenn das Großbild mittig an der Rückwand hängt
  const gbMitte = c.grossbild !== "keins" && c.grossbildPos === "rueckwand" && !insel
  const markenVersatz = gbMitte ? (c.kabine ? 0.32 : -0.32) : versatz
  const texRueck = useGrafik({ ...marke, breite: rueckB, hoehe: rueckH, motiv: c.motivRueck, versatz: markenVersatz, art: "wand" })
  const seitenT = t - WAND
  const texLinks = useGrafik({ ...marke, breite: seitenT, hoehe: h, motiv: c.motivLinks, art: "seite" })
  const texRechts = useGrafik({ ...marke, breite: seitenT, hoehe: h, motiv: c.motivRechts, art: "seite" })
  const texFront = useGrafik({ ...marke, breite: 1.4, hoehe: 0.95, motiv: null, art: "front" })
  const texScreen = useGrafik({ ...marke, breite: 2.2, hoehe: 1.24, motiv: c.motivRueck ?? c.motivLinks ?? c.motivRechts, art: "screen" })

  // Großbild: wo hängt es?
  let gbPos = c.grossbildPos
  if (gbPos === "rueckwand" && insel) gbPos = "stele"
  if (gbPos === "seitenwand" && !hatSeite) gbPos = "stele"
  const gbW = 2.21
  const gbH = 1.25
  const gbY = Math.min(h - 0.95, 1.6)
  let gb: { pos: V3; rot: number; normal: V3 } = { pos: [0, gbY, rueckZ + 0.04], rot: 0, normal: [0, 0, 1] }
  if (gbPos === "rueckwand") gb = { pos: [versatz * b, gbY, rueckZ + 0.04], rot: 0, normal: [0, 0, 1] }
  if (gbPos === "seitenwand")
    gb = w.links
      ? { pos: [-b / 2 + WAND + 0.04, gbY, 0], rot: Math.PI / 2, normal: [1, 0, 0] }
      : { pos: [b / 2 - WAND - 0.04, gbY, 0], rot: -Math.PI / 2, normal: [-1, 0, 0] }
  const steleH = Math.min(h, 2.8)
  const stelePos: V3 = [-b * 0.18, 0, t * 0.02]
  if (gbPos === "stele") gb = { pos: [stelePos[0], Math.min(steleH - 0.85, 1.7), stelePos[2] + 0.08], rot: 0, normal: [0, 0, 1] }

  const traversY = h + 0.45
  const beamerPos: V3 = [
    gb.pos[0] + gb.normal[0] * Math.min(3.2, b * 0.55),
    traversY - 0.3,
    gb.pos[2] + gb.normal[2] * Math.min(3.2, t * 0.7),
  ]

  // Screens 55 Zoll: neben dem Großbild an der Rückwand, sonst mittig
  const screenY = Math.min(h - 1.1, 1.55)
  const screens = Array.from({ length: 4 }, (_, i) => {
    const belegt = c.grossbild !== "keins" && gbPos === "rueckwand"
    const seite = i % 2 === 0 ? 1 : -1
    const stufe = Math.floor(i / 2)
    const x = belegt
      ? seite * (gbW / 2 + 0.85 + stufe * 1.4)
      : (i - (Math.max(c.screens, 1) - 1) / 2) * 1.45
    return { x: x + versatz * b, show: i < c.screens && Math.abs(x) + 0.65 < rueckB / 2 }
  })

  // Theken an der Front
  const theken = Array.from({ length: 3 }, (_, i) => {
    const n = Math.max(c.theken, 1)
    const abstand = Math.min(1.8, (b - 1.6) / n)
    return { x: (i - (n - 1) / 2) * abstand - (c.lounge ? b * 0.12 : 0), show: i < c.theken }
  })

  // Stehtische im offenen Bereich
  const stehtische = Array.from({ length: 4 }, (_, i) => ({
    pos: [(-0.35 + (i % 2) * 0.3) * b + (i > 1 ? 0.15 * b : 0), 0, (i > 1 ? -0.05 : 0.18) * t] as V3,
    show: i < c.stehtische,
  }))

  // Sideboards an der Rückwand, links beginnend (rechts von der Kabine)
  const sbStart = -b / 2 + 0.95 + (c.kabine && !insel ? 1.65 : 0)
  const sideboards = Array.from({ length: 3 }, (_, i) => ({
    pos: [sbStart + i * 1.75, 0.064, (insel ? -0.3 - 0.4 : -t / 2 + WAND + 0.26)] as V3,
    show: i < c.sideboards && sbStart + i * 1.75 + 0.8 < b / 2 - (c.lounge ? 2.4 : 0.3),
    rot: insel ? Math.PI : 0,
  }))

  // Vitrinen an der linken Seite
  const vitrinen = Array.from({ length: 2 }, (_, i) => ({
    pos: [-b / 2 + 0.45, 0.064, -t / 2 + 2.1 + i * 0.85] as V3,
    show: i < c.vitrinen && -t / 2 + 2.1 + i * 0.85 < t / 2 - 1.3,
  }))

  // Sitzreihen vor dem Großbild, alle schauen zum Bild
  const blick: V3 = c.grossbild !== "keins" ? gb.normal : [0, 0, 1]
  const bildPunkt: V3 = c.grossbild !== "keins" ? [gb.pos[0], 0, gb.pos[2]] : [0, 0, insel ? -0.3 : -t / 2]
  const quer: V3 = [-blick[2], 0, blick[0]]
  const sitzRot = Math.atan2(-blick[0], -blick[2]) + Math.PI
  const proReihe = Math.max(2, Math.min(5, Math.floor((Math.abs(quer[0]) > 0.5 ? b : t) / 0.75) - 2))
  const sitzStart = 2.0
  const stuehle = Array.from({ length: 12 }, (_, i) => {
    const reihe = Math.floor(i / proReihe)
    const n = Math.min(proReihe, c.stuehle - reihe * proReihe)
    const spalte = i % proReihe
    const off = (spalte - (n - 1) / 2) * 0.62
    const tief = sitzStart + reihe * 0.9
    return {
      pos: [bildPunkt[0] + blick[0] * tief + quer[0] * off, 0.064, bildPunkt[2] + blick[2] * tief + quer[2] * off] as V3,
      show: i < c.stuehle,
    }
  })
  const reihen = Math.ceil(c.stuehle / proReihe)
  const baenke = Array.from({ length: 2 }, (_, i) => {
    const tief = sitzStart + (reihen + i) * 0.9 + 0.1
    return {
      pos: [bildPunkt[0] + blick[0] * tief, 0.064, bildPunkt[2] + blick[2] * tief] as V3,
      show: i < c.baenke,
    }
  })

  // Bar vorne rechts
  const barPos: V3 = [b / 2 - 1.55, 0.064, t / 2 - 1.3]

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
  const lounge: V3 = [b / 2 - 1.45, 0, -t / 2 + 1.1]

  return (
    <group>
      {/* Boden mit Alukante */}
      <Block pos={[0, 0.03, 0]} size={[b + 0.04, 0.06, t + 0.04]} color={ALU} metalness={0.7} roughness={0.35} />
      <Block pos={[0, 0.032, 0]} size={[b - 0.02, 0.064, t - 0.02]} color={bodenHex(c.boden)} roughness={c.boden.startsWith("teppich") ? 1 : 0.5} />

      {/* Wände */}
      <Block pos={[0, h / 2, -t / 2 + WAND / 2]} size={[b, h, WAND]} color="#F4F5F6" show={w.hinten} delay={0.15} />
      <Block pos={[-b / 2 + WAND / 2, h / 2, 0]} size={[WAND, h, t]} color="#F4F5F6" show={w.links} delay={0.3} />
      <Block pos={[b / 2 - WAND / 2, h / 2, 0]} size={[WAND, h, t]} color="#F4F5F6" show={w.rechts} delay={0.3} />
      <Block pos={[0, (h + 0.3) / 2, -0.3]} size={[turmB, h + 0.3, 0.24]} color="#F4F5F6" show={insel} delay={0.15} />

      {/* Grafik Rückwand bzw. Turm */}
      <Block pos={[0, rueckH / 2, rueckZ]} size={[rueckB, rueckH, 0.012]} color="#ffffff" map={texRueck} roughness={0.9} show={w.hinten || insel} delay={0.45} />
      {/* Grafik Seitenwände */}
      <Block pos={[-b / 2 + WAND + 0.006, h / 2, WAND / 2]} size={[0.012, h, seitenT]} color="#ffffff" map={texLinks} roughness={0.9} show={w.links} delay={0.5} />
      <Block pos={[b / 2 - WAND - 0.006, h / 2, WAND / 2]} size={[0.012, h, seitenT]} color="#ffffff" map={texRechts} roughness={0.9} show={w.rechts} delay={0.5} />

      {/* Kabine */}
      <Anim pos={[-b / 2 + 0.85, 0, -t / 2 + 0.85]} show={c.kabine && !insel} delay={0.5}>
        <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.5, h, 1.5]} />
          <meshStandardMaterial color="#E6E8EB" roughness={0.8} />
        </mesh>
        <mesh position={[0.25, 1.05, 0.751]}>
          <planeGeometry args={[0.85, 2.05]} />
          <meshStandardMaterial color="#C9CDD2" roughness={0.6} />
        </mesh>
        <mesh position={[0.55, 1.05, 0.76]}>
          <boxGeometry args={[0.03, 0.2, 0.02]} />
          <meshStandardMaterial color="#1b1e23" metalness={0.6} />
        </mesh>
      </Anim>

      {/* Großbild: Display oder Beamer */}
      <Anim pos={stelePos} show={c.grossbild !== "keins" && gbPos === "stele"} delay={0.6}>
        <Stele h={steleH} />
      </Anim>
      <Anim pos={gb.pos} rot={gb.rot} show={c.grossbild === "display"} delay={0.75}>
        <Bildschirm w={gbW} h={gbH} tex={texScreen} />
      </Anim>
      <Anim pos={gb.pos} rot={gb.rot} show={c.grossbild === "beamer"} delay={0.75}>
        <mesh position={[0, 0, 0.005]}>
          <planeGeometry args={[gbW * 1.05, gbH * 1.05]} />
          <meshBasicMaterial map={texScreen} color={texScreen ? "#ffffff" : "#d8dde2"} toneMapped={false} />
        </mesh>
      </Anim>
      {c.grossbild === "beamer" && (
        <group>
          <mesh position={beamerPos} castShadow>
            <boxGeometry args={[0.38, 0.15, 0.32]} />
            <meshStandardMaterial color="#E9EBEE" roughness={0.5} />
          </mesh>
          <mesh position={[beamerPos[0], (beamerPos[1] + traversY) / 2, beamerPos[2]]}>
            <cylinderGeometry args={[0.015, 0.015, traversY - beamerPos[1], 8]} />
            <meshStandardMaterial color="#1b1e23" />
          </mesh>
          <Lichtkegel von={beamerPos} nach={[gb.pos[0], gb.pos[1], gb.pos[2]]} breite={gbW} />
        </group>
      )}

      {/* Screens 55 Zoll */}
      {screens.map((s, i) => (
        <Anim key={`s${i}`} pos={[s.x, screenY, rueckZ + 0.04]} show={s.show && (w.hinten || insel)} delay={0.8 + i * 0.06}>
          <Bildschirm w={1.21} h={0.68} tex={texScreen} />
        </Anim>
      ))}

      {/* Theken */}
      {theken.map((k, i) => (
        <Anim key={`t${i}`} pos={[k.x, 0.064, t / 2 - 0.75]} show={k.show} delay={0.6 + i * 0.08}>
          <Theke front={texFront} />
        </Anim>
      ))}

      {/* Lounge */}
      <Anim pos={lounge} show={c.lounge && b >= 4 && t >= 3} delay={0.8}>
        <Couch bezug={bezug} />
      </Anim>
      <Anim pos={[lounge[0], 0.064, lounge[2] + 1.05]} show={c.lounge && b >= 4 && t >= 3} delay={0.9}>
        <Couchtisch />
      </Anim>

      {/* Stehtische */}
      {stehtische.map((s, i) => (
        <Anim key={`st${i}`} pos={[s.pos[0], 0.064, s.pos[2]]} show={s.show} delay={0.85 + i * 0.06}>
          <Stehtisch husse={c.farbe2} />
        </Anim>
      ))}

      {/* Pflanzen */}
      <Anim pos={[b / 2 - 0.35, 0.064, -t / 2 + 0.35]} show={c.pflanzen} delay={1}>
        <Pflanze seed={3} />
      </Anim>
      <Anim pos={[-b / 2 + 0.35, 0.064, t / 2 - 0.35]} show={c.pflanzen && b >= 5} delay={1.05}>
        <Pflanze seed={7} />
      </Anim>

      {/* Bar */}
      <Anim pos={barPos} show={c.bar && b >= 5} delay={0.7}>
        <Bar front={texFront} farbe={c.farbe1} />
      </Anim>

      {/* Stauraum */}
      {sideboards.map((sb, i) => (
        <Anim key={`sb${i}`} pos={sb.pos} rot={sb.rot} show={sb.show} delay={0.7 + i * 0.06}>
          <Sideboard />
        </Anim>
      ))}
      {vitrinen.map((v, i) => (
        <Anim key={`vi${i}`} pos={v.pos} show={v.show} delay={0.75 + i * 0.06}>
          <Vitrine farbe={c.farbe1} />
        </Anim>
      ))}

      {/* Vortragsbereich */}
      {stuehle.map((st, i) => (
        <Anim key={`ch${i}`} pos={st.pos} rot={sitzRot} show={st.show} delay={0.8 + i * 0.03}>
          <Stuhl />
        </Anim>
      ))}
      {baenke.map((bk, i) => (
        <Anim key={`bk${i}`} pos={bk.pos} rot={sitzRot} show={bk.show} delay={0.9 + i * 0.05}>
          <Bank />
        </Anim>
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
    return () => cam.clearViewOffset()
  }, [camera, size])
  return null
}

export function Booth3D({ c, szene }: { c: StandConfig; szene: Szene }) {
  const controls = useRef<OrbitControlsImpl | null>(null)
  const gangZ = c.tiefe / 2 + 2.1

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [7.5, 4.3, 10.5], fov: 34 }}
      gl={{ antialias: true, preserveDrawingBuffer: true }}
      aria-label="3D-Ansicht deines Messestands. Ziehen zum Drehen."
    >
      <color attach="background" args={[szene.bg]} />
      <fog attach="fog" args={[szene.bg, 20, 38]} />
      <hemisphereLight args={["#ffffff", szene.halle, szene.hemi]} />
      <directionalLight
        position={[6, 10, 6]}
        intensity={szene.nacht ? 0.9 : 1.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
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

      <group position={[0, 0, 0.3]}>
        <Stand c={c} nacht={szene.nacht} />
        {/* Gang mit Passanten */}
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.0015, gangZ]} receiveShadow>
          <planeGeometry args={[60, 3]} />
          <meshStandardMaterial color={szene.gang} roughness={1} />
        </mesh>
        <Passant z={gangZ - 0.6} speed={0.75} phase={4} farbe={szene.nacht ? "#9AA3AD" : "#D5D9DE"} />
        <Passant z={gangZ + 0.5} speed={-0.62} phase={11} farbe={szene.nacht ? "#7E8893" : "#C3C9D0"} />
        <Passant z={gangZ + 0.1} speed={0.9} phase={27} farbe={szene.nacht ? "#8C96A1" : "#CBD0D6"} />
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
      <KameraAbstand c={c} controls={controls} />
      <Bildausschnitt />
    </Canvas>
  )
}

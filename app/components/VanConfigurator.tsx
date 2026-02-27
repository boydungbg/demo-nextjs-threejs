'use client'

import { useState, useRef, useEffect } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Grid, Html } from '@react-three/drei'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'

// Camera presets: position + orbit target
const CAM_TARGET: [number, number, number] = [0, 1.1, -0.3]
const CAM_PRESETS: Record<string, { pos: [number, number, number]; target: [number, number, number] }> = {
  free:   { pos: [-4.5, 3.5, -5.5],  target: CAM_TARGET },
  front:  { pos: [0,    1.8,  8.0],   target: CAM_TARGET },
  back:   { pos: [0,    1.8, -9.0],   target: CAM_TARGET },
  left:   { pos: [-9.0, 1.8, -0.3],  target: CAM_TARGET },
  right:  { pos: [9.0,  1.8, -0.3],  target: CAM_TARGET },
  top:    { pos: [0,    10,  -0.3],   target: CAM_TARGET },
}

const VIEW_PRESETS = [
  { id: 'free',  label: 'Free',   icon: '🔄' },
  { id: 'front', label: 'Front',  icon: '⬆️' },
  { id: 'back',  label: 'Back',   icon: '⬇️' },
  { id: 'left',  label: 'Left',   icon: '◀️' },
  { id: 'right', label: 'Right',  icon: '▶️' },
  { id: 'top',   label: 'Top',    icon: '🔝' },
]

// ─── Dimensions ─────────────────────────────────────────────────────────────
const VAN_W = 2.1
const VAN_H = 2.2
const VAN_L = 4.6
const VAN_FLOOR_Y = 0.0
const BODY_CENTER_Y = VAN_H / 2 + 0.28
const CARGO_FLOOR_Y = 0.28 + 0.06

const INT_W = 1.78
const INT_L = 3.4
const INT_H = 1.88

const SHELF_DEPTH = 0.38
const SHELF_BOARD_T = 0.04
const SHELF_BACK_T = 0.05
const NUM_SHELVES = 3

const ITEM_COLORS = ['#e07b54', '#4e9de0', '#68c97a', '#f5c842', '#c05bd0',
  '#e84040', '#40aae8', '#40b860', '#f09020', '#a860e0', '#2cb0a0', '#d06080']

// ─── Types ───────────────────────────────────────────────────────────────────
interface ShelfUnitProps { side: 'left' | 'right'; visible: boolean }
interface VanExteriorProps { seeThrough: boolean }
interface StorageBoxProps  { seeThrough: boolean }

// ─── Helpers ─────────────────────────────────────────────────────────────────
function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i)
}

// ─── Camera animation controller ─────────────────────────────────────────────
interface CameraControllerProps {
  preset: string
  controlsRef: React.RefObject<OrbitControlsImpl | null>
}
function CameraController({ preset, controlsRef }: CameraControllerProps) {
  const { camera } = useThree()
  const targetPos = useRef(new THREE.Vector3())
  const targetLook = useRef(new THREE.Vector3())
  const animating = useRef(false)
  const progress = useRef(0)
  const fromPos = useRef(new THREE.Vector3())
  const fromLook = useRef(new THREE.Vector3())

  useEffect(() => {
    const p = CAM_PRESETS[preset] ?? CAM_PRESETS.free
    fromPos.current.copy(camera.position)
    fromLook.current.copy(controlsRef.current?.target ?? new THREE.Vector3(...CAM_TARGET))
    targetPos.current.set(...p.pos)
    targetLook.current.set(...p.target)
    progress.current = 0
    animating.current = true
  }, [preset]) // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, delta) => {
    if (!animating.current) return
    progress.current = Math.min(progress.current + delta * 2.2, 1)
    const t = 1 - Math.pow(1 - progress.current, 3)
    camera.position.lerpVectors(fromPos.current, targetPos.current, t)
    if (controlsRef.current) {
      controlsRef.current.target.lerpVectors(fromLook.current, targetLook.current, t)
      controlsRef.current.update()
    }
    if (progress.current >= 1) animating.current = false
  })
  return null
}

// ─── Wheel ───────────────────────────────────────────────────────────────────
function Wheel({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Tyre */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.36, 0.36, 0.24, 32]} />
        <meshStandardMaterial color="#181818" roughness={0.9} />
      </mesh>
      {/* Rim outer */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.24, 0.24, 0.26, 32]} />
        <meshStandardMaterial color="#c0c0c0" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Rim spokes */}
      {range(5).map((i) => (
        <mesh
          key={i}
          rotation={[0, 0, Math.PI / 2]}
          position={[
            0.07 * Math.cos((i / 5) * Math.PI * 2),
            0,
            0.1 * Math.sin((i / 5) * Math.PI * 2),
          ]}
        >
          <boxGeometry args={[0.26, 0.04, 0.04]} />
          <meshStandardMaterial color="#a0a0a0" metalness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

// ─── Van Exterior ─────────────────────────────────────────────────────────────
function VanExterior({ seeThrough }: VanExteriorProps) {
  const op = seeThrough ? 0.10 : 1.0
  const glassOp = seeThrough ? 0.05 : 0.45
  const dw = !seeThrough

  const bodyMat = (
    <meshStandardMaterial color="#dce3ed" roughness={0.4} metalness={0.1}
      opacity={op} transparent depthWrite={dw} side={THREE.DoubleSide} />
  )
  const darkMat = (
    <meshStandardMaterial color="#3a3a3a" roughness={0.6}
      opacity={seeThrough ? 0.08 : 1} transparent depthWrite={dw} />
  )
  const glassMat = (
    <meshStandardMaterial color="#a8d4f0" roughness={0.1} metalness={0.0}
      opacity={glassOp} transparent depthWrite={false} />
  )

  const bodyCX = 0
  const bodyCY = BODY_CENTER_Y
  const bodyCZ = -0.3
  const cabL = 1.2
  const cabH = VAN_H - 0.35
  const cabCZ = bodyCZ + VAN_L / 2 - cabL / 2
  const cabCY = VAN_FLOOR_Y + 0.28 + cabH / 2

  return (
    <group>
      {/* Chassis */}
      <mesh position={[0, 0.14, bodyCZ]} receiveShadow>
        <boxGeometry args={[VAN_W - 0.05, 0.22, VAN_L + 0.2]} />
        {darkMat}
      </mesh>
      {/* Main cargo body */}
      <mesh position={[bodyCX, bodyCY, bodyCZ]} castShadow receiveShadow>
        <boxGeometry args={[VAN_W, VAN_H, VAN_L]} />
        {bodyMat}
      </mesh>
      {/* Cab upper */}
      <mesh position={[bodyCX, cabCY, cabCZ]} castShadow>
        <boxGeometry args={[VAN_W, cabH, cabL]} />
        {bodyMat}
      </mesh>
      {/* Windshield */}
      <mesh position={[0, cabCY + 0.15, cabCZ + cabL / 2 + 0.03]} rotation={[-0.22, 0, 0]} castShadow>
        <boxGeometry args={[VAN_W - 0.3, 0.68, 0.04]} />
        {glassMat}
      </mesh>
      {/* Side windows */}
      <mesh position={[-VAN_W / 2 - 0.01, cabCY + 0.12, cabCZ + 0.05]}>
        <boxGeometry args={[0.04, 0.4, 0.65]} />
        {glassMat}
      </mesh>
      <mesh position={[VAN_W / 2 + 0.01, cabCY + 0.12, cabCZ + 0.05]}>
        <boxGeometry args={[0.04, 0.4, 0.65]} />
        {glassMat}
      </mesh>
      {/* Front bumper */}
      <mesh position={[0, 0.35, cabCZ + cabL / 2 + 0.08]} castShadow>
        <boxGeometry args={[VAN_W - 0.1, 0.22, 0.12]} />
        <meshStandardMaterial color="#555" roughness={0.7} opacity={seeThrough ? 0.1 : 1} transparent depthWrite={dw} />
      </mesh>
      {/* Headlights */}
      {([-0.55, 0.55] as number[]).map((x, i) => (
        <mesh key={i} position={[x, 0.62, cabCZ + cabL / 2 + 0.09]}>
          <boxGeometry args={[0.28, 0.18, 0.04]} />
          <meshStandardMaterial color="#fffff0" emissive="#ffffa0" emissiveIntensity={0.3}
            opacity={seeThrough ? 0.15 : 1} transparent />
        </mesh>
      ))}
      {/* Roof light bar */}
      <mesh position={[0, bodyCY + VAN_H / 2 + 0.04, bodyCZ]}>
        <boxGeometry args={[0.3, 0.06, 2.0]} />
        <meshStandardMaterial color="#9ab2ca" roughness={0.3} metalness={0.4}
          opacity={seeThrough ? 0.15 : 1} transparent />
      </mesh>
      {/* Back door frame */}
      <mesh position={[0, bodyCY, bodyCZ - VAN_L / 2 - 0.01]}>
        <boxGeometry args={[VAN_W, VAN_H, 0.05]} />
        <meshStandardMaterial color="#aab2be" roughness={0.4}
          opacity={op} transparent depthWrite={dw} side={THREE.DoubleSide} />
      </mesh>
      {/* Back door left panel */}
      <mesh position={[-VAN_W / 2 - 0.02, bodyCY, bodyCZ - VAN_L / 2 - 0.05]} rotation={[0, -0.35, 0]}>
        <boxGeometry args={[0.04, VAN_H - 0.1, VAN_W / 2 - 0.08]} />
        <meshStandardMaterial color="#c8cfd8" roughness={0.4}
          opacity={op} transparent depthWrite={dw} />
      </mesh>
      {/* Back door right panel */}
      <mesh position={[VAN_W / 2 + 0.02, bodyCY, bodyCZ - VAN_L / 2 - 0.05]} rotation={[0, 0.35, 0]}>
        <boxGeometry args={[0.04, VAN_H - 0.1, VAN_W / 2 - 0.08]} />
        <meshStandardMaterial color="#c8cfd8" roughness={0.4}
          opacity={op} transparent depthWrite={dw} />
      </mesh>
      {/* Cargo floor */}
      <mesh position={[0, CARGO_FLOOR_Y, bodyCZ]} receiveShadow>
        <boxGeometry args={[VAN_W - 0.12, 0.08, VAN_L - 0.1]} />
        <meshStandardMaterial color="#b0a090" roughness={0.9}
          opacity={seeThrough ? 0.18 : 1} transparent depthWrite={dw} />
      </mesh>
      {/* Wheels */}
      <Wheel position={[-VAN_W / 2 - 0.04, 0.36, bodyCZ + 1.35]} />
      <Wheel position={[VAN_W / 2 + 0.04, 0.36, bodyCZ + 1.35]} />
      <Wheel position={[-VAN_W / 2 - 0.04, 0.36, bodyCZ - 1.1]} />
      <Wheel position={[VAN_W / 2 + 0.04, 0.36, bodyCZ - 1.1]} />
    </group>
  )
}

// ─── Storage Box ─────────────────────────────────────────────────────────────
function StorageBox({ seeThrough }: StorageBoxProps) {
  const BOX_W = INT_W + 0.04
  const BOX_H = INT_H
  const BOX_L = INT_L + 0.08
  const BOX_WALL = 0.05
  const cX = 0
  const cZ = -0.3
  const cY = CARGO_FLOOR_Y + BOX_H / 2
  const op = seeThrough ? 0.07 : 1
  const dw = !seeThrough
  const panelMat = (
    <meshStandardMaterial color="#c4bdb0" roughness={0.85} side={THREE.DoubleSide}
      opacity={op} transparent depthWrite={dw} />
  )
  return (
    <group>
      <mesh position={[cX, CARGO_FLOOR_Y + BOX_WALL / 2, cZ]}>
        <boxGeometry args={[BOX_W, BOX_WALL, BOX_L]} />
        <meshStandardMaterial color="#b5a690" roughness={0.9} opacity={seeThrough ? 0.12 : 1} transparent depthWrite={dw} />
      </mesh>
      <mesh position={[cX, CARGO_FLOOR_Y + BOX_H - BOX_WALL / 2, cZ]}>
        <boxGeometry args={[BOX_W, BOX_WALL, BOX_L]} />
        {panelMat}
      </mesh>
      <mesh position={[cX, cY, cZ + BOX_L / 2 - BOX_WALL / 2]}>
        <boxGeometry args={[BOX_W, BOX_H, BOX_WALL]} />
        {panelMat}
      </mesh>
      <mesh position={[-BOX_W / 2 + BOX_WALL / 2, cY, cZ]}>
        <boxGeometry args={[BOX_WALL, BOX_H, BOX_L]} />
        {panelMat}
      </mesh>
      <mesh position={[BOX_W / 2 - BOX_WALL / 2, cY, cZ]}>
        <boxGeometry args={[BOX_WALL, BOX_H, BOX_L]} />
        {panelMat}
      </mesh>
      {[
        [-BOX_W / 2, cZ + BOX_L / 2],
        [BOX_W / 2, cZ + BOX_L / 2],
        [-BOX_W / 2, cZ - BOX_L / 2],
        [BOX_W / 2, cZ - BOX_L / 2],
      ].map(([tx, tz], i) => (
        <mesh key={i} position={[tx, cY, tz]}>
          <boxGeometry args={[0.04, BOX_H, 0.04]} />
          <meshStandardMaterial color="#888" metalness={0.5} roughness={0.4} opacity={seeThrough ? 0.18 : 1} transparent />
        </mesh>
      ))}
    </group>
  )
}

// ─── Single Box Item ─────────────────────────────────────────────────────────
interface BoxItemProps {
  position: [number, number, number]
  size: [number, number, number]
  color: string
}

function BoxItem({ position, size, color }: BoxItemProps) {
  const [hovered, setHovered] = useState(false)
  return (
    <mesh
      position={position}
      castShadow
      receiveShadow
      onPointerOver={() => setHovered(true)}
      onPointerOut={() => setHovered(false)}
    >
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={hovered ? '#ffffff' : color}
        roughness={0.6}
        emissive={color}
        emissiveIntensity={hovered ? 0.4 : 0.0}
      />
    </mesh>
  )
}

// ─── Shelf Unit (left or right) ──────────────────────────────────────────────
function ShelfUnit({ side, visible }: ShelfUnitProps) {
  if (!visible) return null

  const BOX_W = (INT_W + 0.04) / 2
  const BOX_WALL = 0.05
  const cZ = -0.3
  const floorY = CARGO_FLOOR_Y + BOX_WALL

  // In which X direction is the unit attached
  const sign = side === 'left' ? -1 : 1

  // X position of the back panel (against the wall)
  const wallInnerX = sign * (BOX_W - BOX_WALL)
  const backPanelX = wallInnerX - sign * (SHELF_BACK_T / 2)

  // Unit spans the interior except a small front margin
  const unitLength = INT_L - 0.1

  // Upright posts at regular Z intervals
  const postZs = [-1.35, -0.7, 0.0, 0.7, 1.35].filter((z) => Math.abs(z) <= unitLength / 2)

  // Shelf Y positions
  const shelfYs = range(NUM_SHELVES).map((i) => floorY + 0.05 + i * ((INT_H - 0.12) / NUM_SHELVES))

  // Items per shelf row (along Z)
  const itemZCount = 5
  const itemZStep = unitLength / itemZCount
  const firstItemZ = cZ - (unitLength / 2) + itemZStep / 2
  // item dimensions: [depth into van, height, length along van]
  const itemSize: [number, number, number] = [0.22, 0.28, itemZStep * 0.72]

  const colorOffset = side === 'left' ? 0 : 6

  return (
    <group>
      {/* Back panel */}
      <mesh position={[backPanelX, floorY + INT_H / 2, cZ]} castShadow>
        <boxGeometry args={[SHELF_BACK_T, INT_H, unitLength]} />
        <meshStandardMaterial color="#9a8a78" roughness={0.85} />
      </mesh>

      {/* Upright posts */}
      {postZs.map((z, i) => (
        <mesh
          key={'post-' + i}
          position={[backPanelX - sign * (SHELF_DEPTH / 2 + SHELF_BACK_T / 2), floorY + INT_H / 2, cZ + z]}
          castShadow
        >
          <boxGeometry args={[0.05, INT_H, 0.05]} />
          <meshStandardMaterial color="#6a5a4a" metalness={0.3} roughness={0.6} />
        </mesh>
      ))}

      {/* Shelf boards */}
      {shelfYs.map((sy, si) => (
        <mesh
          key={'shelf-' + si}
          position={[backPanelX - sign * (SHELF_DEPTH / 2 + SHELF_BACK_T / 2 - 0.02), sy, cZ]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[SHELF_DEPTH, SHELF_BOARD_T, unitLength]} />
          <meshStandardMaterial color="#8b6f47" roughness={0.8} />
        </mesh>
      ))}

      {/* Items on shelves */}
      {shelfYs.map((sy, si) =>
        range(itemZCount).map((zi) => {
          const itemX =
            backPanelX -
            sign * (SHELF_BACK_T / 2 + itemSize[0] / 2 + 0.03)
          const itemY = sy + SHELF_BOARD_T / 2 + itemSize[1] / 2
          const itemZ = firstItemZ + zi * itemZStep
          const colorIdx = (colorOffset + si * itemZCount + zi) % ITEM_COLORS.length
          return (
            <BoxItem
              key={`${side}-${si}-${zi}`}
              position={[itemX, itemY, itemZ]}
              size={itemSize}
              color={ITEM_COLORS[colorIdx]}
            />
          )
        })
      )}

      {/* Label */}
      <Html
        position={[
          backPanelX - sign * (SHELF_DEPTH * 0.5 + SHELF_BACK_T),
          floorY + INT_H + 0.1,
          cZ,
        ]}
        center
        distanceFactor={6}
      >
        <div
          style={{
            background: side === 'left' ? 'rgba(78,157,224,0.92)' : 'rgba(96,180,100,0.92)',
            color: '#fff',
            padding: '3px 10px',
            borderRadius: 6,
            fontWeight: 700,
            fontSize: 13,
            letterSpacing: 1,
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
          }}
        >
          {side === 'left' ? '◀ LEFT RACK' : 'RIGHT RACK ▶'}
        </div>
      </Html>
    </group>
  )
}

// ─── Scene ───────────────────────────────────────────────────────────────────
interface SceneProps {
  showLeft: boolean
  showRight: boolean
  seeThrough: boolean
  camPreset: string
}

function Scene({ showLeft, showRight, seeThrough, camPreset }: SceneProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null)

  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight
        position={[5, 8, 5]}
        intensity={1.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={30}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-3}
      />
      <directionalLight position={[-4, 3, -4]} intensity={0.5} />
      <pointLight position={[0, 2, -1]} intensity={0.6} color="#fff5e0" />

      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#c4cdd6" roughness={1} />
      </mesh>
      <Grid
        position={[0, 0, 0]}
        args={[30, 30]}
        cellSize={0.5}
        cellThickness={0.5}
        cellColor="#9ba8b5"
        sectionSize={2.5}
        sectionThickness={1}
        sectionColor="#6a7a8a"
        fadeDistance={18}
        fadeStrength={1.5}
      />

      <CameraController preset={camPreset} controlsRef={controlsRef} />

      <VanExterior seeThrough={seeThrough} />
      <StorageBox seeThrough={seeThrough} />
      <ShelfUnit side="left" visible={showLeft} />
      <ShelfUnit side="right" visible={showRight} />

      <OrbitControls
        ref={controlsRef}
        target={CAM_TARGET}
        minDistance={2}
        maxDistance={14}
        maxPolarAngle={Math.PI / 2 + 0.1}
        enableDamping
        dampingFactor={0.07}
      />
    </>
  )
}

// ─── UI helpers ──────────────────────────────────────────────────────────────
interface ToggleButtonProps {
  label: string
  active: boolean
  color: string
  onClick: () => void
}
function ToggleButton({ label, active, color, onClick }: ToggleButtonProps) {
  return (
    <button
      onClick={onClick}
      style={{
        background: active ? color : 'rgba(255,255,255,0.07)',
        color: active ? '#fff' : '#7a92aa',
        border: `1.5px solid ${active ? color : 'rgba(255,255,255,0.12)'}`,
        borderRadius: 8,
        padding: '8px 16px',
        fontWeight: 700,
        fontSize: 13,
        cursor: 'pointer',
        boxShadow: active ? `0 3px 12px ${color}55` : 'none',
        transition: 'all 0.18s ease',
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        whiteSpace: 'nowrap',
      }}
    >
      <span>{active ? '👁' : '🙈'}</span>
      {label}
    </button>
  )
}

interface ViewBtnProps { id: string; label: string; icon: string; active: boolean; onClick: () => void }
function ViewBtn({ label, icon, active, onClick }: ViewBtnProps) {
  return (
    <button
      onClick={onClick}
      style={{
        background: active ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.05)',
        color: active ? '#fff' : '#7a92aa',
        border: `1.5px solid ${active ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.1)'}`,
        borderRadius: 8,
        padding: '6px 12px',
        fontWeight: 600,
        fontSize: 11,
        cursor: 'pointer',
        transition: 'all 0.15s',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        minWidth: 48,
      }}
    >
      <span style={{ fontSize: 16, lineHeight: 1 }}>{icon}</span>
      <span>{label}</span>
    </button>
  )
}

// ─── Main Export ─────────────────────────────────────────────────────────────
export default function VanConfigurator() {
  const [showLeft, setShowLeft] = useState(true)
  const [showRight, setShowRight] = useState(true)
  const [seeThrough, setSeeThrough] = useState(true)
  const [camPreset, setCamPreset] = useState('free')

  return (
    <div
      style={{
        width: '100%',
        height: '100vh',
        background: 'linear-gradient(160deg, #1a2535 0%, #2d3e52 100%)',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Segoe UI', Arial, sans-serif",
      }}
    >
      {/* ── Header ── */}
      <div
        style={{
          padding: '12px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#fff', letterSpacing: 1 }}>
            🚐 Van Storage Configurator
          </h1>
          <p style={{ margin: 0, fontSize: 12, color: '#8da8c4', marginTop: 2 }}>
            3D view · Drag to rotate · Scroll to zoom
          </p>
        </div>

        {/* Rack toggles + X-Ray */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ color: '#8da8c4', fontSize: 12 }}>Racks:</span>
          <ToggleButton label="Left Rack"  active={showLeft}  color="#4e9de0" onClick={() => setShowLeft(v => !v)} />
          <ToggleButton label="Right Rack" active={showRight} color="#60b464" onClick={() => setShowRight(v => !v)} />

          <div style={{ width: 1, height: 26, background: 'rgba(255,255,255,0.1)', margin: '0 2px' }} />

          <button
            onClick={() => setSeeThrough(v => !v)}
            style={{
              background: seeThrough ? 'rgba(255,200,60,0.22)' : 'rgba(255,255,255,0.07)',
              color: seeThrough ? '#ffd060' : '#7a92aa',
              border: `1.5px solid ${seeThrough ? '#ffd060' : 'rgba(255,255,255,0.12)'}`,
              borderRadius: 8,
              padding: '8px 16px',
              fontWeight: 700,
              fontSize: 13,
              cursor: 'pointer',
              boxShadow: seeThrough ? '0 3px 14px rgba(255,200,60,0.35)' : 'none',
              transition: 'all 0.18s ease',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              whiteSpace: 'nowrap',
            }}
          >
            <span>{seeThrough ? '🔍' : '🚐'}</span>
            X-Ray {seeThrough ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* ── Camera view bar ── */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          padding: '7px 22px',
          alignItems: 'center',
          background: 'rgba(0,0,0,0.2)',
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          flexWrap: 'wrap',
        }}
      >
        <span style={{ color: '#8da8c4', fontSize: 12, marginRight: 4 }}>📷 View:</span>
        {VIEW_PRESETS.map(v => (
          <ViewBtn
            key={v.id}
            id={v.id}
            label={v.label}
            icon={v.icon}
            active={camPreset === v.id}
            onClick={() => setCamPreset(v.id)}
          />
        ))}

        {/* Status badges */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {[
            { label: 'LEFT',  on: showLeft,   color: '#4e9de0' },
            { label: 'RIGHT', on: showRight,  color: '#60b464' },
            { label: 'X-RAY', on: seeThrough, color: '#ffd060' },
          ].map(({ label, on, color }) => (
            <div key={label} style={{
              padding: '2px 10px',
              borderRadius: 5,
              background: on ? `${color}22` : 'rgba(255,255,255,0.04)',
              color: on ? color : '#3d5468',
              fontSize: 11,
              fontWeight: 700,
              border: `1px solid ${on ? color + '44' : 'transparent'}`,
            }}>
              {label}: {on ? 'ON' : 'OFF'}
            </div>
          ))}
        </div>
      </div>

      {/* ── 3D Canvas ── */}
      <div style={{ flex: 1, position: 'relative' }}>
        <Canvas
          shadows
          camera={{ position: [-4.5, 3.5, -5.5], fov: 45 }}
          gl={{ antialias: true, alpha: false }}
          style={{ background: 'transparent' }}
        >
          <Scene
            showLeft={showLeft}
            showRight={showRight}
            seeThrough={seeThrough}
            camPreset={camPreset}
          />
        </Canvas>

        {/* Controls hint */}
        <div
          style={{
            position: 'absolute',
            bottom: 16,
            right: 16,
            background: 'rgba(20,30,45,0.75)',
            borderRadius: 10,
            padding: '9px 14px',
            color: '#8da8c4',
            fontSize: 11,
            lineHeight: 1.8,
            backdropFilter: 'blur(6px)',
            border: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          <div>🖱 Left drag — rotate</div>
          <div>🖱 Right drag — pan</div>
          <div>⚙ Scroll — zoom</div>
        </div>
      </div>
    </div>
  )
}

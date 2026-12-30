import * as React from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { toast } from 'sonner'
import { Camera, Layers3, Pause, Play, Scissors, Sun, Grid3x3, Box as BoxIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/controls'
import { Tooltip } from '@/components/ui/menu'
import { rotateElement, scaleElement, translateElement } from '../model/components'
import { boundsOf, shapeCorners, shapeCenter } from '../model/shapes'
import { formatLength } from '../model/units'
import type { Part, PartCategory, V3 } from '../model/types'
import type { StudioMaterial } from '../types'
import { useEditor, type Display3D } from '../store/editor-store'
import { downloadBlob } from '../store/model-db'
import { useStudio } from '../store/studio-store'
import { generateCached, useGenerated, useHiddenLayers } from './state'
import { buildGeometry, geometryKey, makeMaterial, partMatrix, toModel, toWorld, visualFor, visualKey } from './three-geometry'

/* ---------------------------------------------------------- Constants */
const EXPLODE: Partial<Record<PartCategory, number>> = {
  foundation: -1800, 'anchor-bolt': -1200, 'base-plate': -700,
  rafter: 1200, truss: 1200, beam: 600, 'eave-strut': 2000, purlin: 2400, bracing: 1800,
  'roof-sheet': 4200, skylight: 4200, gutter: 3600, downpipe: 3000,
  girt: 1600, 'wall-panel': 3200, door: 3600, shutter: 3600, window: 3600, vent: 3600, louver: 3600,
}
const ORDER: PartCategory[] = ['foundation', 'anchor-bolt', 'base-plate', 'column', 'rafter', 'truss', 'beam', 'bracing', 'eave-strut', 'purlin', 'girt', 'wall-panel', 'door', 'shutter', 'window', 'vent', 'louver', 'roof-sheet', 'skylight', 'gutter', 'downpipe', 'stair', 'platform', 'handrail', 'ladder', 'walkway', 'partition', 'connection-plate', 'stiffener', 'custom']
const PRESETS: Record<string, [number, number, number]> = {
  iso: [-1, 0.9, 1.15], front: [0, 0.0001, 1], rear: [0, 0.0001, -1], left: [-1, 0.0001, 0], right: [1, 0.0001, 0], top: [0.0001, 1, 0.0002], bottom: [0.0001, -1, 0.0002],
}
const CAMERA_PRESETS = [['iso', 'Iso'], ['front', 'Front'], ['rear', 'Rear'], ['left', 'Left'], ['right', 'Right'], ['top', 'Top'], ['bottom', 'Bottom']] as const
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Visual = StudioMaterial['visual']
/** Visual-only transitions for placed elements and changed materials. The model and the instance matrices are never altered. */
interface PartMotion {
  kind: 'enter' | 'fade'
  t0: number
  from?: Visual
  to?: Visual
}
const MOTION_MS = 450
const TMP_COLOUR = new THREE.Color()
interface Batch {
  key: string
  geometry: THREE.BufferGeometry
  material: THREE.Material
  category: PartCategory
  dir: [number, number, number]
  parts: Part[]
  selected: boolean
  motion?: PartMotion
}

/* --------------------------------------------------------------- Root */
export default function Viewport3D() {
  const display = useEditor((s) => s.display)
  const setDisplay = useEditor((s) => s.setDisplay)
  const tool = useEditor((s) => s.tool)
  const projectId = useEditor((s) => s.projectId)
  const project = useStudio((s) => s.projects.find((p) => p.id === projectId))
  const [lost, setLost] = React.useState(false)
  const [mount, setMount] = React.useState(0)
  const [assembly, setAssembly] = React.useState<{ t0: number } | null>(null)
  const [measure, setMeasure] = React.useState<V3[]>([])
  const glRef = React.useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = React.useRef<THREE.Scene | null>(null)
  const cameraRef = React.useRef<THREE.Camera | null>(null)
  const units = useEditor((s) => s.model?.units.display ?? 'mm')
  React.useEffect(() => setMeasure([]), [tool])

  const capture = () => {
    const gl = glRef.current
    const scene = sceneRef.current
    const cam = cameraRef.current
    if (!gl || !scene || !cam) return
    const bg = scene.background
    scene.background = new THREE.Color('#f4f3f0')
    gl.render(scene, cam)
    gl.domElement.toBlob((b) => {
      scene.background = bg
      if (!b) return void toast.error('Image capture failed')
      downloadBlob(b, `${project?.number.replace(/[\\/:*?"<>|]+/g, '-') ?? 'design'}-3d-view.png`)
      toast.success('3D image saved', { description: 'Raster illustration (not to scale).' })
    }, 'image/png')
  }
  const measured = measure.length === 2 ? Math.hypot(measure[1]![0] - measure[0]![0], measure[1]![1] - measure[0]![1], measure[1]![2] - measure[0]![2]) : null

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden bg-[radial-gradient(ellipse_at_top,var(--card),var(--muted))]">
      {lost ? (
        <div className="grid h-full place-items-center p-6 text-center">
          <div className="grid max-w-sm justify-items-center gap-3">
            <p className="text-[13px] text-muted-foreground">The browser reset the 3D graphics context (often after the GPU is busy or the computer slept).</p>
            <Button variant="outline" onClick={() => { setLost(false); setMount((n) => n + 1) }}>Restart 3D view</Button>
          </div>
        </div>
      ) : (
        <Canvas
          key={mount}
          shadows="percentage"
          dpr={[1, 2]}
          gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}
          onCreated={({ gl, scene, camera }) => {
            gl.localClippingEnabled = true
            gl.toneMapping = THREE.ACESFilmicToneMapping
            glRef.current = gl
            sceneRef.current = scene
            cameraRef.current = camera
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault()
              setLost(true)
            })
          }}
          onPointerMissed={(e) => {
            if (e.type === 'click' && useEditor.getState().tool === 'select') useEditor.getState().select([])
          }}
          aria-label="3D view"
        >
          <Scene assembly={assembly} onAssemblyDone={() => setAssembly(null)} onMeasure={(p) => setMeasure((m) => (m.length >= 2 ? [p] : [...m, p]))} measure={measure} cameraRef={cameraRef} />
        </Canvas>
      )}
      <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-wrap items-start justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap gap-1 rounded-md border border-border bg-card/90 p-1 shadow-card backdrop-blur">
          {CAMERA_PRESETS.map(([p, label]) => (
            <Button key={p} size="xs" variant="ghost" aria-label={`${label} view`} onClick={() => useEditor.getState().requestCamera(p)}>
              {label}
            </Button>
          ))}
          <Button size="xs" variant="ghost" onClick={() => useEditor.getState().requestFit()}>
            Fit
          </Button>
          <Segmented size="sm" ariaLabel="Projection" value={display.projection} onValueChange={(v) => setDisplay({ projection: v })} options={[{ value: 'perspective', label: 'Persp' }, { value: 'orthographic', label: 'Ortho' }]} />
        </div>
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-md border border-border bg-card/90 p-1 shadow-card backdrop-blur">
          <Segmented size="sm" ariaLabel="Display mode" value={display.mode} onValueChange={(v) => setDisplay({ mode: v as Display3D['mode'] })} options={[{ value: 'solid', label: 'Solid' }, { value: 'wireframe', label: 'Wire' }, { value: 'xray', label: 'X-ray' }]} />
          <Toggle on={display.edges} onClick={() => setDisplay({ edges: !display.edges })} label="Edges" icon={<BoxIcon />} />
          <Toggle on={display.shadows} onClick={() => setDisplay({ shadows: !display.shadows })} label="Shadows" icon={<Sun />} />
          <Toggle on={display.grid} onClick={() => setDisplay({ grid: !display.grid })} label="Ground grid" icon={<Grid3x3 />} />
          <Tooltip content="Save the 3D view as a PNG image (raster)">
            <Button size="icon-xs" variant="ghost" onClick={capture} aria-label="Capture 3D image">
              <Camera />
            </Button>
          </Tooltip>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-wrap items-end justify-between gap-2">
        <AxisTriad cameraRef={cameraRef} />
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-md border border-border bg-card/90 px-2 py-1.5 text-[11.5px] shadow-card backdrop-blur">
          <span className="flex items-center gap-1.5 font-semibold text-muted-foreground"><Scissors className="size-3.5" aria-hidden /> Section</span>
          <select value={display.clip.axis ?? ''} onChange={(e) => setDisplay({ clip: { ...display.clip, axis: (e.target.value || null) as Display3D['clip']['axis'] } })} className="rounded border border-border bg-background px-1 py-0.5" aria-label="Section clipping axis">
            <option value="">Off</option>
            <option value="x">Cut X</option>
            <option value="y">Cut Y</option>
            <option value="z">Cut Z</option>
          </select>
          {display.clip.axis && <input type="range" min={0.02} max={0.98} step={0.01} value={display.clip.pos} onChange={(e) => setDisplay({ clip: { ...display.clip, pos: Number(e.target.value) } })} aria-label="Section position" className="w-24 accent-[var(--primary)]" />}
          <span className="ml-1 flex items-center gap-1.5 font-semibold text-muted-foreground"><Layers3 className="size-3.5" aria-hidden /> Explode</span>
          <input type="range" min={0} max={1} step={0.01} value={display.explode} onChange={(e) => setDisplay({ explode: Number(e.target.value) })} aria-label="Exploded view" className="w-24 accent-[var(--primary)]" />
          <Tooltip content={assembly ? 'Stop the assembly sequence' : 'Play the assembly sequence'}>
            <Button size="icon-xs" variant={assembly ? 'secondary' : 'ghost'} onClick={() => setAssembly(assembly ? null : { t0: performance.now() })} aria-label="Assembly sequence">
              {assembly ? <Pause /> : <Play />}
            </Button>
          </Tooltip>
        </div>
      </div>
      {tool === 'measure' && (
        <div className="absolute top-14 left-2 rounded-md border border-primary bg-popover px-3 py-2 text-[12px] shadow-overlay" role="status">
          {measured !== null ? (
            <>
              <p className="font-semibold tabular-nums">{formatLength(measured, units)}</p>
              <p className="text-muted-foreground tabular-nums">ΔX {formatLength(Math.abs(measure[1]![0] - measure[0]![0]), units)} · ΔY {formatLength(Math.abs(measure[1]![1] - measure[0]![1]), units)} · ΔZ {formatLength(Math.abs(measure[1]![2] - measure[0]![2]), units)}</p>
            </>
          ) : (
            <p className="text-muted-foreground">Click two points on the model to measure.</p>
          )}
        </div>
      )}
    </div>
  )
}

function Toggle({ on, onClick, label, icon }: { on: boolean; onClick: () => void; label: string; icon: React.ReactNode }) {
  return (
    <Tooltip content={label}>
      <Button size="icon-xs" variant={on ? 'secondary' : 'ghost'} onClick={onClick} aria-pressed={on} aria-label={label}>
        {icon}
      </Button>
    </Tooltip>
  )
}

/* -------------------------------------------------------------- Scene */
const ControlsCtx = React.createContext<React.RefObject<OrbitControls | null>>({ current: null })

function Scene({ assembly, onAssemblyDone, onMeasure, measure, cameraRef }: { assembly: { t0: number } | null; onAssemblyDone: () => void; onMeasure: (p: V3) => void; measure: V3[]; cameraRef: React.RefObject<THREE.Camera | null> }) {
  const gen = useGenerated()
  const display = useEditor((s) => s.display)
  const materials = useStudio((s) => s.materials)
  const selection = useEditor((s) => s.selection)
  const hidden = useHiddenLayers()
  const controls = React.useRef<OrbitControls | null>(null)
  const geoCache = React.useRef(new Map<string, THREE.BufferGeometry>())
  const matCache = React.useRef(new Map<string, THREE.MeshStandardMaterial>())
  // Last rendered visual per part (null until the first build, so opening a design never animates).
  const seen = React.useRef<Map<string, Visual> | null>(null)
  const motions = React.useRef(new Map<string, PartMotion>())
  const [motionTick, setMotionTick] = React.useState(0)
  const highlight = React.useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#e2793c', emissive: '#b4541c', emissiveIntensity: 0.45, roughness: 0.45, metalness: 0.2 })
    m.userData.baseOpacity = 1
    return m
  }, [])
  const bounds = React.useMemo(() => {
    if (!gen) return { center: new THREE.Vector3(), radius: 10, box: new THREE.Box3() }
    const b = new THREE.Box3(new THREE.Vector3(...toWorld(gen.bounds.min)), new THREE.Vector3(...toWorld(gen.bounds.min)))
    b.expandByPoint(new THREE.Vector3(...toWorld(gen.bounds.max)))
    return { center: b.getCenter(new THREE.Vector3()), radius: Math.max(1, b.getSize(new THREE.Vector3()).length() / 2), box: b }
  }, [gen])

  const batches = React.useMemo<Batch[]>(() => {
    if (!gen) return []
    const matMap = new Map(materials.map((m) => [m.id, m]))
    const sel = new Set(selection)
    const cx = (gen.bounds.min[0] + gen.bounds.max[0]) / 2
    const cy = (gen.bounds.min[1] + gen.bounds.max[1]) / 2
    const groups = new Map<string, Batch>()
    const used = new Set<string>()
    const usedFades = new Set<string>()
    const now = performance.now()
    const animate = seen.current !== null && !reduceMotion()
    const before = seen.current ?? new Map<string, Visual>()
    const after = new Map<string, Visual>()
    for (const p of gen.parts) {
      const v = visualFor(p, matMap)
      const vk = visualKey(v)
      const was = before.get(p.id)
      after.set(p.id, v)
      if (p.hidden || hidden.has(p.layerId)) continue
      const gk = geometryKey(p.shape)
      used.add(gk)
      let geometry = geoCache.current.get(gk)
      if (!geometry) {
        geometry = buildGeometry(p.shape)
        geoCache.current.set(gk, geometry)
      }
      const isSel = sel.has(p.elementId ?? p.id)
      let mo = motions.current.get(p.id)
      if (!mo && animate) {
        if (!was && p.elementId) mo = { kind: 'enter', t0: now }
        else if (was && !isSel && visualKey(was) !== vk) mo = { kind: 'fade', t0: now, from: was, to: v }
        if (mo) motions.current.set(p.id, mo)
      }
      let material: THREE.Material | undefined = isSel ? highlight : matCache.current.get(vk)
      let motionKey = mo ? `${mo.kind}@${mo.t0}` : ''
      if (mo?.kind === 'fade' && mo.from && !isSel) {
        // A material of its own, so the colour can blend without touching other parts.
        motionKey = `fade|${mo.t0}|${visualKey(mo.from)}|${vk}`
        let fm = matCache.current.get(motionKey)
        if (!fm) {
          fm = makeMaterial(v)
          fm.color.set(mo.from.colour)
          matCache.current.set(motionKey, fm)
        }
        usedFades.add(motionKey)
        material = fm
      }
      if (!material) {
        const mm = makeMaterial(v)
        matCache.current.set(vk, mm)
        material = mm
      }
      const amount = EXPLODE[p.category] ?? 0
      const c = shapeCenter(p.shape)
      const outward = p.category === 'wall-panel' || p.category === 'girt' || ['door', 'shutter', 'window', 'vent', 'louver'].includes(p.category) || (p.category === 'bracing' && p.id.startsWith('brc:wall'))
      let dir: [number, number, number] = [0, 0, Math.sign(amount)]
      if (outward && gen.key) {
        const dx = c[0] - cx
        const dy = c[1] - cy
        const W = gen.bounds.max[0] - gen.bounds.min[0]
        const L = gen.bounds.max[1] - gen.bounds.min[1]
        dir = Math.abs(dx) / W > Math.abs(dy) / L ? [Math.sign(dx), 0, 0] : [0, Math.sign(dy), 0]
      }
      const key = `${gk}|${isSel ? 'sel' : vk}|${p.category}|${dir.join(',')}${motionKey ? `|${motionKey}` : ''}`
      const b = groups.get(key) ?? { key, geometry, material, category: p.category, dir, parts: [], selected: isSel, motion: mo }
      b.parts.push(p)
      groups.set(key, b)
    }
    for (const [k, g] of geoCache.current) if (!used.has(k)) {
      g.dispose()
      geoCache.current.delete(k)
    }
    for (const [k, m] of matCache.current) if (k.startsWith('fade|') && !usedFades.has(k)) {
      m.dispose()
      matCache.current.delete(k)
    }
    seen.current = after
    return [...groups.values()]
  }, [gen, materials, selection, hidden, highlight, motionTick]) // eslint-disable-line react-hooks/exhaustive-deps

  // Finished transitions rejoin the shared batches.
  React.useEffect(() => {
    if (!motions.current.size) return
    const id = window.setTimeout(() => {
      const now = performance.now()
      for (const [k, m] of motions.current) if (now - m.t0 >= MOTION_MS) motions.current.delete(k)
      setMotionTick((t) => t + 1)
    }, MOTION_MS + 40)
    return () => window.clearTimeout(id)
  }, [batches])

  React.useEffect(() => () => {
    for (const g of geoCache.current.values()) g.dispose()
    for (const m of matCache.current.values()) m.dispose()
    highlight.dispose()
  }, [highlight])

  /* Display mode and clipping on all materials */
  const clip = React.useMemo(() => {
    const { axis, pos } = display.clip
    if (!axis || !gen) return null
    const lo = gen.bounds.min
    const hi = gen.bounds.max
    const i = axis === 'x' ? 0 : axis === 'y' ? 1 : 2
    const c = (lo[i]! + (hi[i]! - lo[i]!) * pos) / 1000
    return axis === 'x' ? new THREE.Plane(new THREE.Vector3(-1, 0, 0), c) : axis === 'y' ? new THREE.Plane(new THREE.Vector3(0, 0, 1), c) : new THREE.Plane(new THREE.Vector3(0, -1, 0), c)
  }, [display.clip, gen])
  React.useEffect(() => {
    const all = [...matCache.current.values(), highlight]
    for (const m of all) {
      const base = (m.userData.baseOpacity as number) ?? 1
      m.wireframe = display.mode === 'wireframe'
      m.transparent = display.mode === 'xray' || base < 1
      m.opacity = display.mode === 'xray' ? Math.min(base, 0.22) : base
      m.depthWrite = display.mode !== 'xray'
      m.clippingPlanes = clip ? [clip] : null
      m.clipShadows = true
      m.needsUpdate = true
    }
  }, [display.mode, clip, batches, highlight])

  return (
    <ControlsCtx.Provider value={controls}>
      <CameraRig bounds={bounds} controls={controls} cameraRef={cameraRef} />
      <EnvironmentLight />
      <hemisphereLight args={['#f4f6fb', '#7d7468', 0.55]} />
      <SunLight center={bounds.center} radius={bounds.radius} shadows={display.shadows} />
      {display.grid && <Ground bounds={bounds} shadows={display.shadows} />}
      <group rotation-x={-Math.PI / 2} scale={0.001}>
        {batches.map((b) => (
          <BatchMesh key={b.key} batch={b} shadows={display.shadows} edges={display.edges && display.mode !== 'wireframe'} explode={display.explode} assembly={assembly} onMeasure={onMeasure} />
        ))}
        {measure.length > 0 && <MeasureMarks points={measure} />}
      </group>
      <AssemblyClock assembly={assembly} onDone={onAssemblyDone} />
      <Gizmo />
    </ControlsCtx.Provider>
  )
}

function SunLight({ center, radius, shadows }: { center: THREE.Vector3; radius: number; shadows: boolean }) {
  const ref = React.useRef<THREE.DirectionalLight>(null)
  const scene = useThree((s) => s.scene)
  React.useEffect(() => {
    const l = ref.current
    if (!l) return
    l.target.position.copy(center)
    scene.add(l.target)
    const cam = l.shadow.camera
    cam.left = -radius * 1.4
    cam.right = radius * 1.4
    cam.top = radius * 1.4
    cam.bottom = -radius * 1.4
    cam.near = 0.1
    cam.far = radius * 8
    cam.updateProjectionMatrix()
    return () => {
      scene.remove(l.target)
    }
  }, [center, radius, scene])
  return <directionalLight ref={ref} position={[center.x + radius * 0.9, center.y + radius * 2, center.z + radius * 1.3]} intensity={1.6} castShadow={shadows} shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} />
}

function EnvironmentLight() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  React.useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const env = pmrem.fromScene(room, 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.55
    return () => {
      scene.environment = null
      env.dispose()
      pmrem.dispose()
      room.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    }
  }, [gl, scene])
  return null
}

function Ground({ bounds, shadows }: { bounds: { center: THREE.Vector3; radius: number }; shadows: boolean }) {
  const size = Math.max(20, Math.ceil(bounds.radius * 3))
  return (
    <group position={[bounds.center.x, -0.002, bounds.center.z]}>
      <mesh rotation-x={-Math.PI / 2} receiveShadow={shadows}>
        <planeGeometry args={[size * 2, size * 2]} />
        <shadowMaterial opacity={0.18} transparent />
      </mesh>
      <gridHelper args={[size * 2, size * 2, '#9aa0a6', '#c9ccd0']} position-y={0.001} material-transparent material-opacity={0.45} />
    </group>
  )
}

/* Instanced batch with optional merged edges and exploded / assembly offsets. */
function BatchMesh({ batch, shadows, edges, explode, assembly, onMeasure }: { batch: Batch; shadows: boolean; edges: boolean; explode: number; assembly: { t0: number } | null; onMeasure: (p: V3) => void }) {
  const ref = React.useRef<THREE.InstancedMesh>(null)
  const group = React.useRef<THREE.Group>(null)
  const current = React.useRef(explode)
  React.useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    batch.parts.forEach((p, i) => mesh.setMatrixAt(i, partMatrix(p.shape, m)))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    mesh.computeBoundingBox()
  }, [batch])
  const edgeGeo = React.useMemo(() => {
    if (!edges) return null
    const base = new THREE.EdgesGeometry(batch.geometry, 25)
    const src = base.getAttribute('position') as THREE.BufferAttribute
    const out = new Float32Array(src.count * 3 * batch.parts.length)
    const v = new THREE.Vector3()
    const m = new THREE.Matrix4()
    batch.parts.forEach((p, i) => {
      partMatrix(p.shape, m)
      for (let k = 0; k < src.count; k++) {
        v.fromBufferAttribute(src, k).applyMatrix4(m)
        out.set([v.x, v.y, v.z], (i * src.count + k) * 3)
      }
    })
    base.dispose()
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(out, 3))
    return g
  }, [edges, batch])
  React.useEffect(() => () => edgeGeo?.dispose(), [edgeGeo])
  const edgeMat = React.useMemo(() => new THREE.LineBasicMaterial({ color: batch.selected ? '#7a2f0b' : '#1f2328', transparent: true, opacity: batch.selected ? 0.9 : 0.28 }), [batch.selected])
  React.useEffect(() => () => edgeMat.dispose(), [edgeMat])
  const amount = Math.abs(EXPLODE[batch.category] ?? 0)
  const order = Math.max(0, ORDER.indexOf(batch.category))
  useFrame((_, delta) => {
    const g = group.current
    if (!g) return
    const k = reduceMotion() ? 1 : 1 - Math.exp(-delta * 9)
    current.current += (explode - current.current) * k
    const off = current.current * amount
    let drop = 0
    let visible = true
    if (assembly) {
      // Members drop into place category by category; geometry itself is never altered.
      const t = (performance.now() - assembly.t0) / 1000 - order * 0.32
      const p = reduceMotion() ? 1 : Math.min(1, Math.max(0, t / 0.7))
      visible = p > 0
      drop = (1 - easeOut(p)) * 3500
    }
    const mo = batch.motion
    if (mo) {
      const e = easeOut(Math.min(1, (performance.now() - mo.t0) / MOTION_MS))
      if (mo.kind === 'enter') drop += (1 - e) * 1500
      else if (mo.from && mo.to && !batch.selected && batch.material instanceof THREE.MeshStandardMaterial) {
        batch.material.color.set(mo.from.colour).lerp(TMP_COLOUR.set(mo.to.colour), e)
        batch.material.roughness = mo.from.roughness + (mo.to.roughness - mo.from.roughness) * e
        batch.material.metalness = mo.from.metalness + (mo.to.metalness - mo.from.metalness) * e
      }
    }
    g.position.set(batch.dir[0] * off, batch.dir[1] * off, batch.dir[2] * off + drop)
    g.visible = visible
  })
  const handle = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const ed = useEditor.getState()
    if (ed.tool === 'measure') {
      onMeasure(toModel(e.point))
      return
    }
    const part = e.instanceId !== undefined ? batch.parts[e.instanceId] : undefined
    if (!part) return
    const id = part.elementId ?? part.id
    ed.select([id], e.nativeEvent.shiftKey ? 'toggle' : 'replace')
  }
  return (
    <group ref={group}>
      <instancedMesh
        ref={ref}
        args={[batch.geometry, batch.material, batch.parts.length]}
        castShadow={shadows}
        receiveShadow={shadows}
        onClick={handle}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => (document.body.style.cursor = '')}
      />
      {edgeGeo && <lineSegments geometry={edgeGeo} material={edgeMat} raycast={() => null} />}
    </group>
  )
}
const easeOut = (t: number) => 1 - (1 - t) ** 3

function AssemblyClock({ assembly, onDone }: { assembly: { t0: number } | null; onDone: () => void }) {
  useFrame(() => {
    if (assembly && (performance.now() - assembly.t0) / 1000 > ORDER.length * 0.32 + 1) onDone()
  })
  return null
}

function MeasureMarks({ points }: { points: V3[] }) {
  const geo = React.useMemo(() => new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p))), [points])
  React.useEffect(() => () => geo.dispose(), [geo])
  return (
    <group>
      {points.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[90, 16, 12]} />
          <meshBasicMaterial color="#2563eb" depthTest={false} />
        </mesh>
      ))}
      {points.length === 2 && (
        <lineSegments geometry={geo}>
          <lineBasicMaterial color="#2563eb" depthTest={false} />
        </lineSegments>
      )}
    </group>
  )
}

/* ------------------------------------------------------------- Camera */
function CameraRig({ bounds, controls, cameraRef }: { bounds: { center: THREE.Vector3; radius: number }; controls: React.RefObject<OrbitControls | null>; cameraRef: React.RefObject<THREE.Camera | null> }) {
  const set = useThree((s) => s.set)
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const projection = useEditor((s) => s.display.projection)
  const request = useEditor((s) => s.camera3d)
  const fitSignal = useEditor((s) => s.fitSignal)
  const persp = React.useMemo(() => Object.assign(new THREE.PerspectiveCamera(38, 1, 0.05, 20000), { manual: true }), [])
  const ortho = React.useMemo(() => Object.assign(new THREE.OrthographicCamera(-10, 10, 10, -10, -20000, 20000), { manual: true }), [])
  const inited = React.useRef(false)
  const anim = React.useRef<{ from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null>(null)
  const dist = React.useCallback(() => (bounds.radius / Math.sin(THREE.MathUtils.degToRad(persp.fov / 2))) * 1.05, [bounds.radius, persp.fov])
  const goTo = React.useCallback(
    (preset: string, instant = false) => {
      const cam = projection === 'perspective' ? persp : ortho
      const d = new THREE.Vector3(...(PRESETS[preset] ?? PRESETS.iso!)).normalize()
      const to = bounds.center.clone().add(d.multiplyScalar(dist()))
      const ctl = controls.current
      if (instant || reduceMotion() || !ctl) {
        cam.position.copy(to)
        ctl?.target.copy(bounds.center)
        ctl?.update()
        anim.current = null
        return
      }
      anim.current = { from: cam.position.clone(), to, tFrom: ctl.target.clone(), tTo: bounds.center.clone(), t: 0 }
    },
    [bounds.center, controls, dist, ortho, persp, projection],
  )
  React.useEffect(() => {
    persp.aspect = size.width / Math.max(1, size.height)
    persp.updateProjectionMatrix()
    const h = bounds.radius * 1.15
    const a = size.width / Math.max(1, size.height)
    ortho.left = -h * a
    ortho.right = h * a
    ortho.top = h
    ortho.bottom = -h
    ortho.updateProjectionMatrix()
  }, [size, persp, ortho, bounds.radius])
  React.useEffect(() => {
    const cam = projection === 'perspective' ? persp : ortho
    const prev = cameraRef.current
    if (prev && prev !== cam) {
      cam.position.copy(prev.position)
      cam.quaternion.copy(prev.quaternion)
    }
    set({ camera: cam })
    cameraRef.current = cam
    const ctl = new OrbitControls(cam, gl.domElement)
    ctl.enableDamping = true
    ctl.dampingFactor = 0.12
    ctl.screenSpacePanning = true
    ctl.maxPolarAngle = Math.PI
    ctl.target.copy(controls.current?.target ?? bounds.center)
    controls.current?.dispose()
    controls.current = ctl
    if (!inited.current) {
      inited.current = true
      goTo('iso', true)
    }
    ctl.update()
    return () => {
      ctl.dispose()
      if (controls.current === ctl) controls.current = null
    }
  }, [projection]) // eslint-disable-line react-hooks/exhaustive-deps
  const first = React.useRef(true)
  React.useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    goTo(request.preset)
  }, [request]) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!first.current) goTo('iso')
  }, [fitSignal]) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, delta) => {
    const a = anim.current
    const ctl = controls.current
    const cam = projection === 'perspective' ? persp : ortho
    if (a && ctl) {
      a.t = Math.min(1, a.t + delta / 0.65)
      const e = 1 - (1 - a.t) ** 3
      cam.position.lerpVectors(a.from, a.to, e)
      ctl.target.lerpVectors(a.tFrom, a.tTo, e)
      if (a.t >= 1) anim.current = null
    }
    ctl?.update()
  })
  return null
}

function AxisTriad({ cameraRef }: { cameraRef: React.RefObject<THREE.Camera | null> }) {
  const refs = { x: React.useRef<SVGLineElement>(null), y: React.useRef<SVGLineElement>(null), z: React.useRef<SVGLineElement>(null), tx: React.useRef<SVGTextElement>(null), ty: React.useRef<SVGTextElement>(null), tz: React.useRef<SVGTextElement>(null) }
  React.useEffect(() => {
    let raf = 0
    const q = new THREE.Quaternion()
    const axes: [keyof typeof refs, keyof typeof refs, THREE.Vector3][] = [['x', 'tx', new THREE.Vector3(1, 0, 0)], ['y', 'ty', new THREE.Vector3(0, 0, -1)], ['z', 'tz', new THREE.Vector3(0, 1, 0)]]
    const tick = () => {
      const cam = cameraRef.current
      if (cam) {
        q.copy(cam.quaternion).invert()
        for (const [line, label, dir] of axes) {
          const v = dir.clone().applyQuaternion(q)
          const x = 30 + v.x * 22
          const y = 30 - v.y * 22
          const l = refs[line].current as SVGLineElement | null
          const t = refs[label].current as SVGTextElement | null
          l?.setAttribute('x2', String(x))
          l?.setAttribute('y2', String(y))
          t?.setAttribute('x', String(30 + v.x * 27 - 3))
          t?.setAttribute('y', String(30 - v.y * 27 + 4))
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [cameraRef]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <svg width={60} height={60} className="pointer-events-none rounded-md border border-border bg-card/80 text-[10px] font-bold backdrop-blur" aria-label="Axis orientation: X red, Y green, Z blue">
      <line ref={refs.x} x1={30} y1={30} x2={52} y2={30} className="stroke-danger" strokeWidth={2} />
      <line ref={refs.y} x1={30} y1={30} x2={30} y2={8} className="stroke-success" strokeWidth={2} />
      <line ref={refs.z} x1={30} y1={30} x2={30} y2={8} className="stroke-info" strokeWidth={2} />
      <text ref={refs.tx} className="fill-danger">X</text>
      <text ref={refs.ty} className="fill-success">Y</text>
      <text ref={refs.tz} className="fill-info">Z</text>
    </svg>
  )
}

/* -------------------------------------------------------------- Gizmo */
function Gizmo() {
  const tool = useEditor((s) => s.tool)
  const selection = useEditor((s) => s.selection)
  const model = useEditor((s) => s.model)
  const readOnly = useEditor((s) => s.readOnly)
  const gridSize = useEditor((s) => s.snap.gridSize)
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const controls = React.useContext(ControlsCtx)
  const mode = tool === 'move' ? 'translate' : tool === 'rotate' ? 'rotate' : tool === 'scale' ? 'scale' : null
  const ids = React.useMemo(() => (model ? model.elements.filter((e) => selection.includes(e.id) && !e.locked).map((e) => e.id) : []), [model, selection])
  const pivot = React.useMemo<V3 | null>(() => {
    if (!model || !ids.length) return null
    const corners = generateCached(model).parts.filter((p) => p.elementId && ids.includes(p.elementId)).flatMap((p) => shapeCorners(p.shape))
    if (!corners.length) return null
    const { min, max } = boundsOf(corners)
    return [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
  }, [model, ids])
  const pivotKey = pivot?.map((v) => Math.round(v)).join(',')
  React.useEffect(() => {
    if (!mode || !pivot || readOnly) return
    const proxy = new THREE.Object3D()
    proxy.position.set(...toWorld(pivot))
    scene.add(proxy)
    const tc = new TransformControls(camera, gl.domElement)
    tc.setMode(mode)
    tc.setTranslationSnap(gridSize / 1000)
    tc.setRotationSnap(THREE.MathUtils.degToRad(15))
    tc.setScaleSnap(0.1)
    tc.setSize(0.9)
    tc.attach(proxy)
    const helper = tc.getHelper()
    scene.add(helper)
    let start: { p: THREE.Vector3; q: THREE.Quaternion } | null = null
    const ed = useEditor.getState
    tc.addEventListener('mouseDown', () => {
      start = { p: proxy.position.clone(), q: proxy.quaternion.clone() }
      ed().beginGesture()
      if (controls.current) controls.current.enabled = false
    })
    tc.addEventListener('objectChange', () => {
      if (!start) return
      const set = new Set(ids)
      if (mode === 'translate') {
        const d = proxy.position.clone().sub(start.p)
        const dm: V3 = [d.x * 1000, -d.z * 1000, d.y * 1000]
        ed().preview((m) => ({ ...m, elements: m.elements.map((el) => (set.has(el.id) ? translateElement(el, dm) : el)) }))
      } else if (mode === 'rotate') {
        const dq = proxy.quaternion.clone().multiply(start.q.clone().invert())
        const angle = 2 * Math.acos(Math.min(1, Math.max(-1, dq.w)))
        const s = Math.sqrt(Math.max(1e-12, 1 - dq.w * dq.w))
        const axis: V3 = [dq.x / s, -dq.z / s, dq.y / s]
        if (angle > 1e-6) ed().preview((m) => ({ ...m, elements: m.elements.map((el) => (set.has(el.id) ? rotateElement(el, axis, angle, pivot) : el)) }))
      } else {
        const f = Math.max(0.05, (proxy.scale.x + proxy.scale.y + proxy.scale.z) / 3)
        ed().preview((m) => ({ ...m, elements: m.elements.map((el) => (set.has(el.id) ? scaleElement(el, f, pivot, null) : el)) }))
      }
    })
    tc.addEventListener('mouseUp', () => {
      ed().endGesture()
      start = null
      proxy.quaternion.identity()
      proxy.scale.setScalar(1)
      if (controls.current) controls.current.enabled = true
    })
    return () => {
      tc.detach()
      scene.remove(helper)
      scene.remove(proxy)
      tc.dispose()
      if (controls.current) controls.current.enabled = true
    }
  }, [mode, pivotKey, ids.join(','), camera, gl, scene, readOnly, gridSize]) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (mode && selection.length && !ids.length) toast.info('Generated members follow the parameters', { description: 'Select free elements or components to move, rotate or scale them in 3D.', id: 'gizmo-generated' })
  }, [mode, selection, ids.length])
  return null
}

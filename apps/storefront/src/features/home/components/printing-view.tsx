import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/**
 * The scroll-driven 3D printer in the "How it's made" band.
 *
 * Ported from the reference (`temp/layered_varahi (1).html`, the `printerView()` block). It is a small real-time scene rather
 * than an illustration: an FDM frame with a gantry, a spool, a hotend that traces the perimeter, a bed that slides, and a
 * lathed vase that is *sliced* (a clipping plane rises), then *printed* (layer torus rings resolve into a solid), then
 * *finished* (the wireframe ghost fades). The scroll position drives one number, 0 → 1, through those three phases.
 *
 * What changed from the reference, and why:
 *
 * - **Its own renderer.** The reference notes this deliberately: the page already has a product renderer, and sharing one
 *   context means one slow frame delays the other. Each scene here owns its `WebGLRenderer` and disposes it on unmount.
 * - **Framed by `requestAnimationFrame` with a visibility gate**, not by GSAP's ticker. The reference attached to
 *   `gsap.ticker`, which runs for the lifetime of the page; this stops rendering entirely when the canvas is off-screen or the
 *   tab is hidden, which is the difference between a warm laptop and a cold one on a long page.
 * - **Progress is a prop, not a tween it owns.** The parent scrubs `progress` from scroll; this component only reads it. That
 *   keeps the animation in one place (the section's ScrollTrigger) instead of two sources of truth.
 * - **No env map from a canvas gradient.** three r128 + `convertSRGBToLinear` works, but the studio look comes from the three
 *   directional lights plus a hemisphere fill; the canvas environment map was doing very little and cost a texture upload.
 */

export interface PrinterProps {
  /** 0 → 1 across the whole band: sketch, slice, print, finish. */
  progress: number
  /** The readout under the canvas ("Layer 812 / 1500 · 215 °C"). */
  onCaption?: (caption: string) => void
  className?: string
}

const LAYERS = 1500
const MODEL_HEIGHT = 2.36

/** Smoothstep, the reference's `sm(a, b, x)`. */
function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x))
}

/** The vase's silhouette as a radius for a given height, the reference's `rA`. */
function radiusAt(y: number): number {
  const t = Math.min(1, Math.max(0, y / MODEL_HEIGHT))
  return 0.3 + 0.42 * Math.sin(Math.PI * Math.pow(t, 0.8))
}

export function Printer({ progress, onCaption, className }: PrinterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const progressRef = useRef(progress)
  progressRef.current = progress
  const captionRef = useRef(onCaption)
  captionRef.current = onCaption

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      // No WebGL (an old device, or a blocked context): leave the canvas empty rather than throw in the section.
      return
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setClearColor(0x000000, 0)
    renderer.outputEncoding = THREE.sRGBEncoding
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.95
    renderer.localClippingEnabled = true

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100)

    // The studio's key from the upper left, a cool rim, a front fill, and a hemisphere so the underside is not black.
    const light = (colour: number, intensity: number, x: number, y: number, z: number) => {
      const l = new THREE.DirectionalLight(colour, intensity)
      l.position.set(x, y, z)
      scene.add(l)
    }
    light(0xfff0e0, 1.45, -3.5, 5.5, 4.5)
    light(0xdde6ff, 0.3, 5, 2, 3.5)
    light(0xffffff, 0.9, 3, 3.5, -5)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x7a625a, 0.3))

    const standard = (colour: string, options: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
      const material = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05, ...options })
      material.color = new THREE.Color(colour).convertSRGBToLinear()
      return material
    }
    const CREAM = standard('#eadfd8', { roughness: 0.45 })
    const GRAPHITE = standard('#2b2427', { roughness: 0.55 })
    const BRAND = standard('#a3203a', { roughness: 0.4 })
    const STEEL = standard('#a8a1a6', { roughness: 0.3, metalness: 0.85 })
    const BRASS = standard('#d1a45f', { roughness: 0.3, metalness: 0.7 })
    const BED = standard('#cdb99a', { roughness: 0.85 })
    const FILAMENT = standard('#d9788a', { roughness: 0.5 })

    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geometry, material)
      m.position.set(x, y, z)
      return m
    }
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
      add(new THREE.BoxGeometry(w, h, d), m, x, y, z)
    const rod = (r: number, len: number, m: THREE.Material, x: number, y: number, z: number, axis?: 'x') => {
      const o = add(new THREE.CylinderGeometry(r, r, len, 16), m, x, y, z)
      if (axis === 'x') o.rotation.z = Math.PI / 2
      return o
    }

    const world = new THREE.Group()
    scene.add(world)

    // --- The frame -----------------------------------------------------------------------------------------------
    world.add(box(4.4, 0.5, 3.5, GRAPHITE, 0, -0.25, 0))
    world.add(box(1.5, 0.07, 0.03, BRAND, -0.9, -0.32, 1.76))
    const screen = box(0.9, 0.42, 0.1, GRAPHITE, 1.4, -0.22, 1.78)
    screen.rotation.x = -0.28
    world.add(screen)
    const glow = add(
      new THREE.PlaneGeometry(0.72, 0.26),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#f0c8a0').convertSRGBToLinear() }),
      1.4,
      -0.22,
      1.835,
    )
    glow.rotation.x = -0.28
    world.add(glow)
    for (const s of [-1, 1]) {
      world.add(box(0.24, 4.3, 0.34, CREAM, s * 1.95, 2.15, -0.55))
      world.add(rod(0.035, 4.0, STEEL, s * 1.74, 2.1, -0.3))
    }
    world.add(box(4.14, 0.24, 0.34, CREAM, 0, 4.3, -0.55))
    world.add(box(4.14, 0.05, 0.02, BRAND, 0, 4.3, -0.375))

    // --- The spool ------------------------------------------------------------------------------------------------
    const spool = new THREE.Group()
    spool.position.set(-1.0, 5.0, -0.55)
    world.add(spool)
    world.add(box(0.14, 0.62, 0.16, STEEL, -1.0, 4.62, -0.55))
    const disc = (x: number) => {
      const d = add(new THREE.CylinderGeometry(0.58, 0.58, 0.05, 64), GRAPHITE, x, 0, 0)
      d.rotation.z = Math.PI / 2
      return d
    }
    spool.add(disc(0.2), disc(-0.2))
    const wound = add(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 64), FILAMENT, 0, 0, 0)
    wound.rotation.z = Math.PI / 2
    spool.add(wound)
    const hub = add(new THREE.CylinderGeometry(0.2, 0.2, 0.42, 32), CREAM, 0, 0, 0)
    hub.rotation.z = Math.PI / 2
    spool.add(hub)
    spool.add(box(0.02, 0.42, 0.1, BRAND, 0.23, 0.33, 0))

    // --- The gantry and hotend -------------------------------------------------------------------------------------
    const gantry = new THREE.Group()
    world.add(gantry)
    gantry.add(box(3.66, 0.22, 0.3, CREAM, 0, 0, -0.55))
    gantry.add(box(3.66, 0.05, 0.02, BRAND, 0, 0.06, -0.395))
    gantry.add(rod(0.03, 3.66, STEEL, 0, -0.06, -0.38, 'x'))
    for (const s of [-1, 1]) gantry.add(box(0.4, 0.42, 0.5, GRAPHITE, s * 1.95, 0, -0.55))

    const head = new THREE.Group()
    gantry.add(head)
    head.add(box(0.64, 0.46, 0.12, GRAPHITE, 0, -0.08, -0.3))
    head.add(box(0.52, 0.36, 0.34, CREAM, 0, -0.26, -0.1))
    for (let i = 0; i < 4; i += 1) head.add(box(0.3, 0.025, 0.26, STEEL, 0, -0.47 + i * 0.045, -0.04))
    head.add(box(0.2, 0.12, 0.2, BRASS, 0, -0.55, 0))
    const nozzle = add(new THREE.ConeGeometry(0.075, 0.16, 24), BRASS, 0, -0.62, 0)
    nozzle.rotation.x = Math.PI
    head.add(nozzle)

    // The filament tube, rebuilt each frame between the spool and the nozzle.
    const tube = add(new THREE.BufferGeometry(), CREAM)
    world.add(tube)

    // --- The bed and the object on it ------------------------------------------------------------------------------
    const bed = new THREE.Group()
    world.add(bed)
    bed.add(box(2.6, 0.14, 2.6, GRAPHITE, 0, 0.07, 0))
    bed.add(box(2.4, 0.06, 2.4, BED, 0, 0.17, 0))
    const object = new THREE.Group()
    object.position.y = 0.2
    bed.add(object)

    // The vase profile: a body, a lip, then the wall back down inside it, so the lathe is a hollow shell.
    const profile: [number, number][] = [[0, 0]]
    for (let k = 0; k <= 90; k += 1) {
      const t = k / 90
      profile.push([radiusAt(MODEL_HEIGHT * t), MODEL_HEIGHT * t])
    }
    profile.push([0.29, 2.405], [0.225, 2.405])
    for (let k = 84; k >= 7; k -= 1) {
      const t = k / 90
      profile.push([radiusAt(MODEL_HEIGHT * t) - 0.075, MODEL_HEIGHT * t])
    }
    profile.push([0.2, 0.17], [0, 0.17])

    const vaseGeometry = new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      128,
    )
    const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    const vaseMaterial = standard('#d9788a', {}).clone()
    vaseMaterial.side = THREE.DoubleSide
    vaseMaterial.clippingPlanes = [clipPlane]
    object.add(add(vaseGeometry, vaseMaterial))

    const hotRing = add(
      new THREE.TorusGeometry(1, 0.03, 10, 64),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb066').convertSRGBToLinear() }),
    )
    hotRing.rotation.x = Math.PI / 2
    object.add(hotRing)

    // The wireframe ghost of the finished form, which the printed layers resolve into.
    const ghostPoints: THREE.Vector2[] = []
    for (let y = 0; y <= 2.4; y += 0.1) ghostPoints.push(new THREE.Vector2(radiusAt(y) + 0.01, y))
    const ghostMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#f5e6df').convertSRGBToLinear(),
      wireframe: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
    object.add(add(new THREE.LatheGeometry(ghostPoints, 44), ghostMaterial))

    // One ring per layer: visible up to the current height, which is what makes the print read as layers rather than a wipe.
    const RING_COUNT = 44
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#f5e6df').convertSRGBToLinear(),
      transparent: true,
      opacity: 0.75,
    })
    const rings = new THREE.Group()
    object.add(rings)
    const ringMeshes: THREE.Mesh[] = []
    for (let i = 0; i < RING_COUNT; i += 1) {
      const y = ((i + 1) / RING_COUNT) * 2.4
      const r = add(new THREE.TorusGeometry(radiusAt(y) + 0.012, 0.014, 6, 80), ringMaterial, 0, y, 0)
      r.rotation.x = Math.PI / 2
      rings.add(r)
      ringMeshes.push(r)
    }

    const sliceDisc = add(
      new THREE.CircleGeometry(1.15, 64),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#f5e6df').convertSRGBToLinear(),
        transparent: true,
        opacity: 0.13,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      0,
      0,
      0,
    )
    sliceDisc.rotation.x = -Math.PI / 2
    object.add(sliceDisc)

    // --- Animation -------------------------------------------------------------------------------------------------
    let shown = 0
    let lastFrame = 0
    let lastCaption = ''
    const start = performance.now()

    const update = (t: number) => {
      const p = clamp01(shown)
      // Phase windows, as the reference: slice 0.25–0.5, print 0.5–0.78, finish 0.78–1.
      const slicing = clamp01((p - 0.25) / 0.25)
      const printing = clamp01((p - 0.5) / 0.28)
      const finishing = clamp01((p - 0.78) / 0.22)
      const eased = finishing * finishing * (3 - 2 * finishing)
      const approaching = smooth(0.44, 0.5, p)
      const height = printing * 2.4

      // The ghost: brightest while sketching, fading out as the print resolves.
      ghostMaterial.opacity = p < 0.5 ? 0.42 : 0.42 + (0.16 - 0.42) * smooth(0.5, 0.56, p)
      ghostMaterial.opacity *= 1 - smooth(0.78, 0.84, p)
      const ghostMesh = object.children.find((c) => (c as THREE.Mesh).material === ghostMaterial)
      if (ghostMesh) ghostMesh.visible = ghostMaterial.opacity > 0.01

      // Layer rings: all of them up to the top once printing starts, otherwise only those the slicer has reached.
      const ringLimit = Math.floor(slicing * RING_COUNT + (p >= 0.5 ? RING_COUNT : 0))
      ringMeshes.forEach((r, i) => {
        r.visible = i < ringLimit
      })
      ringMaterial.opacity = p < 0.5 ? 0.75 : 0
      rings.visible = p < 0.5

      sliceDisc.visible = p > 0.25 && p < 0.5
      sliceDisc.position.y = slicing * 2.4

      // The clipping plane is what "cuts" the vase open during the slice phase.
      clipPlane.constant = height >= 2.4 ? 99 : 0.2 + height
      vaseMaterial.visible = p >= 0.5

      object.rotation.y = p < 0.5 ? p * 2.2 : 0.5 * 2.2 + finishing * 2.6

      // Head and bed: an idle wander before the print, then tracing the perimeter.
      const radiusNow = Math.max(0.2, radiusAt(Math.min(height, MODEL_HEIGHT)) - 0.035)
      const phase = t * 5.2 + height * 70
      const idle = { x: -1.3 + 0.35 * Math.sin(t * 0.8), y: 1.9, z: 0 }
      const printingPos = {
        x: radiusNow * Math.cos(phase),
        y: 0.2 + height + 0.012,
        z: -radiusNow * Math.sin(phase),
      }
      const a = {
        x: idle.x + (printingPos.x - idle.x) * approaching,
        y: idle.y + (printingPos.y - idle.y) * approaching,
        z: idle.z + (printingPos.z - idle.z) * approaching,
      }
      const headX = a.x + (1.35 - a.x) * eased
      const gantryY = a.y + (3.3 - a.y) * eased
      bed.position.z = a.z + (0.85 - a.z) * eased
      gantry.position.y = gantryY + 0.7
      head.position.x = headX

      hotRing.visible = p >= 0.5 && height > 0 && height < 2.39 && finishing < 0.05
      hotRing.scale.setScalar(Math.max(0.2, radiusAt(Math.min(height, MODEL_HEIGHT)) - 0.04))
      hotRing.position.y = height

      spool.rotation.x = -(printing * 26) - t * 0.15 * (p >= 0.5 && p < 0.78 ? 1 : 0)

      // The filament tube: a cubic from the spool's edge to the nozzle.
      const nozzlePos = new THREE.Vector3(headX, gantryY + 0.7 + 0.05, -0.3)
      const curve = new THREE.CubicBezierCurve3(
        new THREE.Vector3(-0.62, 4.62, -0.4),
        new THREE.Vector3(-0.4, 3.8, -0.1),
        new THREE.Vector3(headX, gantryY + 1.7, -0.3),
        nozzlePos,
      )
      tube.geometry.dispose()
      tube.geometry = new THREE.TubeGeometry(curve, 24, 0.028, 6)

      // The camera orbits gently across the whole band.
      const theta = -0.55 + p * 1.1
      camera.position.set(Math.sin(theta) * 17.5, 3.8, Math.cos(theta) * 17.5)
      camera.lookAt(0, 2.3, 0)

      const caption =
        p < 0.25
          ? 'Sketch · 180 mm tall'
          : p < 0.5
            ? `Slicing · ${Math.round(slicing * LAYERS)} layers`
            : p < 0.78
              ? `Layer ${Math.round(printing * LAYERS)} / ${LAYERS} · 215 °C`
              : 'Done · 0.12 mm layers'
      if (caption !== lastCaption) {
        lastCaption = caption
        captionRef.current?.(caption)
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const size = Math.max(1, Math.min(rect.width, rect.height))
      renderer.setSize(size, size, false)
      camera.aspect = 1
      camera.updateProjectionMatrix()
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    let raf = 0
    let visible = true
    const intersection = new IntersectionObserver(
      ([entry]) => {
        visible = Boolean(entry?.isIntersecting)
      },
      { rootMargin: '100px' },
    )
    intersection.observe(canvas)

    const frame = () => {
      const now = performance.now()
      const dt = Math.min(0.5, (now - (lastFrame || now - 16)) / 1000)
      lastFrame = now
      raf = requestAnimationFrame(frame)
      if (!visible || document.hidden) return
      // The reference capped the scene at ~66 fps; the cap also keeps a 120 Hz screen from doing twice the work.
      if (now - lastFrame < 15 && lastFrame !== now) return
      shown += (progressRef.current - shown) * (1 - Math.exp(-dt * 9))
      if (Math.abs(progressRef.current - shown) < 0.0004) shown = progressRef.current
      update((now - start) / 1000)
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      intersection.disconnect()
      // A scene that holds GPU buffers must release them, or a route change leaks a context per visit.
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh
        if (mesh.geometry) mesh.geometry.dispose()
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(material)) material.forEach((m) => m.dispose())
        else material?.dispose()
      })
      renderer.dispose()
    }
  }, [])

  return (
    <div className={className ? `pr ${className}` : 'pr'}>
      <canvas ref={canvasRef} width={800} height={800} aria-label="A 3D printer building a vase layer by layer" />
    </div>
  )
}

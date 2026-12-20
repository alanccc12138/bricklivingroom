import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { getPart } from './catalog.js'
import { brickBounds } from './collision.js'
import type { RoomScene } from './types.js'

interface SceneResponse { scene: RoomScene }

export class LivingRoomWebgl {
  private readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500)
  private readonly root = new THREE.Group()
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly target = new THREE.Vector3(0, 3, 0)
  private readonly orbit = { radius: 52, theta: Math.PI * 0.28, phi: Math.PI * 0.34 }
  private readonly elementGroups = new Map<string, THREE.Group>()
  private readonly showStuds = true
  private selectedId: string | null = null
  private dragging = false
  private lastPointer = { x: 0, y: 0 }

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    this.scene.background = new THREE.Color('#e8f3f8')
    this.scene.add(this.root)
    this.addLights()
    this.bindInput()
    this.resize()
    window.addEventListener('resize', () => this.resize())
    this.animate()
  }

  private addLights() {
    this.scene.add(new THREE.HemisphereLight('#fffaf2', '#7a6758', 2.0))
    const key = new THREE.DirectionalLight('#fff5dc', 4.5)
    key.position.set(18, 32, 16)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.camera.left = -30
    key.shadow.camera.right = 30
    key.shadow.camera.top = 30
    key.shadow.camera.bottom = -30
    key.shadow.bias = -0.0005
    this.scene.add(key)
    const fill = new THREE.DirectionalLight('#b8d8ff', 1.3)
    fill.position.set(-18, 12, -16)
    this.scene.add(fill)
  }

  private bindInput() {
    this.canvas.addEventListener('pointerdown', (event) => {
      this.dragging = true
      this.lastPointer = { x: event.clientX, y: event.clientY }
      this.canvas.setPointerCapture(event.pointerId)
    })
    this.canvas.addEventListener('pointermove', (event) => {
      if (!this.dragging) return
      const dx = event.clientX - this.lastPointer.x
      const dy = event.clientY - this.lastPointer.y
      this.lastPointer = { x: event.clientX, y: event.clientY }
      this.orbit.theta -= dx * 0.008
      this.orbit.phi = Math.max(0.16, Math.min(Math.PI * 0.47, this.orbit.phi + dy * 0.008))
      this.updateCamera()
    })
    this.canvas.addEventListener('pointerup', (event) => {
      this.dragging = false
      this.canvas.releasePointerCapture(event.pointerId)
    })
    this.canvas.addEventListener('wheel', (event) => {
      event.preventDefault()
      this.orbit.radius = Math.max(15, Math.min(90, this.orbit.radius * (1 + event.deltaY * 0.001)))
      this.updateCamera()
    }, { passive: false })
    this.canvas.addEventListener('click', (event) => this.selectAt(event))
  }

  private selectAt(event: MouseEvent) {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hit = this.raycaster.intersectObjects(this.root.children, true).find((item) => item.object.userData.elementId)
    const id = hit?.object.userData.elementId as string | undefined
    if (id) {
      this.selectedId = id
      this.refreshSelection()
      window.dispatchEvent(new CustomEvent('bricklivingroom-select', { detail: { elementId: id } }))
    }
  }

  private refreshSelection() {
    for (const [id, group] of this.elementGroups) {
      const selected = id === this.selectedId
      group.traverse((object) => {
        const mesh = object as THREE.Mesh
        if (!mesh.material || !(mesh.material instanceof THREE.MeshStandardMaterial)) return
        mesh.material.emissive.set(selected ? '#8a5b28' : '#000000')
        mesh.material.emissiveIntensity = selected ? 0.38 : 0
      })
    }
  }

  private resize() {
    const width = Math.max(1, this.canvas.clientWidth)
    const height = Math.max(1, this.canvas.clientHeight)
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.updateCamera()
  }

  private updateCamera() {
    const spherical = new THREE.Spherical(this.orbit.radius, this.orbit.phi, this.orbit.theta)
    this.camera.position.copy(this.target).add(new THREE.Vector3().setFromSpherical(spherical))
    this.camera.lookAt(this.target)
  }

  private clear() {
    for (const child of [...this.root.children]) {
      this.root.remove(child)
      child.traverse((object) => {
        const mesh = object as THREE.Mesh
        mesh.geometry?.dispose()
        if (Array.isArray(mesh.material)) mesh.material.forEach((material) => material.dispose())
        else mesh.material?.dispose()
      })
    }
    this.elementGroups.clear()
  }

  private material(color: string, roughness = 0.36) {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color), roughness, metalness: 0.02,
      clearcoat: 0.28, clearcoatRoughness: 0.24,
    })
  }

  private wallMaterial(color: string) {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color), roughness: 0.58, metalness: 0,
      clearcoat: 0.08, clearcoatRoughness: 0.45,
      transparent: true, opacity: 0.68, depthWrite: false,
    })
  }

  private wedgeGeometry(width: number, height: number, depth: number) {
    const x = width / 2
    const y = height / 2
    const z = depth / 2
    const vertices = new Float32Array([
      -x, -y, -z, x, -y, -z, -x, y, -z,
      -x, -y, z, x, -y, z, -x, y, z,
    ])
    const indices = [0, 1, 2, 3, 5, 4, 0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 2, 3, 0]
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return geometry
  }

  private archGeometry(width: number, height: number, depth: number) {
    const shape = new THREE.Shape()
    const x = width / 2
    const y = height / 2
    shape.moveTo(-x, -y)
    shape.lineTo(x, -y)
    shape.lineTo(x, y * 0.15)
    shape.absarc(0, y * 0.15, x, 0, Math.PI, false)
    shape.lineTo(-x, -y)
    const hole = new THREE.Path()
    const holeX = Math.max(0.12, x * 0.48)
    hole.moveTo(-holeX, -y)
    hole.lineTo(holeX, -y)
    hole.lineTo(holeX, y * 0.05)
    hole.absarc(0, y * 0.05, holeX, 0, Math.PI, false)
    hole.lineTo(-holeX, -y)
    shape.holes.push(hole)
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 })
    geometry.translate(0, 0, -depth / 2)
    return geometry
  }

  private partGeometry(part: ReturnType<typeof getPart>) {
    const [width, height, depth] = part.size
    if (part.shape === 'cylinder') return new THREE.CylinderGeometry(Math.min(width, depth) * 0.48, Math.min(width, depth) * 0.48, height, 24)
    if (part.shape === 'wedge') return this.wedgeGeometry(width, height, depth)
    if (part.shape === 'leaf') {
      const geometry = new THREE.SphereGeometry(0.5, 16, 10)
      geometry.scale(width, height, depth)
      return geometry
    }
    if (part.shape === 'shade') return new THREE.CylinderGeometry(Math.min(width, depth) * 0.5, Math.min(width, depth) * 0.22, height, 24, 1, false)
    if (part.shape === 'arch') return this.archGeometry(width, height, depth)
    if (part.shape === 'cone') return new THREE.ConeGeometry(Math.min(width, depth) * 0.48, height, 20)
    const radius = Math.min(0.09, Math.min(...part.size) * 0.12)
    return new RoundedBoxGeometry(width, height, depth, 2, radius)
  }

  private addStuds(part: ReturnType<typeof getPart>, brick: RoomScene['bricks'][number], group: THREE.Group) {
    if (!this.showStuds || !part.studded) return
    const rotated = brick.rotation % 180 !== 0
    const width = rotated ? part.size[2] : part.size[0]
    const depth = rotated ? part.size[0] : part.size[2]
    const studMaterial = this.material(brick.color, 0.28)
    for (let x = 0; x < Math.floor(width); x += 1) for (let z = 0; z < Math.floor(depth); z += 1) {
      const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.12, 16), studMaterial)
      const localX = -width / 2 + x + 0.5
      const localZ = -depth / 2 + z + 0.5
      const angle = THREE.MathUtils.degToRad(brick.rotation)
      const rotatedX = localX * Math.cos(angle) - localZ * Math.sin(angle)
      const rotatedZ = localX * Math.sin(angle) + localZ * Math.cos(angle)
      const partHeight = part.size[1]
      stud.position.set(brick.position[0] + rotatedX, brick.position[1] + partHeight / 2 + 0.06, brick.position[2] + rotatedZ)
      stud.castShadow = true
      stud.receiveShadow = true
      stud.userData.elementId = brick.elementId
      group.add(stud)
    }
  }

  private addRoom(scene: RoomScene) {
    const room = scene.room
    const floorMaterial = this.material(room.floorColor)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(room.width, 0.25, room.depth), floorMaterial)
    floor.position.set(0, -0.125, 0)
    floor.receiveShadow = true
    this.root.add(floor)
    const wallMaterial = this.wallMaterial(room.wallColor)
    const wallThickness = 0.25
    const wallHeight = room.height
    const addWall = (position: [number, number, number], size: [number, number, number], opacity: number) => {
      const material = wallMaterial.clone()
      material.opacity = opacity
      const wall = new THREE.Mesh(new THREE.BoxGeometry(...size), material)
      wall.position.set(...position)
      wall.receiveShadow = true
      this.root.add(wall)
    }
    if (room.walls.includes('back')) addWall([0, wallHeight / 2, -room.depth / 2], [room.width, wallHeight, wallThickness], 0.56)
    if (room.walls.includes('front')) addWall([0, wallHeight / 2, room.depth / 2], [room.width, wallHeight, wallThickness], 0.3)
    if (room.walls.includes('left')) addWall([-room.width / 2, wallHeight / 2, 0], [wallThickness, wallHeight, room.depth], 0.3)
    if (room.walls.includes('right')) addWall([room.width / 2, wallHeight / 2, 0], [wallThickness, wallHeight, room.depth], 0.3)
  }

  private addBrick(scene: RoomScene, brick: RoomScene['bricks'][number], group: THREE.Group) {
    const part = getPart(brick.partId)
    const mesh = new THREE.Mesh(this.partGeometry(part), this.material(brick.color))
    mesh.position.set(...brick.position)
    mesh.rotation.y = THREE.MathUtils.degToRad(brick.rotation)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.userData.elementId = brick.elementId
    group.add(mesh)
    this.addStuds(part, brick, group)
  }

  load(scene: RoomScene, fit: 'room' | 'content' = 'room') {
    this.clear()
    this.addRoom(scene)
    for (const element of scene.elements) {
      const group = new THREE.Group()
      group.name = element.name
      group.userData.elementId = element.id
      for (const brick of scene.bricks.filter((candidate) => candidate.elementId === element.id)) this.addBrick(scene, brick, group)
      this.root.add(group)
      this.elementGroups.set(element.id, group)
    }
    this.refreshSelection()
    this.fitCamera(scene, fit)
    this.updateCamera()
  }

  private fitCamera(scene: RoomScene, fit: 'room' | 'content') {
    if (fit === 'content' && scene.bricks.length) {
      const boxes = scene.bricks.map(brickBounds)
      const minX = Math.min(...boxes.map((box) => box.minX))
      const maxX = Math.max(...boxes.map((box) => box.maxX))
      const minY = Math.min(0, ...boxes.map((box) => box.minY))
      const maxY = Math.max(...boxes.map((box) => box.maxY))
      const minZ = Math.min(...boxes.map((box) => box.minZ))
      const maxZ = Math.max(...boxes.map((box) => box.maxZ))
      const width = maxX - minX + 6
      const depth = maxZ - minZ + 6
      const height = maxY - minY + 5
      this.orbit.radius = Math.max(18, Math.hypot(width, depth, height) * 1.3)
      this.target.set((minX + maxX) / 2, Math.max(2.5, Math.min(maxY * 0.38, 6)), (minZ + maxZ) / 2)
      return
    }
    const { width, depth, height } = scene.room
    const diagonal = Math.hypot(width, depth, height)
    this.orbit.radius = Math.max(34, diagonal * 1.28)
    this.target.set(0, Math.max(2.5, Math.min(height * 0.32, 5.5)), 0)
  }

  setCamera(camera: 'isometric' | 'top' | 'front') {
    if (camera === 'top') {
      this.orbit.theta = 0
      this.orbit.phi = 0.16
    } else if (camera === 'front') {
      this.orbit.theta = Math.PI / 2
      this.orbit.phi = Math.PI * 0.38
    } else {
      this.orbit.theta = Math.PI * 0.28
      this.orbit.phi = Math.PI * 0.34
    }
    this.updateCamera()
  }

  private animate = () => {
    requestAnimationFrame(this.animate)
    this.renderer.render(this.scene, this.camera)
  }
}

async function start() {
  const canvas = document.querySelector<HTMLCanvasElement>('#webgl')
  if (!canvas) return
  const app = new LivingRoomWebgl(canvas)
  const query = new URLSearchParams(window.location.search)
  const cameraParam = query.get('camera')
  const camera = cameraParam === 'isometric' || cameraParam === 'top' || cameraParam === 'front' ? cameraParam : null
  const fitParam = query.get('fit')
  const fit = fitParam === 'room' || fitParam === 'content' ? fitParam : null
  const load = async () => {
    const response = await fetch('/api/scene/raw')
    const data = await response.json() as SceneResponse
    app.load(data.scene, fit || 'room')
    if (camera) app.setCamera(camera)
    window.dispatchEvent(new Event('bricklivingroom-webgl-ready'))
  }
  await load()
  window.addEventListener('bricklivingroom-reload', () => { void load() })
  ;(window as Window & { brickWebgl?: LivingRoomWebgl }).brickWebgl = app
}

void start()

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { cabinetModels } from './game-models.js'
import { cabinetLighting } from './game-lighting.js'

const lightDirection = new THREE.Vector3(-0.45, 0.85, 0.65).normalize()
const skies = new Map()

// The same scene and camera also drive a small triangle painter on devices without WebGL.
export function createStage(canvas, background, haze) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(background)
  scene.fog = new THREE.FogExp2(background, haze)
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 210)
  const aim = new THREE.Vector3()
  const projector = new THREE.Vector3()
  const meshes = []
  const drawGroups = new Map()
  const transform = new THREE.Object3D()
  const materials = new Map()
  const geometries = {
    box: new THREE.BoxGeometry(1, 1, 1),
    crystal: new THREE.OctahedronGeometry(0.5),
    ball: new THREE.IcosahedronGeometry(0.5, 1),
    cone: new THREE.ConeGeometry(0.5, 1, 5),
    disc: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    ring: new THREE.TorusGeometry(0.42, 0.072, 5, 24),
    hoop: new THREE.TorusGeometry(0.46, 0.017, 5, 40),
  }
  let renderer
  let lighting
  let painter
  let surface = canvas
  try {
    const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' })
    if (context) renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true })
  } catch { /* Continue with the projected canvas renderer. */ }
  if (renderer) {
    renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    lighting = cabinetLighting(renderer, scene, background)
  } else {
    painter = canvas.getContext('2d')
    if (!painter) {
      surface = document.createElement('canvas')
      surface.className = canvas.className
      surface.style.cssText = canvas.style.cssText
      surface.setAttribute('aria-hidden', 'true')
      surface.style.pointerEvents = 'none'
      surface.style.position = 'absolute'
      surface.style.inset = '0'
      surface.style.width = '100%'
      surface.style.height = '100%'
      canvas.parentElement.append(surface)
      painter = surface.getContext('2d')
    }
  }
  let width = 1
  const models = cabinetModels(scene, Boolean(renderer))
  if (renderer) {
    geometries.bevel = new RoundedBoxGeometry(1, 1, 1, 2, .055)
    geometries.ball.dispose()
    geometries.ball = new THREE.SphereGeometry(.5, 32, 20)
    geometries.disc.dispose()
    geometries.disc = new THREE.CylinderGeometry(.5, .5, 1, 32)
  }
  let height = 1
  let used = 0
  let frameSampleStarted = 0
  let frameSamples = 0
  let currentSky
  let loadedSky
  let alive = true
  const faceNormal = new THREE.Vector3()
  const edge = new THREE.Vector3()
  const bg = new THREE.Color(background)
  const ink = new THREE.Color()
  const vertex = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  function paint() {
    painter.fillStyle = background
    painter.fillRect(0, 0, width, height)
    const faces = []
    for (let j = 0; j < used; j++) {
      const mesh = meshes[j]
      mesh.updateMatrixWorld()
      const position = mesh.geometry.attributes.position
      const indices = mesh.geometry.index
      const count = indices ? indices.count : position.count
      for (let k = 0; k < count; k += 3) {
        for (let i = 0; i < 3; i++) {
          const index = indices ? indices.getX(k + i) : k + i
          vertex[i].fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld)
        }
        faceNormal.subVectors(vertex[1], vertex[0]).cross(edge.subVectors(vertex[2], vertex[0])).normalize()
        if (faceNormal.dot(edge.subVectors(camera.position, vertex[0])) <= 0) continue
        const shade = mesh.material.isMeshBasicMaterial ? 1 : 0.59 + Math.max(0, faceNormal.dot(lightDirection)) * 0.41
        const distance = vertex[0].distanceTo(camera.position)
        for (const point of vertex) point.project(camera)
        if (vertex.some(p => p.z > 1 || p.z < -1)) continue
        if (vertex.every(p => p.x < -1) || vertex.every(p => p.x > 1) || vertex.every(p => p.y < -1) || vertex.every(p => p.y > 1)) continue
        const flat = []
        for (const point of vertex) flat.push((point.x + 1) * 0.5 * width, (1 - point.y) * 0.5 * height)
        const fog = 1 - Math.exp(-((haze * distance) ** 2))
        const color = ink.copy(mesh.material.color).multiplyScalar(shade).lerp(bg, fog).getStyle()
        faces.push({ flat, color, depth: (vertex[0].z + vertex[1].z + vertex[2].z) / 3 })
      }
    }
    faces.sort((a, b) => b.depth - a.depth)
    for (const { flat, color } of faces) {
      painter.beginPath()
      painter.moveTo(flat[0], flat[1])
      painter.lineTo(flat[2], flat[3])
      painter.lineTo(flat[4], flat[5])
      painter.closePath()
      painter.fillStyle = color
      painter.fill()
    }
  }
  function material(color, glow, finish = 'satin') {
    const key = color + (glow ? 'g' : '') + finish
    if (!materials.has(key)) {
      const polish = finish === 'polished'
      const shade = new THREE.Color(color)
      materials.set(key, glow ? new THREE.MeshBasicMaterial({ color: renderer ? shade.multiplyScalar(1.9) : shade }) : new THREE.MeshStandardMaterial({ color, roughness: polish ? .24 : .56, metalness: polish ? .55 : .16 }))
    }
    return materials.get(key)
  }
  function shape(kind, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, glow = false) {
    if (renderer && kind === 'box' && !glow && Math.min(sx,sy,sz) > .12 && Math.max(sx,sy,sz) < 6.5) kind = 'bevel'
    const surfaceMaterial = material(color, glow, kind === 'ball' || kind === 'ring' || kind === 'bevel' ? 'polished' : 'satin')
    if (renderer) {
      const casts = !glow && Math.max(sx, sy, sz) < 8 && Math.min(sx, sy, sz) > .14
      const key = kind + ':' + surfaceMaterial.id + ':' + casts
      let group = drawGroups.get(key)
      if (!group) {
        group = { batches: [], used: 0 }
        drawGroups.set(key, group)
      }
      const index = group.used++
      const limit = 64
      const batchIndex = Math.floor(index / limit)
      let batch = group.batches[batchIndex]
      if (!batch) {
        batch = new THREE.InstancedMesh(geometries[kind], surfaceMaterial, limit)
        batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        batch.frustumCulled = false
        batch.receiveShadow = !glow
        batch.castShadow = casts
        group.batches.push(batch)
        scene.add(batch)
      }
      transform.position.set(x, y, z)
      transform.rotation.set(rx, ry, rz)
      transform.scale.set(sx, sy, sz)
      transform.updateMatrix()
      batch.setMatrixAt(index % limit, transform.matrix)
      batch.count = index % limit + 1
      return
    }
    let mesh = meshes[used]
    if (!mesh) {
      mesh = new THREE.Mesh(geometries[kind], material(color, glow))
      meshes.push(mesh)
      scene.add(mesh)
    }
    mesh.geometry = geometries[kind]
    mesh.material = surfaceMaterial
    mesh.position.set(x, y, z)
    mesh.scale.set(sx, sy, sz)
    mesh.rotation.set(rx, ry, rz)
    mesh.visible = true
    used++
  }
  function begin() {
    models.begin()
    for (const group of drawGroups.values()) {
      group.used = 0
      for (const batch of group.batches) batch.count = 0
    }
    if (renderer) {
      const now = performance.now()
      if (!frameSampleStarted || document.hidden) {
        frameSampleStarted = now
        frameSamples = 0
      }
      frameSamples++
      const elapsed = now - frameSampleStarted
      if (elapsed >= 1400) {
        const frameRate = 1000 * frameSamples / elapsed
        const scale = renderer.getPixelRatio()
        if (frameRate < 10) {
          lighting.streamline()
          if (scale > .70) renderer.setPixelRatio(.70)
        } else if (frameRate < 26 && scale > .78) {
          renderer.setPixelRatio(Math.max(.78, scale * .82))
        } else if (frameRate < 15 && scale <= .78) {
          lighting.streamline()
        }
        frameSampleStarted = now
        frameSamples = 0
      }
    }
    const w = Math.max(1, Math.round(canvas.clientWidth || canvas.width))
    const h = Math.max(1, Math.round(canvas.clientHeight || canvas.height))
    if (width !== w || height !== h) {
      width = w
      height = h
      camera.aspect = w / h
      if (renderer) renderer.setSize(w, h, false)
      else { surface.width = w; surface.height = h }
    }
    used = 0
  }
  function view(x, y, z, tx, ty, tz, fov = 47, minimumAspect = 1.18) {
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) * Math.max(1, minimumAspect / camera.aspect)))
    camera.position.set(x, y, z)
    camera.lookAt(aim.set(tx, ty, tz))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function screen(x, y, z) {
    projector.set(x, y, z).project(camera)
    return { x: (projector.x + 1) / 2, y: (1 - projector.y) / 2 }
  }
  function plane(x, y) {
    projector.set(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize()
    const t = -camera.position.z / projector.z
    return { x: camera.position.x + t * projector.x, y: camera.position.y + t * projector.y }
  }
  function sky(id, yaw = 0) {
    if (!renderer) return false
    scene.backgroundRotation.y = yaw
    if (currentSky === id) return loadedSky === id
    currentSky = id
    if (!skies.has(id)) {
      const pending = new THREE.TextureLoader().loadAsync('/art/' + id + '.webp').then(texture => {
        texture.mapping = THREE.EquirectangularReflectionMapping
        texture.colorSpace = THREE.SRGBColorSpace
        return texture
      }).catch(() => null)
      skies.set(id, pending)
    }
    skies.get(id).then(texture => {
      if (texture && alive && currentSky === id) {
        scene.background = texture
        loadedSky = id
      }
    })
    return false
  }
  return {
    shape, model: models.draw, sky, begin, view, screen, plane,
    get aspect() { return width / height },
    get width() { return width },
    end() {
      models.end()
      for (const group of drawGroups.values()) {
        for (const batch of group.batches) {
          batch.visible = batch.count > 0
          if (batch.visible) batch.instanceMatrix.needsUpdate = true
        }
      }
      for (let i = used; i < meshes.length; i++) meshes[i].visible = false
      if (renderer) lighting.draw(camera)
      else paint()
    },
    dispose() {
      alive = false
      models.dispose()
      lighting?.dispose()
      for (const group of drawGroups.values()) for (const batch of group.batches) batch.dispose()
      Object.values(geometries).forEach(g => g.dispose())
      materials.forEach(m => m.dispose())
      renderer?.dispose()
      renderer?.forceContextLoss()
      if (surface !== canvas) surface.remove()
    },
  }
}

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const loader = new GLTFLoader()
const library = new Map()

export function loadModel(id) {
  const known = library.get(id)
  if (known && (!known.retryAt || performance.now() < known.retryAt)) return known
  const entry = { source: null, retryAt: 0 }
  library.set(id, entry)
  entry.ready = loader.loadAsync('/models/' + id + '.glb').then(asset => {
    asset.scene.traverse(node => {
      if (node.isMesh) {
        node.castShadow = node.material?.transparent !== true
        node.receiveShadow = true
      }
    })
    entry.source = asset.scene
    return true
  }).catch(() => {
    entry.retryAt = performance.now() + 30000
    return false
  })
  return entry
}

export function cabinetModels(scene, supported) {
  const pools = new Map()
  return {
    begin() { for (const pool of pools.values()) pool.used = 0 },
    draw(id, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
      if (!supported) return false
      const source = loadModel(id).source
      if (!source) return false
      if (!pools.has(id)) pools.set(id, { instances: [], used: 0 })
      const pool = pools.get(id)
      let model = pool.instances[pool.used]
      if (!model) {
        model = source.clone(true)
        pool.instances.push(model)
        scene.add(model)
      }
      pool.used++
      model.visible = true
      model.position.set(x, y, z)
      model.rotation.set(rx, ry, rz)
      model.scale.set(sx, sy, sz)
      return true
    },
    end() {
      for (const pool of pools.values())
        for (let i = pool.used; i < pool.instances.length; i++) pool.instances[i].visible = false
    },
    dispose() {
      for (const pool of pools.values()) for (const model of pool.instances) scene.remove(model)
      pools.clear()
    },
  }
}

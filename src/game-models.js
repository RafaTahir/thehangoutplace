import { DynamicDrawUsage, InstancedMesh, Matrix4, Object3D } from 'three'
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
    // The six accelerator frames benefit on integrated graphics. The roadside
    // trees need individual frustum culling on narrow screens.
    if (id === 'pulse-accelerator' && !asset.animations.length) entry.parts = rigidParts(asset.scene)
    return true
  }).catch(() => {
    entry.retryAt = performance.now() + 30000
    return false
  })
  return entry
}

function rigidParts(source) {
  source.updateMatrixWorld(true)
  const inverse = source.matrixWorld.clone().invert()
  const parts = []
  let supported = true
  source.traverseVisible(node => {
    if (node.isLight || node.isLine || node.isPoints || node.isSprite) supported = false
    if (!node.isMesh) return
    const matrix = new Matrix4().multiplyMatrices(inverse, node.matrixWorld)
    if (node.isSkinnedMesh || node.isInstancedMesh || node.morphTargetInfluences?.length ||
        Array.isArray(node.material) || node.material.transparent || matrix.determinant() <= 0) supported = false
    parts.push({ node, matrix })
  })
  return supported && parts.length ? parts : null
}

// Groups of nearby submitted props retain frustum culling for both the player
// camera and the shadow camera on long courses.
const batchSize = 4

export function cabinetModels(scene, supported) {
  const pools = new Map()
  const transform = new Object3D()
  const world = new Matrix4()

  function nextClone(pool) {
    const index = pool.cloneCount++
    let model = pool.clones[index]
    if (!model) {
      model = pool.entry.source.clone(true)
      pool.clones.push(model)
      scene.add(model)
    }
    model.visible = true
    return model
  }

  function updateBatches(pool) {
    const count = Math.ceil(pool.used / batchSize)
    for (let group = 0; group < count; group++) {
      let meshes = pool.groups[group]
      if (!meshes) {
        meshes = pool.entry.parts.map(({ node }) => {
          const mesh = new InstancedMesh(node.geometry, node.material, batchSize)
          mesh.instanceMatrix.setUsage(DynamicDrawUsage)
          mesh.castShadow = node.castShadow
          mesh.receiveShadow = node.receiveShadow
          mesh.renderOrder = node.renderOrder
          mesh.layers.mask = node.layers.mask
          mesh.frustumCulled = node.frustumCulled
          scene.add(mesh)
          return mesh
        })
        pool.groups.push(meshes)
      }
      const start = group * batchSize
      const size = Math.min(batchSize, pool.used - start)
      for (let part = 0; part < meshes.length; part++) {
        const mesh = meshes[part]
        mesh.visible = true
        mesh.count = size
        for (let i = 0; i < size; i++) {
          world.multiplyMatrices(pool.matrices[start + i], pool.entry.parts[part].matrix)
          mesh.setMatrixAt(i, world)
        }
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
      }
    }
    return count
  }

  return {
    begin() {
      for (const pool of pools.values()) {
        pool.used = 0
        pool.cloneCount = 0
      }
    },
    draw(id, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
      if (!supported) return false
      const entry = loadModel(id)
      if (!entry.source) return false
      if (!pools.has(id)) pools.set(id, { entry, matrices: [], clones: [], groups: [], used: 0, cloneCount: 0 })
      const pool = pools.get(id)
      const batchable = entry.parts && sx * sy * sz > 0
      const target = batchable ? transform : nextClone(pool)
      target.position.set(x, y, z)
      target.rotation.set(rx, ry, rz)
      target.scale.set(sx, sy, sz)
      if (batchable) {
        target.updateMatrix()
        if (!pool.matrices[pool.used]) pool.matrices.push(new Matrix4())
        pool.matrices[pool.used++].copy(target.matrix)
      }
      return true
    },
    end() {
      for (const pool of pools.values()) {
        const groups = pool.used ? updateBatches(pool) : 0
        for (let i = groups; i < pool.groups.length; i++) {
          for (const mesh of pool.groups[i]) mesh.visible = false
        }
        for (let i = pool.cloneCount; i < pool.clones.length; i++) pool.clones[i].visible = false
      }
    },
    dispose() {
      for (const pool of pools.values()) {
        for (const model of pool.clones) scene.remove(model)
        for (const group of pool.groups) for (const mesh of group) {
          scene.remove(mesh)
          mesh.dispose()
        }
      }
      pools.clear()
    },
  }
}

import * as THREE from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'

let environment
export function loadStudioLight() {
  environment ??= new HDRLoader().loadAsync('/lighting/studio-small-09.hdr').then(texture => {
    texture.mapping = THREE.EquirectangularReflectionMapping
    return texture
  }).catch(() => { environment = null; return null })
  return environment
}

// Do the camera grading in linear light. The extra pass stays at playfield
// resolution, with one draw call shared by every cabinet.
export function cabinetLighting(renderer, scene, background) {
  const bright = new THREE.Color(background).getHSL({}).l > .5
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = bright ? 1.02 : 1.12
  renderer.outputColorSpace = THREE.SRGBColorSpace
  scene.environmentIntensity = bright ? .72 : .90
  scene.environmentRotation.y = .7
  let alive = true
  loadStudioLight().then(texture => { if (alive && texture) scene.environment = texture })

  scene.add(new THREE.HemisphereLight(bright ? 0xeaf6ff : 0xb6d4ff, bright ? 0x8b92af : 0x352b4b, .83))
  const sun = new THREE.DirectionalLight(bright ? 0xffead2 : 0xffdbbf, bright ? 2.65 : 2.28)
  sun.position.set(-8, 13, 8)
  scene.add(sun)
  const edge = new THREE.DirectionalLight(bright ? 0xb0d6ff : 0x80c6ff, bright ? .84 : 1.35)
  edge.position.set(6, 4, -9)
  scene.add(edge)

  const shadows = renderer.capabilities.maxTextureSize >= 4096
  if (shadows) {
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    sun.castShadow = true
    sun.shadow.mapSize.set(512, 512)
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: .2, far: 54 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -.00065
    sun.shadow.normalBias = .025
  }
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
    depthBuffer: true, stencilBuffer: false,
  })
  target.samples = Math.min(2, renderer.capabilities.maxSamples)
  const post = new THREE.ShaderMaterial({
    uniforms: { picture: { value: target.texture }, pixel: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `
      varying vec2 uvScreen;
      void main() { uvScreen = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `
      uniform sampler2D picture;
      uniform vec2 pixel;
      varying vec2 uvScreen;
      vec3 highlight(vec2 offset) {
        vec3 c = texture2D(picture, uvScreen + offset * pixel).rgb;
        return max(c - vec3(1.15), vec3(0.));
      }
      void main() {
        vec3 original = texture2D(picture, uvScreen).rgb;
        vec3 bloom = vec3(0.);
        for (int i = 0; i < 6; i++) {
          float angle = float(i) * 1.04719755;
          vec2 v = vec2(cos(angle), sin(angle));
          bloom += highlight(v * 2.3) * .065 + highlight(v * 6.0) * .036;
        }
        vec2 p = uvScreen * 2. - 1.;
        float lens = 1. - .105 * dot(p,p);
        gl_FragColor = vec4((original + bloom) * lens, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: false, depthTest: false,
  })
  const plane = new THREE.PlaneGeometry(2, 2)
  const screen = new THREE.Scene()
  const quad = new THREE.Mesh(plane, post)
  quad.frustumCulled = false
  screen.add(quad)
  const orthographic = new THREE.OrthographicCamera(-1,1,1,-1,0,1)
  const size = new THREE.Vector2()
  let cameraEffects = true
  function draw(camera) {
    if (!cameraEffects) {
      renderer.render(scene, camera)
      return
    }
    renderer.getDrawingBufferSize(size)
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y)
      post.uniforms.pixel.value.set(1/size.x, 1/size.y)
    }
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(screen, orthographic)
  }
  return {
    draw,
    streamline() {
      cameraEffects = false
      renderer.shadowMap.enabled = false
    },
    dispose() {
      alive = false
      target.dispose()
      plane.dispose()
      post.dispose()
      sun.shadow.dispose()
    },
  }
}

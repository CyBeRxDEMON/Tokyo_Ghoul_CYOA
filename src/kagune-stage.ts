import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { defaultForm, type Kind, type Forms, type Form } from "./forms";

function disposeMeshes(root: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>();
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    geometries.add(obj.geometry);
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material])
      materials.add(m);
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}
function sculpt(source: T.Object3D, k: Kind, f: Form) {
  const root = source.clone(true);
  const longTail = k === "Bikaku";
  const materials = new Map<T.Material, T.MeshStandardMaterial>();
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const geo = obj.geometry.clone();
    obj.geometry = geo;
    const p = geo.getAttribute("position");

    // All appendage meshes share their socket as the local modeling origin.
    {
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        const u = Math.min(
          1,
          Math.max(0, (longTail ? -z : x) / (longTail ? 1.85 : 1.7)),
        );
        const taper = f.style === 1 ? 0.53 : f.style === 2 ? 1.28 : 1;
        let height = y * taper + (f.curl / 75) * u * u * 0.94;
        if (f.style === 2) height += 0.25 * Math.sin(2 * Math.PI * u) * u;
        const depth = z * (f.style === 1 && !longTail ? 0.58 : 1);
        p.setXYZ(
          i,
          x * (longTail ? 1 : f.length / 100),
          height,
          depth * (longTail ? f.length / 100 : 1) -
            u * u * (f.style === 1 ? 0.35 : 0),
        );
      }
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      geo.computeBoundingBox();
    }
    function pigment(m: T.MeshStandardMaterial) {
      const existing = materials.get(m);
      if (existing) return existing;
      const copy = m.clone();
      const vein = m.name === "Veins",
        plate = m.name === "Carapace";
      copy.color.set(vein ? f.accent : f.color);
      if (plate) copy.color.multiplyScalar(0.47);
      copy.emissive.set(0);
      copy.emissiveIntensity = 0;
      copy.roughness = T.MathUtils.clamp(
        (plate ? 0.78 : vein ? 0.62 : 0.73) - (0.53 * f.finish) / 100,
        0.2,
        0.85,
      );
      copy.metalness = plate ? 0.12 : 0.018;
      materials.set(m, copy);
      return copy;
    }
    obj.material = Array.isArray(obj.material)
      ? obj.material.map(pigment)
      : pigment(obj.material);
  });
  // Batch the static blades and vessels by surface so a mixed preview stays interactive.
  root.updateMatrixWorld(true);
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || Array.isArray(obj.material)) return;
    const parts = batches.get(obj.material) ?? [];
    parts.push(obj.geometry.applyMatrix4(obj.matrixWorld));
    batches.set(obj.material, parts);
  });
  const result = new T.Group();
  for (const [material, parts] of batches) {
    const joined = mergeGeometries(parts);
    for (const geometry of joined ? [joined] : parts) {
      const mesh = new T.Mesh(geometry, material);
      mesh.name = k + " " + material.name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      result.add(mesh);
    }
    if (joined) parts.forEach((p) => p.dispose());
  }
  return result;
}
type Limb = {
  root: T.Group;
  pitch: number;
  yaw: number;
  phase: number;
  type: Kind;
};
export class Stage {
  scene = new T.Scene();
  model = new T.Group();
  attachments = new T.Group();
  camera = new T.PerspectiveCamera(35, 1, 0.03, 80);
  renderer: T.WebGLRenderer;
  orbit: OrbitControls;
  originals = new Map<string, T.Object3D>();
  private bounds = new Map<Kind, T.Box3>();
  private detailCamera = new T.PerspectiveCamera(35, 1, 0.03, 80);
  private homeDistance = 6;
  private hostBounds = new T.Box3();
  limbs: Limb[] = [];
  motion = true;
  deployed = true;
  private environment: T.WebGLRenderTarget;
  private activeKey = "";
  private disposed = false;
  private resize: ResizeObserver;
  private frame = 0;
  private redraw = true;
  private previousPanels = -1;
  private previousMotion = true;
  private lastDraw = 0;
  private start = performance.now();
  constructor(private mount: HTMLDivElement) {
    this.renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.mount.append(this.renderer.domElement);
    this.orbit = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbit.addEventListener("change", () => {
      this.redraw = true;
    });
    this.orbit.enableDamping = true;
    this.orbit.enablePan = false;
    this.orbit.minDistance = 2.1;
    this.orbit.maxDistance = 15;
    this.orbit.maxPolarAngle = Math.PI * 0.82;
    this.home();
    this.scene.add(this.model);
    this.model.add(this.attachments);
    const room = new RoomEnvironment();
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(room, 0.035);
    room.dispose();
    pmrem.dispose();
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.38;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.scene.add(new T.HemisphereLight(0xfff3e7, 0x777180, 0.55));
    const key = new T.DirectionalLight(0xffefe5, 2.0);
    key.position.set(-3, 6, -4);
    key.castShadow = true;
    Object.assign(key.shadow.camera, {
      left: -4,
      right: 4,
      top: 4,
      bottom: -4,
      near: 0.1,
      far: 20,
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 3;
    this.scene.add(key);
    const rim = new T.DirectionalLight(0xcddce8, 1.8);
    rim.position.set(2, 3, 2);
    this.scene.add(rim);
    const ground = new T.Mesh(
      new T.PlaneGeometry(50, 50),
      new T.ShadowMaterial({ opacity: 0.22 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.005;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(mount);
    this.fit();
    this.draw();
  }
  fit() {
    this.redraw = true;
    const w = this.mount.clientWidth,
      h = this.mount.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.activeKey) this.home();
  }
  home() {
    const box = new T.Box3().setFromObject(this.model);
    const target = new T.Vector3(0, 1.4, 0);
    const size = new T.Vector3(4, 3, 2);
    if (!box.isEmpty()) {
      box.getCenter(target);
      box.getSize(size);
    }
    const halfView = Math.max(size.y, size.x / this.camera.aspect) * 0.5;
    const distance =
      (1.26 * halfView) /
        Math.tan(T.MathUtils.degToRad(this.camera.fov * 0.5)) +
      size.z * 0.6;
    this.homeDistance = distance;
    this.orbit.maxDistance = Math.max(16, distance * 1.9);
    this.orbit.target.copy(target);
    this.camera.position
      .copy(target)
      .addScaledVector(new T.Vector3(0.34, 0.2, -1).normalize(), distance);
    this.orbit.update();
  }
  async load(allowed: readonly Kind[]) {
    const loader = new GLTFLoader();
    const models = ["Host", ...allowed];
    if (allowed.includes("Koukaku"))
      models.push("Koukaku-Blade", "Koukaku-Mantle");
    await Promise.all(
      models.map(async (name) => {
        const { scene } = await loader.loadAsync(
          (window as Window & { __tgKagune?: Record<string, string> })
            .__tgKagune?.[name] ?? "./kagune/" + name + ".glb",
        );
        if (this.disposed) {
          disposeMeshes(scene);
          return;
        }
        if (name === "Host") {
          scene.traverse((obj) => {
            if (obj instanceof T.Mesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          this.hostBounds.setFromObject(scene);
          this.model.add(scene);
        } else this.originals.set(name, scene);
      }),
    );
  }
  update(active: readonly Kind[], forms: Forms) {
    this.redraw = true;
    disposeMeshes(this.attachments);
    this.attachments.clear();
    this.limbs = [];
    this.bounds.clear();
    for (const k of active) {
      const f = forms[k] ?? defaultForm(k);
      const variant =
        k === "Koukaku"
          ? ["Koukaku", "Koukaku-Blade", "Koukaku-Mantle"][f.style]
          : k;
      const source = this.originals.get(variant);
      if (!source) continue;
      const template = sculpt(
        source,
        k,
        k === "Koukaku" ? { ...f, style: 0 } : f,
      );
      this.bounds.set(k, this.hostBounds.clone());
      for (let i = 0; i < f.count; i++) {
        const side = i % 2 === 0 ? 1 : -1,
          tier = Math.floor(i / 2);
        const fraction = tier / Math.max(1, Math.ceil(f.count / 2) - 1);
        const root = new T.Group(),
          limb = i === 0 ? template : template.clone(true);
        const tail = k === "Bikaku";
        root.position.set(
          side * (tail ? 0.025 : k === "Rinkaku" ? 0.14 : 0.22),
          { Ukaku: 1.74, Koukaku: 1.65, Rinkaku: 1.22, Bikaku: 1.03 }[k] -
            0.045 * tier,
          -0.13,
        );
        limb.scale.x = side;
        root.add(limb);
        this.attachments.add(root);
        const yaw =
          side *
          ((tail ? 0.12 : 0.05) +
            (f.spread - 45) * 0.012 +
            (tail ? 1 : 0.55) * fraction);
        const pitch =
          side *
          ((k === "Rinkaku" ? 0.49 : k === "Ukaku" ? 0.12 : 0.04) -
            fraction * (0.65 + 0.004 * f.spread));
        this.limbs.push({ root, yaw, pitch, phase: i * 1.4, type: k });
      }
    }
    this.pose(0);
    for (const limb of this.limbs)
      this.bounds.get(limb.type)?.expandByObject(limb.root);
    const key = active.join(",");
    if (key !== this.activeKey) {
      this.activeKey = key;
      this.home();
    }
  }
  pose(t: number) {
    for (const l of this.limbs) {
      const wave = this.motion
        ? Math.sin(t * (l.type === "Rinkaku" ? 1.3 : 0.85) + l.phase) * 0.055
        : 0;
      l.root.rotation.set(wave * 0.45, l.yaw + wave, l.pitch + wave);
      const size = this.deployed ? 1 : 0.15;
      l.root.scale.setScalar(T.MathUtils.lerp(l.root.scale.x, size, 0.16));
    }
  }
  private draw = () => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.draw);
    if (document.hidden) return;
    this.orbit.update();
    const cells =
      this.mount.parentElement?.querySelectorAll<HTMLElement>(
        "[data-kagune-cell]",
      );
    const panels = cells?.length ?? 0;
    const transitioning = this.limbs.some(
      (l) => Math.abs(l.root.scale.x - (this.deployed ? 1 : 0.15)) > 0.001,
    );
    const now = performance.now();
    if (
      !this.redraw &&
      panels === this.previousPanels &&
      this.motion === this.previousMotion
    ) {
      if (!transitioning && !this.motion) return;
      if (now - this.lastDraw < 1000 / 30) return;
    }
    this.lastDraw = now;
    this.previousPanels = panels;
    this.previousMotion = this.motion;
    this.redraw = false;
    this.pose((now - this.start) / 1000);
    if (!cells?.length) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    // Each panel uses the host at the same orbit angle, framed around its own appendages.
    const fullWidth = this.mount.clientWidth,
      fullHeight = this.mount.clientHeight;
    const orbitOffset = this.camera.position.clone().sub(this.orbit.target);
    const zoom = orbitOffset.length() / this.homeDistance;
    orbitOffset.normalize();
    this.renderer.setScissorTest(true);
    for (const cell of cells) {
      const kind = cell.dataset.kaguneCell as Kind;
      const bounds = this.bounds.get(kind);
      if (!bounds) continue;
      const width = cell.offsetWidth,
        height = cell.offsetHeight;
      const x = cell.offsetLeft,
        y = fullHeight - cell.offsetTop - height;
      const camera = this.detailCamera,
        target = bounds.getCenter(new T.Vector3()),
        size = bounds.getSize(new T.Vector3());
      camera.aspect = width / height;
      const span = Math.max(size.x / camera.aspect, size.y);
      const distance =
        ((0.66 * span) / Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)) +
          size.z * 0.62) *
        zoom;
      camera.position.copy(target).addScaledVector(orbitOffset, distance);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      this.renderer.setViewport(x, y, width, height);
      this.renderer.setScissor(x, y, width, height);
      for (const limb of this.limbs) limb.root.visible = limb.type === kind;
      this.renderer.render(this.scene, camera);
    }
    for (const limb of this.limbs) limb.root.visible = true;
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, fullWidth, fullHeight);
  };
  async exportMesh() {
    return new Blob(
      [
        (await new GLTFExporter().parseAsync(this.model, {
          binary: true,
        })) as ArrayBuffer,
      ],
      { type: "model/gltf-binary" },
    );
  }
  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.orbit.dispose();
    disposeMeshes(this.scene);
    this.originals.forEach(disposeMeshes);
    const maps = new Set<T.Texture>();
    this.originals.forEach((root) =>
      root.traverse((obj) => {
        if (obj instanceof T.Mesh)
          for (const m of Array.isArray(obj.material)
            ? obj.material
            : [obj.material]) {
            for (const value of Object.values(m))
              if (value instanceof T.Texture) maps.add(value);
          }
      }),
    );
    maps.forEach((t) => t.dispose());
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

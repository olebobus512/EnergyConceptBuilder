<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
const props = defineProps<{ url: string }>();
const el = ref<HTMLDivElement>(),
  error = ref(""),
  clips = ref<string[]>([]),
  index = ref(0),
  speed = ref(1),
  time = ref(0),
  duration = ref(0),
  names = ref("");
let renderer: T.WebGLRenderer,
  controls: OrbitControls,
  object: T.Object3D,
  mixer: T.AnimationMixer,
  action: T.AnimationAction,
  dead = false;
const materials = new Set<T.MeshStandardMaterial>();
function play() {
  mixer.stopAllAction();
  const clip = object.animations[index.value];
  action = mixer.clipAction(clip);
  action.reset().play();
  duration.value = clip.duration;
}
function wire() {
  materials.forEach((m) => (m.wireframe = !m.wireframe));
}
onMounted(async () => {
  try {
    const stage = el.value!,
      scene = new T.Scene(),
      cam = new T.PerspectiveCamera(45, 1, 0.01, 1000);
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    stage.append(renderer.domElement);
    controls = new OrbitControls(cam, renderer.domElement);
    const bytes = Uint8Array.from(atob(props.url.split(",")[1]), (x) =>
      x.charCodeAt(0),
    );
    const manager = new T.LoadingManager();
    manager.setURLModifier((url) => {
      if (!/^(data:|blob:)/.test(url))
        throw Error("External resource disabled");
      return url;
    });
    if (props.url.startsWith("data:model/obj"))
      object = new OBJLoader(manager).parse(new TextDecoder().decode(bytes));
    else {
      const gltf = await new GLTFLoader(manager).parseAsync(bytes.buffer, "");
      object = gltf.scene;
      object.animations = gltf.animations;
    }
    if (dead) return;
    object.traverse((o) => {
      if (o instanceof T.Mesh)
        for (const m of [o.material].flat()) materials.add(m);
    });
    names.value = Array.from(materials, (m) => m.name || m.type).join(", ");
    scene.add(object, new T.HemisphereLight(0xffffff, 0x8899bb, 2));
    const light = new T.DirectionalLight(0xffffff, 2);
    light.position.set(3, 5, 4);
    scene.add(light);
    const box = new T.Box3().setFromObject(object),
      r = box.getSize(new T.Vector3()).length() || 1;
    controls.target.copy(box.getCenter(new T.Vector3()));
    cam.position
      .copy(controls.target)
      .add(new T.Vector3(0.55, 0.4, 1.3).multiplyScalar(r));
    cam.near = r / 1000;
    cam.far = r * 100;
    controls.update();
    clips.value = object.animations.map((a, i) => a.name || String(i));
    mixer = new T.AnimationMixer(object);
    if (clips.value.length) play();
    let last = performance.now();
    renderer.setAnimationLoop((now) => {
      const w = stage.clientWidth,
        h = stage.clientHeight;
      if (!w || !h) return;
      if (renderer.domElement.width !== w || renderer.domElement.height !== h) {
        renderer.setSize(w, h, false);
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
      }
      mixer.update((now - last) * 0.001 * speed.value);
      last = now;
      time.value = action?.time || 0;
      renderer.render(scene, cam);
    });
  } catch (ex) {
    error.value = String(ex);
  }
});
onUnmounted(() => {
  dead = true;
  renderer?.setAnimationLoop(null);
  controls?.dispose();
  object?.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.dispose();
  });
  materials.forEach((m) => {
    for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
    m.dispose();
  });
  renderer?.dispose();
});
</script>
<template>
  <div class="model flexcol">
    <div class="row wrap">
      <button v-if="!error" @click="wire">Wireframe</button
      ><template v-if="clips.length"
        ><select v-model="index" @change="play">
          <option v-for="(v, i) in clips" :value="i">{{ v }}</option></select
        ><button
          @click="
            action.paused = false;
            action.play();
          "
        >
          ▶</button
        ><button @click="action.paused = true">Ⅱ</button
        ><button @click="action.stop()">■</button
        ><input
          type="range"
          min="0"
          :max="duration"
          step=".01"
          v-model.number="time"
          @input="
            action.time = Number(($event.target as HTMLInputElement).value)
          "
        /><select v-model="speed">
          <option v-for="x in [0.25, 0.5, 1, 2]" :value="x">{{ x }}×</option>
        </select></template
      >
    </div>
    <div ref="el" class="grow" style="overflow: hidden" />
    <small>{{ error || names }}</small>
  </div>
</template>

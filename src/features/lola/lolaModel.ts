import * as THREE from "three";

/**
 * Modelo 3D da Lola (public/lola/lola.glb, ~1 MB, malha comprimida com meshopt).
 * Carregado só uma vez, quando o navegador estiver livre, e reaproveitado em cada montagem.
 * O loader e o decodificador entram por import dinâmico para não pesar no início.
 */
export interface LolaAsset {
  scene: THREE.Object3D;
  /** máscara dos olhos roxos (branco = olho), para o brilho */
  eyeMask: THREE.Texture | null;
}

let pending: Promise<LolaAsset> | null = null;

export function loadLola(): Promise<LolaAsset> {
  // aberto como arquivo (file://) ou dentro de outra página sem o .glb ao lado: fica o robô desenhado em código
  if (typeof location === "undefined" || !/^https?:$/.test(location.protocol)) return Promise.reject(new Error("sem servidor"));
  if (!pending) {
    pending = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/libs/meshopt_decoder.module.js"),
      ]);
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      const url = `${import.meta.env.BASE_URL}lola/lola.glb`;
      const gltf = await loader.loadAsync(url);
      let eyeMask: THREE.Texture | null = null;
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || eyeMask) return;
        const map = (mesh.material as THREE.MeshStandardMaterial).map;
        if (map?.image) eyeMask = buildEyeMask(map);
      });
      return { scene: gltf.scene, eyeMask };
    })();
    // se falhar, permite tentar de novo numa próxima montagem
    pending.catch(() => (pending = null));
  }
  return pending;
}

/** acha os pixels roxos/magenta da textura (os olhos) e devolve uma máscara para emissão */
function buildEyeMask(map: THREE.Texture): THREE.Texture | null {
  const img = map.image as CanvasImageSource & { width: number; height: number };
  const S = 512;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(img, 0, 0, S, S);
  const d = g.getImageData(0, 0, S, S);
  const px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const gg = px[i + 1];
    const b = px[i + 2];
    const purple = b > gg + 35 && r > gg + 15 && b > 70;
    const v = purple ? Math.min(255, (b - gg) * 2.2) : 0;
    px[i] = px[i + 1] = px[i + 2] = v;
    px[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  // espalha um pouco o brilho em volta dos olhos
  const out = document.createElement("canvas");
  out.width = S;
  out.height = S;
  const o = out.getContext("2d")!;
  o.filter = "blur(2px)";
  o.drawImage(c, 0, 0);
  o.filter = "none";
  o.globalCompositeOperation = "lighter";
  o.drawImage(c, 0, 0);
  const tex = new THREE.CanvasTexture(out);
  tex.flipY = map.flipY;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

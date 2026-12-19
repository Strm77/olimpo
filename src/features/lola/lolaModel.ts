import * as THREE from "three";

/**
 * Modelo 3D da Lola (public/lola/lola.glb, ~1,5 MB, corpo inteiro com esqueleto e 12 animações, malha comprimida com meshopt).
 * Carregado só uma vez, quando o navegador estiver livre, e reaproveitado em cada montagem.
 * O loader e o decodificador entram por import dinâmico para não pesar no início.
 */
export interface LolaAsset {
  scene: THREE.Object3D;
  /** animações do esqueleto (idle, jump, walk…) */
  animations: THREE.AnimationClip[];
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
      return { scene: gltf.scene, animations: gltf.animations };
    })();
    // se falhar, permite tentar de novo numa próxima montagem
    pending.catch(() => (pending = null));
  }
  return pending;
}

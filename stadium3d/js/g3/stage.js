// 3Dの土台：描く道具（three.js）・場面・カメラ。3Dが作れない端末では ok:false を返し、2Dで遊べるようにする
import * as THREE from '../vendor/three.module.js';

// 球場の座標（field.js：x＝一塁側が＋、y＝本塁からセンターへ、z＝高さ）→ 3Dの座標（x 同じ、y＝高さ、z＝奥が－）
export const toThree = (p) => new THREE.Vector3(p.x, p.z || 0, -p.y);
export const fromThree = (v) => ({ x: v.x, y: -v.z, z: v.y });

const STUB = { ok: false, renderer: null, scene: null, camera: null, resize() {}, render() {}, dispose() {} };

export function createStage(canvas) {
  if (!canvas) return { ...STUB };
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { return { ...STUB }; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8fcdf5');
  scene.fog = new THREE.Fog('#bfe3fb', 140, 320);
  const camera = new THREE.PerspectiveCamera(30, 2, 0.1, 600);
  // 光：空からの柔らかい光＋太陽1つ（影は作らない＝軽くするため）
  scene.add(new THREE.HemisphereLight('#e8f4ff', '#6b8f4e', 1.6));
  const sun = new THREE.DirectionalLight('#fff6e6', 2.0); sun.position.set(-30, 60, 25); scene.add(sun);
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; st.ok = false; if (st.onLost) st.onLost(); });
  const st = {
    ok: true, renderer, scene, camera, onLost: null, pixelScale: 1,
    get lost() { return lost; },
    resize(W, H, dpr) {
      renderer.setPixelRatio(Math.min(2, dpr) * st.pixelScale);
      renderer.setSize(W, H, false);
      camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix();
    },
    render() { if (!lost) renderer.render(scene, camera); },
    dispose() {
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); });
      renderer.dispose();
    },
  };
  return st;
}

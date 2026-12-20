/*
 * HouseViewer - the rotating 3D model of the house. The WebGL canvas is created
 * inside the effect (so every mount has its own context and cleanup is exact);
 * the model is rebuilt whenever house / sample-or-live / repaired / option /
 * geometry change.
 */
import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildModel, disposeModel } from '../lib/houseModel';

export default function HouseViewer({ house, live, repaired, opt, geometry, dragText }) {
  const boxRef = useRef(null);
  const hostRef = useRef(null);
  const apiRef = useRef(null);
  const [unsupported, setUnsupported] = useState(false);

  /* scene, camera, lights, controls and the render loop: once */
  useEffect(() => {
    const box = boxRef.current;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      setUnsupported(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    hostRef.current.appendChild(renderer.domElement);

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(38, 1, 0.1, 100);
    scene.add(new T.HemisphereLight(0xffffff, 0x9a7a5a, 1.9));
    const sun = new T.DirectionalLight(0xfff2dd, 2);
    sun.position.set(3, 7, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.002;
    sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
    scene.add(sun);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.enableDamping = true;
    controls.maxPolarAngle = 1.5;
    renderer.domElement.style.touchAction = 'pan-y';

    let dirty = true;
    let model = null;

    const fit = () => {
      const w = box.clientWidth;
      const h = box.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.fov = w / h < 1.3 ? (2 * Math.atan((Math.tan((19 * Math.PI) / 180) * 1.3) / (w / h)) * 180) / Math.PI : 38;
      camera.updateProjectionMatrix();
      dirty = true;
    };
    const home = () => {
      camera.position.set(4.2, 4.6, 6.3);
      controls.target.set(0, 1.1, 0);
      fit();
      controls.update();
    };
    const zoom = (f) => {
      const o = camera.position.clone().sub(controls.target);
      o.setLength(Math.min(11, Math.max(3, o.length() * f)));
      camera.position.copy(controls.target).add(o);
    };

    home();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    renderer.setAnimationLoop(() => {
      if (controls.update() || dirty) {
        dirty = false;
        renderer.render(scene, camera);
      }
    });

    apiRef.current = {
      setModel(m) {
        if (model) {
          scene.remove(model);
          disposeModel(model);
        }
        model = m;
        scene.add(m);
        dirty = true;
      },
      home,
      zoom,
      rotate: (a) => camera.position.applyAxisAngle(new T.Vector3(0, 1, 0), a),
    };

    return () => {
      apiRef.current = null;
      ro.disconnect();
      renderer.setAnimationLoop(null);
      controls.dispose();
      if (model) disposeModel(model);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  /* the model itself */
  useEffect(() => {
    if (apiRef.current) apiRef.current.setModel(buildModel({ house, live, repaired, opt, geometry }));
  }, [house, live, repaired, opt, geometry]);

  const api = (fn) => () => apiRef.current && fn(apiRef.current);

  return (
    <div
      id="view"
      ref={boxRef}
      tabIndex={0}
      aria-label="3D model of the house. Use left and right arrow keys to rotate."
      onKeyDown={(e) => {
        const a = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key];
        if (a && apiRef.current) {
          e.preventDefault();
          apiRef.current.rotate(a);
        }
      }}
    >
      <span ref={hostRef} style={{ display: 'contents' }} />
      <div className="ctl">
        <button id="reset" type="button" aria-label="Reset view" onClick={api((v) => v.home())}>
          ↻
        </button>
        <button id="zin" type="button" aria-label="Zoom in" onClick={api((v) => v.zoom(0.82))}>
          +
        </button>
        <button id="zout" type="button" aria-label="Zoom out" onClick={api((v) => v.zoom(1.22))}>
          −
        </button>
      </div>
      <span id="hint">{unsupported ? '3D view is not supported on this device.' : dragText}</span>
    </div>
  );
}

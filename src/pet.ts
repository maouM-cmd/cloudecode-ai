import * as THREE from 'three';

export class PetRenderer {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private orb: THREE.Mesh;
  private animationId: number = 0;
  private time: number = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    
    this.scene.fog = new THREE.FogExp2(0x000000, 0.05);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.z = 5;

    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);

    const geometry = new THREE.IcosahedronGeometry(1.5, 2); 
    const material = new THREE.MeshPhysicalMaterial({
      color: 0x00f3ff,
      emissive: 0x00f3ff,
      emissiveIntensity: 0.5,
      wireframe: true,
      transparent: true,
      opacity: 0.8
    });
    this.orb = new THREE.Mesh(geometry, material);
    this.scene.add(this.orb);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);
    
    const pointLight = new THREE.PointLight(0xff00ea, 2, 50);
    pointLight.position.set(2, 2, 2);
    this.scene.add(pointLight);

    window.addEventListener('resize', this.onWindowResize.bind(this), false);
  }

  private onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  public animate() {
    this.animationId = requestAnimationFrame(this.animate.bind(this));
    
    this.time += 0.02;
    
    this.orb.position.y = Math.sin(this.time) * 0.3;
    
    this.orb.rotation.x += 0.005;
    this.orb.rotation.y += 0.01;
    
    const scale = 1 + Math.sin(this.time * 2) * 0.05;
    this.orb.scale.set(scale, scale, scale);

    this.renderer.render(this.scene, this.camera);
  }
  
  public stop() {
    cancelAnimationFrame(this.animationId);
  }

  public speak(state: 'standby' | 'scanning' | 'found') {
    const mat = this.orb.material as THREE.MeshPhysicalMaterial;
    if (state === 'scanning') {
      mat.color.setHex(0xff00ea);
      mat.emissive.setHex(0xff00ea);
      mat.wireframe = false;
      mat.opacity = 0.9;
    } else if (state === 'found') {
      mat.color.setHex(0xff003c);
      mat.emissive.setHex(0xff003c);
      mat.wireframe = true;
    } else {
      mat.color.setHex(0x00f3ff);
      mat.emissive.setHex(0x00f3ff);
      mat.wireframe = true;
      mat.opacity = 0.8;
    }
  }
}

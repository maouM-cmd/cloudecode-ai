import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

export class BattleRenderer {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;

  public p1Mesh: THREE.Group | null = null;
  public p2Mesh: THREE.Group | null = null;
  private animationId: number = 0;
  
  public onFrameUpdate: ((time: number) => void) | null = null;
  private clock: THREE.Clock;

  // Visual Effects
  private gridHelper: THREE.GridHelper;
  private particles: THREE.Points[] = [];
  private cameraShakeIntensity = 0;
  private cameraShakeTime = 0;
  // TPS Camera positioned behind player
  private baseCameraPos = new THREE.Vector3(0, 5, 16);

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    // Add dark fog for atmosphere
    this.scene.fog = new THREE.FogExp2(0x050a0f, 0.03);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(0, 2, -15); // Look towards enemy

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ReinhardToneMapping;

    // PostProcessing: Bloom
    const renderScene = new RenderPass(this.scene, this.camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
    bloomPass.threshold = 0.2;
    bloomPass.strength = 1.2; // intense glow
    bloomPass.radius = 0.5;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(renderScene);
    this.composer.addPass(bloomPass);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.5);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    this.scene.add(directionalLight);

    // Floor
    const floorGeom = new THREE.PlaneGeometry(200, 200);
    const floorMat = new THREE.MeshStandardMaterial({ 
      color: 0x111111, 
      roughness: 0.1, 
      metalness: 0.8 
    });
    const floor = new THREE.Mesh(floorGeom, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Grid over floor
    this.gridHelper = new THREE.GridHelper(200, 100, 0x00f3ff, 0x002244);
    this.gridHelper.position.y = -1.9;
    (this.gridHelper.material as THREE.Material).transparent = true;
    (this.gridHelper.material as THREE.Material).opacity = 0.5;
    this.scene.add(this.gridHelper);

    this.clock = new THREE.Clock();

    window.addEventListener('resize', this.onWindowResize.bind(this), false);
  }

  private onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.composer.setSize(window.innerWidth, window.innerHeight);
  }

  public initFighters(p1ImgUrl: string, p2ImgUrl: string) {
    if (this.p1Mesh) this.scene.remove(this.p1Mesh);
    if (this.p2Mesh) this.scene.remove(this.p2Mesh);

    this.p1Mesh = this.createDrone(p1ImgUrl, 0x00f3ff);
    // Player is in front of camera
    this.p1Mesh.position.set(0, 2, 8);

    this.p2Mesh = this.createDrone(p2ImgUrl, 0xff003c);
    // Enemy is far away
    this.p2Mesh.position.set(0, 2, -15);

    this.scene.add(this.p1Mesh);
    this.scene.add(this.p2Mesh);
  }

  private createDrone(imgUrl: string, emissiveColor: number): THREE.Group {
    const group = new THREE.Group();
    const textureLoader = new THREE.TextureLoader();
    let mapTexture = null;
    try {
      mapTexture = textureLoader.load(imgUrl || '/samples/sample1.png');
    } catch(e) {}

    // Main Body (Capsule)
    const bodyGeom = new THREE.CapsuleGeometry(1, 2, 4, 8);
    const bodyMat = new THREE.MeshStandardMaterial({
      map: mapTexture,
      color: 0xcccccc,
      emissive: emissiveColor,
      emissiveIntensity: 0.1,
      roughness: 0.3,
      metalness: 0.9,
    });
    const body = new THREE.Mesh(bodyGeom, bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Glowing Halo Ring
    const ringGeom = new THREE.TorusGeometry(1.8, 0.1, 8, 24);
    const ringMat = new THREE.MeshStandardMaterial({
      color: emissiveColor,
      emissive: emissiveColor,
      emissiveIntensity: 2.0 // Bloom will make this glow heavily
    });
    const ring = new THREE.Mesh(ringGeom, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.name = 'halo';
    group.add(ring);

    return group;
  }

  public start() {
    if (!this.animationId) {
      this.clock.start();
      this.animate();
    }
  }

  public stop() {
    cancelAnimationFrame(this.animationId);
    this.animationId = 0;
  }

  private animate() {
    this.animationId = requestAnimationFrame(this.animate.bind(this));
    
    const delta = this.clock.getDelta();
    const time = this.clock.getElapsedTime();

    // 1. Grid scroll effect
    this.gridHelper.position.z += 20 * delta;
    if (this.gridHelper.position.z > 2) {
      this.gridHelper.position.z -= 2;
    }

    // 2. Rotate Halos
    if (this.p1Mesh) {
      const halo = this.p1Mesh.getObjectByName('halo');
      if (halo) { halo.rotation.z += 2 * delta; halo.position.y = Math.sin(time * 5) * 0.5; }
    }
    if (this.p2Mesh) {
      const halo = this.p2Mesh.getObjectByName('halo');
      if (halo) { halo.rotation.z -= 2 * delta; halo.position.y = Math.cos(time * 5) * 0.5; }
    }

    // 3. Camera Shake
    if (this.cameraShakeTime > 0) {
      this.cameraShakeTime -= delta;
      this.camera.position.x = this.baseCameraPos.x + (Math.random() - 0.5) * this.cameraShakeIntensity;
      this.camera.position.y = this.baseCameraPos.y + (Math.random() - 0.5) * this.cameraShakeIntensity;
      if (this.cameraShakeTime <= 0) {
        this.camera.position.copy(this.baseCameraPos);
      }
    }

    // 4. Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pSys = this.particles[i];
      const mat = pSys.material as THREE.PointsMaterial;
      mat.opacity -= delta * 1.5;
      const positions = pSys.geometry.attributes.position.array as Float32Array;
      const velocities = (pSys.userData as any).velocities as number[];
      
      for(let j=0; j<positions.length; j+=3) {
        positions[j] += velocities[j] * delta;
        positions[j+1] += velocities[j+1] * delta;
        positions[j+2] += velocities[j+2] * delta;
      }
      pSys.geometry.attributes.position.needsUpdate = true;

      if (mat.opacity <= 0) {
        this.scene.remove(pSys);
        pSys.geometry.dispose();
        mat.dispose();
        this.particles.splice(i, 1);
      }
    }

    if (this.onFrameUpdate) {
      this.onFrameUpdate(delta);
    }

    // Use Composer instead of renderer for Bloom
    this.composer.render();
  }

  public shakeCamera(intensity: number, duration: number) {
    this.cameraShakeIntensity = intensity;
    this.cameraShakeTime = duration;
  }

  public spawnHitParticles(pos: THREE.Vector3, color: number) {
    const pCount = 100;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(pCount * 3);
    const velocities = [];

    for (let i = 0; i < pCount; i++) {
      positions[i*3] = pos.x;
      positions[i*3+1] = pos.y;
      positions[i*3+2] = pos.z;

      velocities.push(
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 30
      );
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: color,
      size: 0.5,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending
    });

    const pSys = new THREE.Points(geometry, material);
    pSys.userData = { velocities };
    
    this.scene.add(pSys);
    this.particles.push(pSys);
  }

  public async animateAttack(attacker: THREE.Group, target: THREE.Group | null, color: number) {
    // Flash emissive on halo
    const halo = attacker.getObjectByName('halo') as THREE.Mesh;
    const haloMat = halo?.material as THREE.MeshStandardMaterial;
    if (haloMat) haloMat.emissiveIntensity = 10.0;
    
    // Shoot a beam
    if (target) {
      const startPos = attacker.position.clone();
      const endPos = target.position.clone();
      
      const distance = startPos.distanceTo(endPos);
      const cylinderGeom = new THREE.CylinderGeometry(0.5, 0.5, distance, 16);
      cylinderGeom.rotateX(Math.PI / 2); // align z-axis
      
      const beamMat = new THREE.MeshBasicMaterial({ 
        color: color, 
        transparent: true, 
        opacity: 0.9, 
        blending: THREE.AdditiveBlending 
      });
      const beam = new THREE.Mesh(cylinderGeom, beamMat);
      
      beam.position.copy(startPos).lerp(endPos, 0.5);
      beam.lookAt(endPos);
      
      this.scene.add(beam);
      
      // Animate beam fading
      for(let i=0; i<8; i++) {
        beam.scale.set(1 + i*0.5, 1 + i*0.5, 1);
        beamMat.opacity = 1 - (i/8);
        await new Promise(r => setTimeout(r, 16));
      }
      this.scene.remove(beam);
      cylinderGeom.dispose();
      beamMat.dispose();
    }
    
    if (haloMat) haloMat.emissiveIntensity = 2.0;
  }

  public triggerDamage(mesh: THREE.Group) {
    // Flash the halo intensely, but DO NOT modify mesh.position 
    // to prevent drifting bugs when overlapping with the update loop.
    const halo = mesh.getObjectByName('halo') as THREE.Mesh;
    if (halo && halo.material) {
      const mat = halo.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 30.0; // Flash very bright
      setTimeout(() => {
        if (mat) mat.emissiveIntensity = 2.0; // Restore
      }, 300);
    }
  }

  public explode(mesh: THREE.Group) {
    let scale = 1;
    this.shakeCamera(3.0, 1.5);
    this.spawnHitParticles(mesh.position, 0xffaa00);
    this.spawnHitParticles(mesh.position, 0xff0000);

    const explodeInterval = setInterval(() => {
      scale -= 0.05;
      if (scale <= 0) {
        clearInterval(explodeInterval);
        mesh.visible = false;
      } else {
        mesh.scale.set(scale, scale, scale);
        mesh.rotation.y += 0.5;
      }
    }, 30);
  }
}

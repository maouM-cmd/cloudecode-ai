# Cloudecode AI - Mech Battle Arena

A next-generation browser-based 3D Mech Battle Game featuring real-time Hand Tracking and a TPS (Third-Person Shooter) perspective. Built with modern web technologies, this project brings arcade-style mecha action directly into your browser.

## 🚀 Features

- **Real-Time Hand Tracking**: Control your mech natively using your webcam! Built on `@mediapipe/hands` and TensorFlow.js, the game translates your physical hand movements into in-game maneuvers.
- **Action-Packed TPS Combat**: Steer your mech in a 3D environment, dodge enemy beams, and make a fist to unleash your own laser attacks!
- **High-Fidelity 3D Graphics**: Powered by `Three.js` with advanced Post-Processing capabilities. Experience cinematic Unreal Bloom effects, dynamic shadows, and glowing cyber-drone meshes.
- **AI Pet Companion**: A fully animated, robotic companion that guides you, reacts to battle states, and provides system announcements.
- **Robust Math & Anti-Glitch Architecture**: Features a custom NaN-guard system to handle tracking anomalies, ensuring your mech never drifts into the abyss. Tested with `vitest`.

## 🛠️ Technology Stack

- **Frontend Framework**: Vite, TypeScript, HTML/CSS
- **3D Rendering Engine**: Three.js (with EffectComposer / UnrealBloomPass)
- **Computer Vision**: MediaPipe Hands, TensorFlow.js
- **Testing**: Vitest

## 🕹️ How to Play

1. Clone the repository.
2. Run `npm install` to install dependencies.
3. Run `npm run dev` to start the local development server.
4. Allow camera permissions in your browser.
5. Select a Mech from the Hangar.
6. Press **ENGAGE**!
7. **Move your open hand** in front of the camera to steer your mech. 
8. **Make a fist** to fire your laser beam!

## 📜 License

MIT License. Feel free to fork, modify, and build your own ultimate mecha battle experience!

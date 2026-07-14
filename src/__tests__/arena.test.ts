import { describe, it, expect, vi } from 'vitest';
import { BattleArena } from '../arena';

describe('BattleArena NaN Disappearance Bug', () => {
  it('should preserve mesh position when HandTracker returns NaN', async () => {
    // 1. Mock Dependencies
    const mockPet = { speak: vi.fn() } as any;
    const mockBattle3d = {
      initFighters: vi.fn(),
      start: vi.fn(),
      p1Mesh: { position: { x: 0, y: 0 } },
      p2Mesh: { position: { x: 0, y: 0 } },
      onFrameUpdate: null as any,
    } as any;
    const mockLog = vi.fn();
    const mockHp = vi.fn();

    // 2. Mock HandTracker returning NaN
    const mockHandTracker = {
      detect: vi.fn().mockResolvedValue({
        x: NaN,
        y: NaN,
        isPunching: false
      })
    } as any;

    const mockPlayer = { name: 'P1', stats: { hp: 100, atk: 10, def: 10, spd: 10 }, imgDataUrl: '' } as any;
    const mockEnemy = { name: 'P2', stats: { hp: 100, atk: 10, def: 10, spd: 10 }, imgDataUrl: '' } as any;

    // 3. Initialize Arena
    const arena = new BattleArena(mockPet, mockBattle3d, mockLog, mockHp);
    
    // startBattle is async and waits until battle is over, so we don't await it here, 
    // we just let it set up the onFrameUpdate callback.
    arena.startBattle(mockPlayer, mockEnemy, mockHandTracker, {} as HTMLVideoElement);

    // Give it a moment to initialize (since there are microtasks in startBattle)
    await Promise.resolve();

    // Ensure initial position is valid numbers
    expect(mockBattle3d.p1Mesh.position.x).toBe(0);
    expect(mockBattle3d.p1Mesh.position.y).toBe(0);

    // 4. Trigger the game loop with delta time
    if (mockBattle3d.onFrameUpdate) {
      // simulate 1 frame
      await mockBattle3d.onFrameUpdate(0.016);
    }

    // 5. Verify the mesh hasn't vanished into the NaN abyss
    // If the bug exists, this will be NaN, and the test will fail!
    expect(mockBattle3d.p1Mesh.position.x).not.toBeNaN();
    expect(mockBattle3d.p1Mesh.position.y).not.toBeNaN();
    
    // We expect it to remain at 0 since movement was skipped
    expect(mockBattle3d.p1Mesh.position.x).toBe(0);
    expect(mockBattle3d.p1Mesh.position.y).toBe(0);
  });
});

import type { ScanResult } from './scanner';

export interface SavedMecha extends ScanResult {
  id: string;
  imgDataUrl?: string; // base64 or URL
  name: string;
}

export class StorageManager {
  private static KEY = 'cloudecode_mechas';

  public static saveMecha(mecha: SavedMecha) {
    const existing = this.loadMechas();
    existing.push(mecha);
    localStorage.setItem(this.KEY, JSON.stringify(existing));
  }

  public static loadMechas(): SavedMecha[] {
    const data = localStorage.getItem(this.KEY);
    return data ? JSON.parse(data) : [];
  }

  public static deleteMecha(id: string) {
    const existing = this.loadMechas();
    const updated = existing.filter(m => m.id !== id);
    localStorage.setItem(this.KEY, JSON.stringify(updated));
  }
}

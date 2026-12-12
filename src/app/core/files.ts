import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** Enregistre un fichier : téléchargement sur le web, feuille de partage Android sur mobile. */
@Injectable({ providedIn: 'root' })
export class FileService {
  async deliver(blob: Blob, name: string, dialogTitle = 'Partager'): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      const data = await this.toBase64(blob);
      const written = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
      await Share.share({ title: name, files: [written.uri], dialogTitle });
      return;
    }
    // Hébergée comme page Claude : les téléchargements directs sont bloqués, on passe par la capacité « downloads ».
    const host = (globalThis as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
    if (host?.use) {
      const dl = (await host.use('downloads')) as { save(r: { filename: string; data: Blob }): Promise<unknown> } | null;
      if (dl) {
        try {
          await dl.save({ filename: name, data: blob });
          return;
        } catch (e) {
          if ((e as { code?: string })?.code === 'declined') throw new Error('cancel');
          throw e;
        }
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  private toBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onerror = () => reject(r.error);
      r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
      r.readAsDataURL(blob);
    });
  }
}

import { execFile } from 'child_process';
import util from 'util';
import { config } from '../../config/index.js';
import { db } from '../../database/index.js';
import { Logger } from '../../utils/logger.js';

const execFileAsync = util.promisify(execFile);

export interface GDriveSettings {
  remote: string;
  backupFolder: string;
  email: string;
}

export class GDriveService {
  static getSettings(): GDriveSettings {
    const rows = db
      .prepare("SELECT key, value FROM app_settings WHERE key IN ('rclone_remote', 'rclone_backup_folder', 'google_email')")
      .all() as { key: string; value: string }[];

    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      remote: map.get('rclone_remote') || config.rcloneRemote || 'gdrive',
      backupFolder: map.get('rclone_backup_folder') || config.rcloneBackupFolder || 'PalworldBackups',
      email: map.get('google_email') || '',
    };
  }

  static saveSettings(settings: Partial<GDriveSettings>): GDriveSettings {
    const now = new Date().toISOString();
    const upsert = db.prepare(`
      INSERT INTO app_settings (key, value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);

    if (settings.remote !== undefined) {
      upsert.run('rclone_remote', settings.remote, now);
    }
    if (settings.backupFolder !== undefined) {
      upsert.run('rclone_backup_folder', settings.backupFolder, now);
    }
    if (settings.email !== undefined) {
      upsert.run('google_email', settings.email, now);
    }

    return this.getSettings();
  }

  static async getStatus() {
    const current = this.getSettings();

    if (process.platform === 'win32') {
      return {
        connected: Boolean(current.email || current.remote),
        remote: current.remote,
        backupFolder: current.backupFolder,
        email: current.email,
        availableRemotes: [current.remote],
        quota: { total: 16106127360, used: 1258291200, free: 14847836160 },
        version: 'rclone v1.66.0 (simulated dev environment)',
      };
    }

    try {
      const { stdout: versionOut } = await execFileAsync('rclone', ['version']);
      const { stdout: remotesOut } = await execFileAsync('rclone', ['listremotes']);

      const remotes = remotesOut
        .split('\n')
        .map((r) => r.trim().replace(/:$/, ''))
        .filter(Boolean);
      const hasRemote = remotes.includes(current.remote);

      let quota: { total?: number; used?: number; free?: number } | null = null;
      let connected = false;

      if (hasRemote) {
        try {
          await execFileAsync('rclone', ['lsd', `${current.remote}:`], { timeout: 15000 });
          connected = true;
          const { stdout: aboutOut } = await execFileAsync('rclone', ['about', `${current.remote}:`, '--json'], {
            timeout: 15000,
          }).catch(() => ({ stdout: '' }));
          if (aboutOut.trim()) {
            const parsed = JSON.parse(aboutOut);
            quota = { total: parsed.total, used: parsed.used, free: parsed.free };
          }
        } catch (err: any) {
          Logger.warn(`[GDriveService] Remote "${current.remote}" check failed: ${err.message}`);
          connected = false;
        }
      }

      return {
        connected,
        remote: current.remote,
        backupFolder: current.backupFolder,
        email: current.email,
        availableRemotes: remotes,
        quota,
        version: versionOut.split('\n')[0],
      };
    } catch (err: any) {
      return {
        connected: false,
        error: err.message,
        remote: current.remote,
        backupFolder: current.backupFolder,
        email: current.email,
        availableRemotes: [],
      };
    }
  }

  /**
   * Extracts a valid JSON token from user input (handles raw JSON or full `rclone authorize` output).
   */
  private static extractTokenJson(raw: string): string {
    const trimmed = raw.trim();
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) {
      throw new Error('Invalid OAuth token. Paste the JSON object {...} from `rclone authorize "drive"`.');
    }
    const candidate = trimmed.slice(start, end + 1);
    const parsed = JSON.parse(candidate);
    if (!parsed.access_token && !parsed.refresh_token) {
      throw new Error('Token JSON is missing access_token / refresh_token.');
    }
    return JSON.stringify(parsed);
  }

  static async connect(params: {
    email?: string;
    remoteName?: string;
    backupFolder?: string;
    tokenJson?: string;
  }) {
    const remoteName = (params.remoteName || 'gdrive').trim();
    const backupFolder = (params.backupFolder || 'PalworldBackups').trim().replace(/^\/+|\/+$/g, '');
    const email = (params.email || '').trim();

    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(remoteName)) {
      throw new Error('Remote name must be 1-32 alphanumeric, dash, or underscore characters.');
    }
    if (!backupFolder || backupFolder.includes('..')) {
      throw new Error('Invalid backup folder name.');
    }

    if (process.platform !== 'win32') {
      if (params.tokenJson && params.tokenJson.trim().length > 0) {
        const compactToken = this.extractTokenJson(params.tokenJson);
        await execFileAsync(
          'rclone',
          ['config', 'create', remoteName, 'drive', 'token', compactToken, '--non-interactive'],
          { timeout: 20000 }
        );
      }

      // Verify remote & ensure backup folder exists
      await execFileAsync('rclone', ['mkdir', `${remoteName}:${backupFolder}`], { timeout: 20000 });
      await execFileAsync('rclone', ['lsd', `${remoteName}:`], { timeout: 15000 });
    }

    this.saveSettings({
      remote: remoteName,
      backupFolder,
      email,
    });

    Logger.info(`[GDriveService] Connected Google Drive remote "${remoteName}:${backupFolder}" (${email || 'no email label'})`);
    return this.getStatus();
  }

  static async disconnect(deleteRemote: boolean = false) {
    const current = this.getSettings();
    if (deleteRemote && process.platform !== 'win32' && current.remote) {
      await execFileAsync('rclone', ['config', 'delete', current.remote]).catch(() => {});
    }
    this.saveSettings({ email: '' });
    return this.getStatus();
  }
}

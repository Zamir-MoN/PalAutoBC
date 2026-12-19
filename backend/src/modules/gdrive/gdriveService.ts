import { execFile, spawn, ChildProcess } from 'child_process';
import http from 'http';
import util from 'util';
import { config } from '../../config/index.js';
import { db } from '../../database/index.js';
import { Logger } from '../../utils/logger.js';

const execFileAsync = util.promisify(execFile);

interface ActiveOAuthSession {
  proc: ChildProcess;
  stdout: string;
  stderr: string;
  authUrl: string | null;
  tokenJson: string | null;
  error: string | null;
  createdAt: number;
  clientId?: string;
  clientSecret?: string;
}

export interface GDriveSettings {
  remote: string;
  backupFolder: string;
  email: string;
}

export class GDriveService {
  private static activeOAuth: ActiveOAuthSession | null = null;

  private static fetchRedirectLocation(localUrl: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const req = http.get(localUrl, (res) => {
        const loc = res.headers.location;
        res.resume();
        if (loc && loc.startsWith('https://')) {
          resolve(loc);
        } else {
          reject(new Error(`Unexpected response from rclone auth server (status ${res.statusCode})`));
        }
      });
      req.on('error', reject);
      req.setTimeout(5000, () => {
        req.destroy(new Error('Timeout waiting for rclone OAuth redirect'));
      });
    });
  }

  private static hitLocalCallback(callbackUrl: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const normalized = callbackUrl.trim().replace(/^http:\/\/localhost:53682/, 'http://127.0.0.1:53682');
      if (!/^http:\/\/127\.0\.0\.1:53682\//.test(normalized)) {
        reject(new Error('Please paste the full http://127.0.0.1:53682/... URL from your browser address bar.'));
        return;
      }
      const req = http.get(normalized, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', reject);
      req.setTimeout(10000, () => {
        req.destroy(new Error('Timeout delivering OAuth callback to rclone'));
      });
    });
  }

  static async startOAuth(clientId?: string, clientSecret?: string): Promise<{ authUrl: string }> {
    if (process.platform === 'win32') {
      return {
        authUrl: 'https://accounts.google.com/o/oauth2/v2/auth?client_id=simulated-dev-mode',
      };
    }

    if (this.activeOAuth) {
      try {
        this.activeOAuth.proc.kill('SIGKILL');
      } catch {}
      this.activeOAuth = null;
    }

    const args = ['authorize', 'drive'];
    const cleanId = clientId?.trim();
    const cleanSecret = clientSecret?.trim();
    if (cleanId && cleanSecret) {
      args.push(cleanId, cleanSecret);
    }
    args.push('--auth-no-open-browser');

    const proc = spawn('rclone', args, {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const session: ActiveOAuthSession = {
      proc,
      stdout: '',
      stderr: '',
      authUrl: null,
      tokenJson: null,
      error: null,
      createdAt: Date.now(),
      clientId: cleanId,
      clientSecret: cleanSecret,
    };
    this.activeOAuth = session;

    proc.stdout.on('data', (chunk) => {
      session.stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      session.stderr += chunk.toString();
    });
    proc.on('exit', (code) => {
      if (code !== 0 && !session.tokenJson) {
        session.error = session.stderr || `rclone authorize exited with code ${code}`;
      }
    });

    // Wait up to 8s for local auth link http://127.0.0.1:53682/auth?state=...
    const deadline = Date.now() + 8000;
    let localAuthUrl = '';
    while (Date.now() < deadline) {
      const combined = `${session.stdout}\n${session.stderr}`;
      const match = combined.match(/http:\/\/127\.0\.0\.1:53682\/auth\?[^\s"']+/);
      if (match) {
        localAuthUrl = match[0];
        break;
      }
      if (session.error) {
        throw new Error(session.error);
      }
      await new Promise((r) => setTimeout(r, 200));
    }

    if (!localAuthUrl) {
      try {
        proc.kill('SIGKILL');
      } catch {}
      this.activeOAuth = null;
      throw new Error('Could not start rclone Google login session. Ensure rclone is installed on the VPS.');
    }

    const googleUrl = await this.fetchRedirectLocation(localAuthUrl);
    session.authUrl = googleUrl;
    return { authUrl: googleUrl };
  }

  static async completeOAuth(params: {
    callbackUrl: string;
    email?: string;
    remoteName?: string;
    backupFolder?: string;
  }) {
    if (process.platform === 'win32') {
      return this.connect({
        email: params.email,
        remoteName: params.remoteName,
        backupFolder: params.backupFolder,
      });
    }

    const session = this.activeOAuth;
    if (!session) {
      throw new Error('Google login session expired. Please click "Start Google Sign-In" again.');
    }

    await this.hitLocalCallback(params.callbackUrl);

    // Wait up to 15s for rclone authorize to print the JSON token
    const deadline = Date.now() + 15000;
    let tokenJson = '';
    while (Date.now() < deadline) {
      const start = session.stdout.indexOf('{');
      const end = session.stdout.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try {
          const candidate = session.stdout.slice(start, end + 1);
          const parsed = JSON.parse(candidate);
          if (parsed.access_token || parsed.refresh_token) {
            tokenJson = candidate;
            break;
          }
        } catch {}
      }
      if (session.error) {
        throw new Error(session.error);
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    const sessionClientId = session.clientId;
    const sessionClientSecret = session.clientSecret;

    try {
      session.proc.kill('SIGKILL');
    } catch {}
    this.activeOAuth = null;

    if (!tokenJson) {
      throw new Error('Did not receive OAuth token from rclone. Please try Google Sign-In again.');
    }

    return this.connect({
      email: params.email,
      remoteName: params.remoteName,
      backupFolder: params.backupFolder,
      tokenJson,
      clientId: sessionClientId,
      clientSecret: sessionClientSecret,
    });
  }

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
    clientId?: string;
    clientSecret?: string;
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
        const createArgs = ['config', 'create', remoteName, 'drive'];
        if (params.clientId?.trim() && params.clientSecret?.trim()) {
          createArgs.push('client_id', params.clientId.trim(), 'client_secret', params.clientSecret.trim());
        }
        createArgs.push('token', compactToken, '--non-interactive');
        await execFileAsync('rclone', createArgs, { timeout: 20000 });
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

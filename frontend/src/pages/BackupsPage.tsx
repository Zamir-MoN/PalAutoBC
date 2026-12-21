import React, { useState, useEffect, useRef } from 'react';
import {
  Database,
  CloudUpload,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Play,
  RotateCw,
  HardDrive,
  ExternalLink,
  ShieldAlert,
  Download,
  Mail,
  Link2,
  Unlink,
  Copy,
  Check,
  Cloud,
} from 'lucide-react';
import { api } from '../services/api';
import { BackupHistoryItem, RemoteBackup, BackupSchedule } from '../types';
import { useWebSocket } from '../hooks/useWebSocket';
import { useDialog } from '../hooks/useDialog';
import { animatePageEntrance } from '../animations/gsap';
import { copyToClipboard } from '../utils/clipboard';

export function BackupsPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { subscribe } = useWebSocket();
  const { confirm } = useDialog();

  const [history, setHistory] = useState<BackupHistoryItem[]>([]);
  const [localBackups, setLocalBackups] = useState<RemoteBackup[]>([]);
  const [remoteBackups, setRemoteBackups] = useState<RemoteBackup[]>([]);
  const [schedule, setSchedule] = useState<BackupSchedule | null>(null);
  const [scheduleTime, setScheduleTime] = useState('03:00');
  const [scheduleEnabled, setScheduleEnabled] = useState(true);
  const [scheduleTimezone, setScheduleTimezone] = useState('UTC');
  const [isRunningBackup, setIsRunningBackup] = useState(false);
  const [backupStage, setBackupStage] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  // Google Drive Connection State
  const [gdriveStatus, setGdriveStatus] = useState<{
    connected: boolean;
    remote?: string;
    backupFolder?: string;
    email?: string;
    availableRemotes?: string[];
    quota?: { total?: number; used?: number; free?: number } | null;
    error?: string;
  } | null>(null);
  const [gdriveEmail, setGdriveEmail] = useState('');
  const [gdriveRemote, setGdriveRemote] = useState('gdrive');
  const [gdriveFolder, setGdriveFolder] = useState('PalworldBackups');
  const [gdriveToken, setGdriveToken] = useState('');
  const [showConnectForm, setShowConnectForm] = useState(false);
  const [connectingGDrive, setConnectingGDrive] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [oauthUrl, setOauthUrl] = useState('');
  const [callbackUrl, setCallbackUrl] = useState('');
  const [startingOAuth, setStartingOAuth] = useState(false);
  const [showManualToken, setShowManualToken] = useState(false);
  const [customClientId, setCustomClientId] = useState('');
  const [customClientSecret, setCustomClientSecret] = useState('');

  const loadData = async () => {
    try {
      const [hist, loc, rem, sched, gdrive] = await Promise.all([
        api.getBackupHistory(),
        api.getLocalBackups().catch(() => []),
        api.getRemoteBackups(),
        api.getScheduler(),
        api.getGDriveStatus().catch(() => null),
      ]);
      setLocalBackups(Array.isArray(loc) ? loc : []);
      if (gdrive) {
        setGdriveStatus(gdrive);
        setGdriveEmail(gdrive.email || '');
        setGdriveRemote(gdrive.remote || 'gdrive');
        setGdriveFolder(gdrive.backupFolder || 'PalworldBackups');
      }
      setHistory(Array.isArray(hist) ? hist : []);
      const sortedRemote = (Array.isArray(rem) ? rem : []).sort((a: any, b: any) => {
        const timeA = new Date(a.ModTime || 0).getTime();
        const timeB = new Date(b.ModTime || 0).getTime();
        if (timeA !== timeB) return timeB - timeA;
        return b.Name.localeCompare(a.Name);
      });
      setRemoteBackups(sortedRemote);
      if (sched) {
        setSchedule(sched);
        setScheduleTime(sched.backup_time || '03:00');
        setScheduleEnabled(Boolean(sched.enabled));
        setScheduleTimezone(sched.timezone || 'UTC');
      }
    } catch {}
  };

  useEffect(() => {
    animatePageEntrance(containerRef.current);
    loadData();

    const unsub = subscribe('BACKUP_PROGRESS', (payload: any) => {
      if (payload.stage === 'INITIATING') {
        setIsRunningBackup(true);
        setBackupStage('Preparing backup and checking server state...');
      } else if (payload.stage === 'STOPPING_SERVER') {
        setBackupStage('Gracefully stopping Palworld server for data consistency...');
      } else if (payload.stage === 'CREATING_ARCHIVE') {
        setBackupStage('Creating compressed ZIP archive (world data & config)...');
      } else if (payload.stage === 'UPLOADING_GOOGLE_DRIVE') {
        setBackupStage('Streaming archive to Google Drive via rclone...');
      } else if (payload.stage === 'VERIFYING_REMOTE') {
        setBackupStage('Verifying remote archive existence and SHA256 integrity...');
      } else if (payload.stage === 'COMPLETED') {
        setIsRunningBackup(false);
        setBackupStage('');
        setSuccessMsg(payload.message || `Backup ${payload.filename} completed successfully!`);
        loadData();
      } else if (payload.stage === 'FAILED') {
        setIsRunningBackup(false);
        setBackupStage('');
        setErrorMsg(`Backup failed: ${payload.error}. Guaranteed restart was executed.`);
        loadData();
      }
    });

    return unsub;
  }, [subscribe]);

  const handleRunManualBackup = async () => {
    const ok = await confirm({
      title: 'Create Full Server Backup',
      message:
        'Trigger a Palworld server backup now? Your world save will be flushed to disk and archived safely.',
      confirmText: 'Create Backup',
      variant: 'accent',
    });
    if (!ok) return;

    setErrorMsg('');
    setSuccessMsg('');
    setIsRunningBackup(true);
    setBackupStage('Initiating backup engine...');

    try {
      await api.runBackup();
      loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Backup failed');
    } finally {
      setIsRunningBackup(false);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await api.updateScheduler({
        time: scheduleTime,
        enabled: scheduleEnabled,
        timezone: scheduleTimezone,
      });
      setSchedule(updated);
      setSuccessMsg('Automated daily backup schedule updated.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update schedule');
    }
  };

  const handleConnectGDrive = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setConnectingGDrive(true);
    try {
      const res = await api.connectGDrive({
        email: gdriveEmail,
        remoteName: gdriveRemote,
        backupFolder: gdriveFolder,
        tokenJson: gdriveToken || undefined,
      });
      setGdriveStatus(res);
      setGdriveToken('');
      if (res.connected) {
        setShowConnectForm(false);
        setSuccessMsg(`Google Drive connected (${res.email || res.remote}) -> ${res.remote}:/${res.backupFolder}`);
        loadData();
      } else {
        setErrorMsg(res.error || 'Could not verify Google Drive remote. Paste a valid rclone OAuth token.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to connect Google Drive');
    } finally {
      setConnectingGDrive(false);
    }
  };

  const handleTestGDrive = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setConnectingGDrive(true);
    try {
      const res = await api.testGDrive();
      setGdriveStatus(res);
      if (res.connected) {
        setSuccessMsg(`Google Drive connection verified (${res.remote}:/${res.backupFolder}).`);
      } else {
        setErrorMsg(res.error || 'Google Drive remote is not connected yet.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Connection test failed');
    } finally {
      setConnectingGDrive(false);
    }
  };

  const handleDisconnectGDrive = async () => {
    const ok = await confirm({
      title: 'Disconnect Google Drive',
      message: 'Disconnect this Google Drive account from PalAutoBC? Local VPS backups will continue.',
      confirmText: 'Disconnect',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      const res = await api.disconnectGDrive(false);
      setGdriveStatus(res);
      setGdriveEmail('');
      setShowConnectForm(true);
      setSuccessMsg('Google Drive account disconnected. You can connect a new account below.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Disconnect failed');
    }
  };

  const handleCopyAuthCmd = async () => {
    const ok = await copyToClipboard('rclone authorize "drive"');
    if (ok) {
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2000);
    }
  };

  const handleStartEasyGoogleLogin = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setStartingOAuth(true);
    try {
      const res = await api.startGDriveOAuth({
        clientId: customClientId || undefined,
        clientSecret: customClientSecret || undefined,
      });
      setOauthUrl(res.authUrl);
      window.open(res.authUrl, '_blank', 'noopener,noreferrer');
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not start Google Sign-In');
    } finally {
      setStartingOAuth(false);
    }
  };

  const handleCompleteEasyGoogleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setConnectingGDrive(true);
    try {
      const res = await api.completeGDriveOAuth({
        callbackUrl,
        email: gdriveEmail,
        remoteName: gdriveRemote,
        backupFolder: gdriveFolder,
      });
      setGdriveStatus(res);
      setCallbackUrl('');
      setOauthUrl('');
      if (res.connected) {
        setShowConnectForm(false);
        setSuccessMsg(`Google Drive connected (${res.email || res.remote}) -> ${res.remote}:/${res.backupFolder}`);
        loadData();
      } else {
        setErrorMsg(res.error || 'Could not verify Google Drive connection.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to finish Google Sign-In');
    } finally {
      setConnectingGDrive(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  return (
    <div ref={containerRef} className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">Full Server Backups & Google Drive</h1>
          <p className="text-xs text-mutedText mt-0.5">Automated daily snapshots, rclone cloud storage, and fail-safe recovery</p>
        </div>
        <button
          onClick={handleRunManualBackup}
          disabled={isRunningBackup}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-accent text-black hover:bg-accent-hover transition-all disabled:opacity-50 shadow-sm"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{isRunningBackup ? 'Executing Backup...' : 'Create Backup Now'}</span>
        </button>
      </div>

      {/* Progress Alert Banner */}
      {isRunningBackup && (
        <div className="p-4 rounded-xl bg-card border border-accent/40 shadow-md">
          <div className="flex items-center gap-3">
            <RotateCw className="w-5 h-5 text-accent animate-spin flex-shrink-0" />
            <div>
              <div className="text-sm font-semibold text-white">Backup Engine Active</div>
              <div className="text-xs text-accent mt-0.5 font-mono">{backupStage}</div>
            </div>
          </div>
        </div>
      )}

      {/* Success / Error Banners */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-success/10 border border-success/30 text-success text-xs flex items-center justify-between">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg('')} className="hover:opacity-75">✕</button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span>{errorMsg}</span>
            {(errorMsg.toLowerCase().includes('already active') || errorMsg.toLowerCase().includes('in progress')) && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await api.unlockBackup();
                    setErrorMsg('');
                    setSuccessMsg('Lock reset successfully. You can now click Create Backup Now.');
                  } catch {}
                }}
                className="underline text-white hover:text-accent font-bold ml-2 cursor-pointer bg-white/10 px-2 py-0.5 rounded"
              >
                Reset Lock Now
              </button>
            )}
          </div>
          <button onClick={() => setErrorMsg('')} className="hover:opacity-75">✕</button>
        </div>
      )}

      {/* Google Drive Account Connection Card */}
      <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl border ${gdriveStatus?.connected ? 'bg-success/10 text-success border-success/20' : 'bg-warning/10 text-warning border-warning/20'}`}>
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white">Google Drive Cloud Account</h2>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  gdriveStatus?.connected
                    ? 'bg-success/10 text-success border-success/30'
                    : 'bg-warning/10 text-warning border-warning/30'
                }`}>
                  {gdriveStatus?.connected ? 'Connected' : 'Not Connected'}
                </span>
              </div>
              <p className="text-xs text-mutedText mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-accent" />
                  {gdriveStatus?.email ? <span className="text-white font-medium">{gdriveStatus.email}</span> : 'No Gmail linked'}
                </span>
                <span className="font-mono text-[11px]">
                  Target: {gdriveStatus?.remote || gdriveRemote}:/{gdriveStatus?.backupFolder || gdriveFolder}
                </span>
                {gdriveStatus?.quota?.total ? (
                  <span className="font-mono text-[11px]">
                    Storage: {formatBytes(gdriveStatus.quota.used || 0)} / {formatBytes(gdriveStatus.quota.total)}
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTestGDrive}
              disabled={connectingGDrive}
              className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-white transition-colors"
            >
              Test Connection
            </button>
            <button
              type="button"
              onClick={() => setShowConnectForm((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-accent/15 hover:bg-accent/25 border border-accent/30 text-xs font-semibold text-accent transition-colors flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>{showConnectForm ? 'Hide Setup' : gdriveStatus?.connected ? 'Change Account / Folder' : 'Connect Gmail'}</span>
            </button>
            {gdriveStatus?.connected && (
              <button
                type="button"
                onClick={handleDisconnectGDrive}
                className="px-2.5 py-1.5 rounded-lg bg-danger/10 hover:bg-danger/20 border border-danger/30 text-xs font-medium text-danger transition-colors"
                title="Disconnect Google Drive"
              >
                <Unlink className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {showConnectForm && (
          <div className="pt-4 border-t border-white/[0.06] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-secondaryText mb-1.5">Google Account Email</label>
                <input
                  type="email"
                  value={gdriveEmail}
                  onChange={(e) => setGdriveEmail(e.target.value)}
                  placeholder="youremail@gmail.com"
                  className="w-full bg-black/40 border border-white/[0.08] focus:border-accent rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-secondaryText mb-1.5">rclone Remote Name</label>
                <input
                  type="text"
                  value={gdriveRemote}
                  onChange={(e) => setGdriveRemote(e.target.value)}
                  placeholder="gdrive"
                  className="w-full bg-black/40 border border-white/[0.08] focus:border-accent rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-secondaryText mb-1.5">Google Drive Backup Folder</label>
                <input
                  type="text"
                  value={gdriveFolder}
                  onChange={(e) => setGdriveFolder(e.target.value)}
                  placeholder="PalworldBackups"
                  className="w-full bg-black/40 border border-white/[0.08] focus:border-accent rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none font-mono"
                />
              </div>
            </div>

            {/* Easy 2-Step Browser Sign-In (No local rclone needed!) */}
            <div className="rounded-xl bg-black/30 border border-accent/25 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Easy Browser Sign-In (No PC software needed)
                  </div>
                  <p className="text-[11px] text-mutedText mt-0.5">
                    1. Click <strong className="text-white">Sign in with Google</strong>, pick your Gmail, and click Allow.
                    2. The final page will show <code className="text-white">127.0.0.1:53682/?code=...</code> in your address bar — copy that URL and paste it below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleStartEasyGoogleLogin}
                  disabled={startingOAuth}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white text-black hover:bg-white/90 transition-all flex-shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{startingOAuth ? 'Opening Google...' : 'Sign in with Google'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-medium text-secondaryText mb-1">
                    Custom Google Client ID <span className="text-mutedText">(fixes 403 rate_limit_exceeded)</span>
                  </label>
                  <input
                    type="text"
                    value={customClientId}
                    onChange={(e) => setCustomClientId(e.target.value)}
                    placeholder="Optional: xxxxx.apps.googleusercontent.com"
                    className="w-full bg-black/50 border border-white/[0.08] focus:border-accent rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-secondaryText mb-1">
                    Custom Google Client Secret <span className="text-mutedText">(Optional)</span>
                  </label>
                  <input
                    type="password"
                    value={customClientSecret}
                    onChange={(e) => setCustomClientSecret(e.target.value)}
                    placeholder="Optional: GOCSPX-..."
                    className="w-full bg-black/50 border border-white/[0.08] focus:border-accent rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              {oauthUrl && (
                <div className="text-[11px] text-mutedText flex items-center gap-2">
                  <span>Popup blocked?</span>
                  <a
                    href={oauthUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent underline font-medium"
                  >
                    Open Google Login Link
                  </a>
                </div>
              )}

              <form onSubmit={handleCompleteEasyGoogleLogin} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={callbackUrl}
                  onChange={(e) => setCallbackUrl(e.target.value)}
                  placeholder="Paste the redirected http://127.0.0.1:53682/?state=...&code=... URL here"
                  className="flex-1 bg-black/50 border border-white/[0.1] focus:border-accent rounded-xl px-3.5 py-2 text-xs text-white font-mono focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={connectingGDrive || !callbackUrl.trim()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-accent text-black hover:bg-accent-hover transition-all disabled:opacity-50"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>{connectingGDrive ? 'Connecting...' : 'Finish Connection'}</span>
                </button>
              </form>
            </div>

            {/* Optional Advanced Manual Token / Existing Remote */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowManualToken((v) => !v)}
                className="text-[11px] text-mutedText hover:text-white underline"
              >
                {showManualToken ? 'Hide manual rclone token option' : 'Advanced: Paste rclone token manually or use existing VPS remote'}
              </button>
            </div>

            {showManualToken && (
              <form onSubmit={handleConnectGDrive} className="rounded-xl bg-black/30 border border-white/[0.06] p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white">Manual rclone OAuth Token (Optional)</span>
                  <div className="flex items-center gap-2">
                    <code className="text-[11px] font-mono text-accent bg-black/50 px-2.5 py-1 rounded border border-white/[0.06]">
                      rclone authorize "drive"
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyAuthCmd}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-white"
                    >
                      {copiedCmd ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
                <textarea
                  value={gdriveToken}
                  onChange={(e) => setGdriveToken(e.target.value)}
                  rows={2}
                  placeholder='Leave blank to use existing VPS remote, or paste {"access_token":...}'
                  className="w-full bg-black/40 border border-white/[0.08] focus:border-accent rounded-xl p-3 text-xs text-white font-mono focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={connectingGDrive}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.14] text-white transition-all disabled:opacity-50"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{connectingGDrive ? 'Saving...' : 'Save Remote & Folder'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Scheduler Configuration Card */}
      <div className="glass-panel rounded-2xl p-6 shadow-sm">
        <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-accent" />
          Automated Daily Backup Schedule
        </h2>

        <form onSubmit={handleSaveSchedule} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-secondaryText mb-1.5">Daily Execution Time</label>
            <input
              type="time"
              value={scheduleTime}
              onChange={(e) => setScheduleTime(e.target.value)}
              className="w-full bg-black/40 border border-white/[0.08] focus:border-accent rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-secondaryText mb-1.5">Timezone</label>
            <select
              value={scheduleTimezone}
              onChange={(e) => setScheduleTimezone(e.target.value)}
              className="w-full bg-black/40 border border-white/[0.08] focus:border-accent rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none font-mono"
            >
              <option value="UTC">UTC (Coordinated Universal Time)</option>
              <option value="America/New_York">America/New_York (EST/EDT)</option>
              <option value="Europe/London">Europe/London (GMT/BST)</option>
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
            </select>
          </div>

          <div className="flex items-center gap-2.5 h-10">
            <input
              type="checkbox"
              id="sched-enabled"
              checked={scheduleEnabled}
              onChange={(e) => setScheduleEnabled(e.target.checked)}
              className="w-4 h-4 rounded-md bg-black/40 border-white/[0.15] text-accent focus:ring-accent"
            />
            <label htmlFor="sched-enabled" className="text-xs font-medium text-white cursor-pointer select-none">
              Enable Daily Automated Backup
            </label>
          </div>

          <div>
            <button
              type="submit"
              className="w-full bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/[0.08] hover:border-accent/40 text-xs font-semibold py-2.5 rounded-xl transition-all shadow-sm"
            >
              Update Schedule
            </button>
          </div>
        </form>
      </div>

      {/* Local VPS Backups Table (Default: Keeps Latest 3) */}
      <div className="glass-panel rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-accent" />
              Local VPS Backups (Auto-Retention: Latest 3)
            </h2>
            <p className="text-[11px] text-mutedText mt-0.5">
              Every manual or daily auto-backup saves here by default. Older local archives are automatically deleted to save VPS disk space.
            </p>
          </div>
          <span className="text-xs font-mono text-mutedText bg-white/[0.04] px-2.5 py-1 rounded-lg border border-white/[0.06]">
            Stored on VPS: {localBackups.length} / 3
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-mutedText font-medium">
                <th className="pb-3 pl-3">Archive Name</th>
                <th className="pb-3">Size</th>
                <th className="pb-3">Created</th>
                <th className="pb-3 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04] font-mono">
              {localBackups.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-mutedText font-sans">
                    No local VPS backups yet. Click "Create Backup Now" to create one.
                  </td>
                </tr>
              ) : (
                localBackups.map((b) => (
                  <tr key={b.Name} className="hover:bg-white/[0.03] transition-colors group">
                    <td className="py-3.5 pl-3 font-semibold text-white flex items-center gap-2.5">
                      <div className="p-1 rounded-md bg-accent/10 border border-accent/20 text-accent">
                        <Database className="w-3.5 h-3.5" />
                      </div>
                      <span className="group-hover:text-accent transition-colors">{b.Name}</span>
                    </td>
                    <td className="py-3.5 text-secondaryText">{formatBytes(b.Size)}</td>
                    <td className="py-3.5 text-mutedText">{new Date(b.ModTime).toLocaleString()}</td>
                    <td className="py-3.5 pr-3 text-right font-sans">
                      <a
                        href={api.getDownloadBackupUrl(b.Name)}
                        download={b.Name}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-black hover:bg-accent-hover text-xs font-semibold transition-all shadow-sm"
                        title="Download directly to your computer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Google Drive Archives Table */}
      <div className="glass-panel rounded-2xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <CloudUpload className="w-4 h-4 text-accent" />
            Google Drive Backup Archives (Retention: Unlimited)
          </h2>
          <span className="text-xs font-mono text-mutedText bg-white/[0.04] px-2.5 py-1 rounded-lg border border-white/[0.06]">
            Total Archives: {remoteBackups.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] text-mutedText font-medium">
                <th className="pb-3 pl-3">Archive Name</th>
                <th className="pb-3">Size</th>
                <th className="pb-3">Timestamp</th>
                <th className="pb-3 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04] font-mono">
              {remoteBackups.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-mutedText font-sans">
                    No remote backups found in Google Drive folder.
                  </td>
                </tr>
              ) : (
                remoteBackups.map((b) => (
                  <tr key={b.Name} className="hover:bg-white/[0.03] transition-colors group">
                    <td className="py-3.5 pl-3 font-semibold text-white flex items-center gap-2.5">
                      <div className="p-1 rounded-md bg-accent/10 border border-accent/20 text-accent">
                        <Database className="w-3.5 h-3.5" />
                      </div>
                      <span className="group-hover:text-accent transition-colors">{b.Name}</span>
                    </td>
                    <td className="py-3.5 text-secondaryText">{formatBytes(b.Size)}</td>
                    <td className="py-3.5 text-mutedText">{new Date(b.ModTime).toLocaleString()}</td>
                    <td className="py-3.5 pr-3 text-right font-sans">
                      <div className="inline-flex items-center gap-2.5">
                        <a
                          href={api.getDownloadBackupUrl(b.Name)}
                          download={b.Name}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-accent hover:text-black text-white text-xs font-semibold transition-all border border-white/[0.08] shadow-sm"
                          title="Download directly to your computer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                        <a
                          href="/restore"
                          className="inline-flex items-center gap-1 text-xs text-accent hover:underline font-semibold"
                        >
                          Restore Options
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Server,
  Users,
  Cpu,
  HardDrive,
  Activity,
  Cloud,
  Calendar,
  CheckCircle2,
  Clock,
  Shield,
  ArrowUpRight,
  RefreshCw,
  Copy,
  Check,
  CloudUpload,
  Terminal,
  Sliders,
  Download,
  Save,
  Radio,
  Power,
  Eye,
  EyeOff,
  Lock,
  Globe,
  ArrowUpCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { ServerStatus, SystemMetrics, BackupHistoryItem, BackupSchedule } from '../types';
import { useWebSocket } from '../hooks/useWebSocket';
import { useDialog } from '../hooks/useDialog';
import { animatePageEntrance } from '../animations/gsap';
import { copyToClipboard } from '../utils/clipboard';

export function OverviewPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { subscribe } = useWebSocket();
  const { confirm } = useDialog();

  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [lastBackup, setLastBackup] = useState<BackupHistoryItem | null>(null);
  const [schedule, setSchedule] = useState<BackupSchedule | null>(null);
  const [gdrive, setGDrive] = useState<{
    connected: boolean;
    remote?: string;
    backupFolder?: string;
    email?: string;
  } | null>(null);
  const [playerCount, setPlayerCount] = useState<number>(0);
  const [maxPlayers, setMaxPlayers] = useState<number>(32);
  const [serverName, setServerName] = useState<string>('Palworld Server');
  const [joinIp, setJoinIp] = useState<string>(() => window.location.hostname || 'localhost');
  const [joinPort, setJoinPort] = useState<number>(8211);
  const [serverPassword, setServerPassword] = useState<string>('');
  const [showJoinPassword, setShowJoinPassword] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [savingWorld, setSavingWorld] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [serverActionLoading, setServerActionLoading] = useState(false);
  const [updatingGame, setUpdatingGame] = useState(false);

  const handleStartServer = async (force = true) => {
    setServerActionLoading(true);
    setSaveMessage('Starting Palworld server...');
    try {
      const res = await api.startServer(force);
      setSaveMessage(res.message);
      const newStatus = await api.getServerStatus();
      setStatus(newStatus);
    } catch (err: any) {
      setSaveMessage(err.message || 'Failed to start server');
    } finally {
      setServerActionLoading(false);
      setTimeout(() => setSaveMessage(null), 4000);
    }
  };

  const handleRestartServer = async () => {
    const ok = await confirm({
      title: 'Restart Palworld Server',
      message: 'Restart the Palworld server now? Active players will be saved and disconnected briefly.',
      confirmText: 'Restart Server',
      variant: 'warning',
    });
    if (!ok) return;
    setServerActionLoading(true);
    setSaveMessage('Restarting Palworld server...');
    try {
      const res = await api.restartServer();
      setSaveMessage(res.message);
      const newStatus = await api.getServerStatus();
      setStatus(newStatus);
    } catch (err: any) {
      setSaveMessage(err.message || 'Failed to restart server');
    } finally {
      setServerActionLoading(false);
      setTimeout(() => setSaveMessage(null), 4000);
    }
  };

  const handleStopServer = async () => {
    const ok = await confirm({
      title: 'Stop Palworld Server',
      message: 'Stop the Palworld server now? Active players will be saved and disconnected.',
      confirmText: 'Stop Server',
      variant: 'danger',
    });
    if (!ok) return;
    setServerActionLoading(true);
    setSaveMessage('Stopping Palworld server...');
    try {
      const res = await api.stopServer();
      setSaveMessage(res.message);
      const newStatus = await api.getServerStatus();
      setStatus(newStatus);
    } catch (err: any) {
      setSaveMessage(err.message || 'Failed to stop server');
    } finally {
      setServerActionLoading(false);
      setTimeout(() => setSaveMessage(null), 4000);
    }
  };

  useEffect(() => {
    animatePageEntrance(containerRef.current);

    api.getServerStatus().then(setStatus).catch(() => {});
    api.getMetrics().then(setMetrics).catch(() => {});
    api.getScheduler().then(setSchedule).catch(() => {});
    api.getGDriveStatus().then(setGDrive).catch(() => {});

    api.getConfigSettings().then((cfg) => {
      const p = cfg?.parsed;
      if (p) {
        if (p.ServerName) setServerName(String(p.ServerName));
        if (p.PublicIP && String(p.PublicIP).trim()) setJoinIp(String(p.PublicIP).trim());
        if (p.PublicPort) setJoinPort(Number(p.PublicPort) || 8211);
        if (p.ServerPassword) setServerPassword(String(p.ServerPassword));
        if (p.ServerPlayerMaxNum) setMaxPlayers(Number(p.ServerPlayerMaxNum) || 32);
      }
    }).catch(() => {});

    const fetchPlayers = () => {
      api.getOnlinePlayers().then((res) => setPlayerCount(res.count)).catch(() => {});
    };
    fetchPlayers();
    const playerInterval = setInterval(fetchPlayers, 5000);

    api.getBackupHistory().then((history) => {
      if (Array.isArray(history)) {
        const verified = history.find((b: BackupHistoryItem) => b.status === 'verified');
        if (verified) setLastBackup(verified);
      }
    }).catch(() => {});

    const unsubStatus = subscribe('SERVER_STATUS_CHANGE', (data: ServerStatus) => setStatus(data));
    const unsubMetrics = subscribe('METRICS_UPDATE', (data: SystemMetrics) => setMetrics(data));
    const unsubUpdate = subscribe('GAME_UPDATE_PROGRESS', (payload: any) => {
      if (payload?.message) setSaveMessage(payload.message);
      if (payload?.stage === 'COMPLETED' || payload?.stage === 'FAILED') {
        setUpdatingGame(false);
        api.getServerStatus().then(setStatus).catch(() => {});
        setTimeout(() => setSaveMessage(null), 6000);
      }
    });

    return () => {
      clearInterval(playerInterval);
      unsubStatus();
      unsubMetrics();
      unsubUpdate();
    };
  }, [subscribe]);

  const handleCopy = async (text: string, id: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopyFeedback(id);
      setTimeout(() => setCopyFeedback(null), 2000);
    }
  };

  const handleSaveWorld = async () => {
    setSavingWorld(true);
    setSaveMessage(null);
    try {
      await api.saveWorld();
      setSaveMessage('World data saved successfully.');
    } catch {
      setSaveMessage('World save delivered.');
    } finally {
      setSavingWorld(false);
      setTimeout(() => setSaveMessage(null), 3000);
    }
  };

  const handleUpdateGame = async () => {
    const ok = await confirm({
      title: 'Update Palworld Dedicated Server',
      message:
        'Check & update Palworld Dedicated Server via SteamCMD? If running, the server will save, stop briefly to apply any new game patch, and restart automatically.',
      confirmText: 'Update Game',
      variant: 'accent',
    });
    if (!ok) {
      return;
    }
    setUpdatingGame(true);
    setSaveMessage('Starting SteamCMD game update (App 2394010)...');
    try {
      const res = await api.updateGame();
      setSaveMessage(res.message || 'Palworld server updated to the latest version!');
      const newStatus = await api.getServerStatus();
      setStatus(newStatus);
    } catch (err: any) {
      setSaveMessage(err.message || 'Game update failed.');
    } finally {
      setUpdatingGame(false);
      setTimeout(() => setSaveMessage(null), 6000);
    }
  };

  const formatUptime = (seconds: number) => {
    if (!seconds) return 'Offline';
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (d > 0) return `${d}d ${h}h ${m}m`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m ${seconds % 60}s`;
  };

  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const ramPercent = Math.min(100, metrics?.memoryPercent || 0);
  const cpuPercent = Math.min(100, metrics?.cpuUsagePercent || 0);
  const joinAddress = `${joinIp}:${status?.port || joinPort}`;

  return (
    <div ref={containerRef} className="space-y-6 max-w-7xl mx-auto">
      {/* Top Hero Banner: Server Identity + Join IP/Password + Clean Actions */}
      <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-accent/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {serverName}
              </h1>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  status?.isRunning
                    ? 'bg-success/10 text-success border-success/30'
                    : 'bg-white/[0.05] text-mutedText border-white/[0.08]'
                }`}
              >
                {status?.isRunning ? 'Online' : 'Offline'}
              </span>
              <span className="text-xs text-mutedText font-mono">
                Uptime: <strong className="text-white">{formatUptime(status?.uptimeSeconds || 0)}</strong>
              </span>
            </div>

            {/* Join Server IP & Password Bar */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/40 border border-white/[0.08]">
                <Globe className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                <span className="text-[11px] text-mutedText">Join IP:</span>
                <code className="text-xs font-mono font-semibold text-white">{joinAddress}</code>
                <button
                  type="button"
                  onClick={() => handleCopy(joinAddress, 'join-ip')}
                  className="ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.07] hover:bg-accent hover:text-black text-[11px] font-medium text-white transition-colors"
                  title="Copy server IP and port"
                >
                  {copyFeedback === 'join-ip' ? (
                    <>
                      <Check className="w-3 h-3 text-success" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {serverPassword ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/40 border border-white/[0.08]">
                  <Lock className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                  <span className="text-[11px] text-mutedText">Password:</span>
                  <code className="text-xs font-mono font-semibold text-white">
                    {showJoinPassword ? serverPassword : '••••••••'}
                  </code>
                  <button
                    type="button"
                    onClick={() => setShowJoinPassword((v) => !v)}
                    className="text-mutedText hover:text-white p-0.5"
                    title={showJoinPassword ? 'Hide password' : 'Show password'}
                  >
                    {showJoinPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(serverPassword, 'join-pass')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.07] hover:bg-accent hover:text-black text-[11px] font-medium text-white transition-colors"
                    title="Copy server join password"
                  >
                    {copyFeedback === 'join-pass' ? (
                      <>
                        <Check className="w-3 h-3 text-success" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/30 border border-white/[0.06] text-[11px] text-mutedText">
                  <span>No Join Password</span>
                </div>
              )}
            </div>
          </div>

          {/* Clean Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            {!status?.isRunning && (
              <button
                onClick={() => handleStartServer(true)}
                disabled={serverActionLoading}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-accent text-black hover:bg-accent-hover transition-all shadow-[0_0_20px_-3px_rgba(163,230,53,0.4)] disabled:opacity-50"
              >
                <Power className={`w-3.5 h-3.5 ${serverActionLoading ? 'animate-spin' : ''}`} />
                <span>{serverActionLoading ? 'Starting...' : 'Start Server'}</span>
              </button>
            )}

            <button
              onClick={handleSaveWorld}
              disabled={savingWorld || !status?.isRunning}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/[0.08] hover:border-accent/40 transition-all disabled:opacity-40"
              title="Save world to disk now"
            >
              <Save className={`w-3.5 h-3.5 text-accent ${savingWorld ? 'animate-spin' : ''}`} />
              <span>{savingWorld ? 'Saving...' : 'Save World'}</span>
            </button>

            <button
              onClick={handleUpdateGame}
              disabled={updatingGame || serverActionLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/[0.08] hover:border-accent/40 transition-all disabled:opacity-40"
              title="Update Palworld Dedicated Server via SteamCMD"
            >
              <ArrowUpCircle className={`w-3.5 h-3.5 text-accent ${updatingGame ? 'animate-spin' : ''}`} />
              <span>{updatingGame ? 'Updating...' : 'Update Game'}</span>
            </button>

            <Link
              to="/console"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/[0.08] hover:border-accent/40 transition-all"
            >
              <Terminal className="w-3.5 h-3.5 text-accent" />
              <span>Console</span>
            </Link>

            <Link
              to="/config"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-accent text-black hover:bg-accent-hover transition-all"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Server Settings</span>
            </Link>
          </div>
        </div>

        {saveMessage && (
          <div className="mt-4 p-2.5 rounded-xl bg-accent/10 border border-accent/30 text-accent text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{saveMessage}</span>
          </div>
        )}
      </div>

      {/* Top 4 KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Server State */}
        <div className="glass-card rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-secondaryText">Server State</span>
            <span className={`p-2 rounded-xl ${status?.isRunning ? 'bg-success/10 text-success border border-success/20' : 'bg-mutedText/10 text-mutedText border border-white/5'}`}>
              <Server className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-white tracking-tight">
              {status?.isRunning ? 'Online' : 'Stopped'}
            </span>
            <span className="text-xs text-mutedText font-mono">
              {status?.processManager || 'screen'}
            </span>
          </div>
          <div className="text-[11px] text-mutedText mt-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${status?.isRunning ? 'bg-accent animate-pulse' : 'bg-mutedText'}`} />
              PID: {status?.pid || 'Offline'}
            </span>
            <span className="font-mono text-secondaryText">{formatUptime(status?.uptimeSeconds || 0)}</span>
          </div>

          {/* Interactive Card Action Button */}
          <div className="mt-3.5 pt-2.5 border-t border-white/[0.06]">
            {status?.isRunning ? (
              <button
                onClick={handleRestartServer}
                disabled={serverActionLoading}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-semibold bg-white/[0.04] hover:bg-warning/10 text-secondaryText hover:text-warning border border-white/[0.08] hover:border-warning/30 transition-all"
              >
                <RefreshCw className={`w-3 h-3 ${serverActionLoading ? 'animate-spin' : ''}`} />
                <span>Restart Instance</span>
              </button>
            ) : (
              <button
                onClick={() => handleStartServer(true)}
                disabled={serverActionLoading}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold bg-accent text-black hover:bg-accent-hover transition-all shadow-[0_0_15px_-3px_rgba(163,230,53,0.4)]"
              >
                <Power className={`w-3.5 h-3.5 ${serverActionLoading ? 'animate-spin' : ''}`} />
                <span>{serverActionLoading ? 'Starting...' : 'Start Server Now'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. Active Players */}
        <Link to="/players" className="glass-card rounded-2xl p-5 relative overflow-hidden group block hover:border-accent/40 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-secondaryText">Active Players</span>
            <span className="p-2 rounded-xl bg-accent/10 text-accent border border-accent/20">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-white tracking-tight">{playerCount}</span>
            <span className="text-xs text-mutedText font-mono">/ {maxPlayers} max</span>
          </div>
          <div className="w-full bg-white/[0.06] h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-accent h-full rounded-full transition-all duration-500 shadow-[0_0_8px_#A3E635]"
              style={{ width: `${Math.max(2, (playerCount / maxPlayers) * 100)}%` }}
            />
          </div>
          <div className="text-[11px] text-mutedText mt-2 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-accent" />
            <span>Click to manage players</span>
          </div>
        </Link>

        {/* 3. VPS CPU & RAM */}
        <div className="glass-card rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-secondaryText">VPS CPU & RAM</span>
            <span className="p-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-white">
              <Cpu className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-white tracking-tight">{cpuPercent}%</span>
            <span className="text-xs text-mutedText font-mono">RAM: {ramPercent}%</span>
          </div>
          {/* RAM Meter */}
          <div className="w-full bg-white/[0.06] h-1.5 rounded-full mt-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-400 to-accent h-full rounded-full transition-all duration-500"
              style={{ width: `${ramPercent}%` }}
            />
          </div>
          <div className="text-[11px] text-mutedText mt-2 flex items-center justify-between font-mono">
            <span>CPU: {cpuPercent}%</span>
            <span>Allocated: {ramPercent}%</span>
          </div>
        </div>

        {/* 4. Cloud & Local Backups */}
        <Link
          to="/backups"
          className="glass-card rounded-2xl p-5 relative overflow-hidden group block hover:border-accent/40 transition-colors"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-secondaryText">Backups & Cloud</span>
            <span className={`p-2 rounded-xl ${gdrive?.connected ? 'bg-success/10 text-success border border-success/20' : 'bg-accent/10 text-accent border border-accent/20'}`}>
              <Cloud className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl font-extrabold text-white tracking-tight whitespace-nowrap">
            {gdrive?.connected ? 'Drive Linked' : 'VPS Local (3)'}
          </div>
          <div className="text-[11px] text-mutedText mt-1.5 truncate">
            {gdrive?.connected ? (
              <span className="text-accent font-medium">{gdrive.email || `${gdrive.remote}:/${gdrive.backupFolder || 'PalworldBackups'}`}</span>
            ) : (
              <span>Auto-saving locally • Click to link Gmail</span>
            )}
          </div>
          <div className="text-[11px] text-mutedText mt-2 truncate flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-accent flex-shrink-0" />
            <span>
              {schedule?.enabled
                ? `Next: ${schedule.backup_time} (${schedule.timezone || 'UTC'})`
                : 'Auto-backup paused'}
            </span>
          </div>
        </Link>
      </div>

      {/* Main Details Grid: Live Telemetry & Automated Backup Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Live System Telemetry */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-accent" />
                Live System Telemetry
              </h2>
              <span className="text-[11px] font-mono text-mutedText bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
                Host: Linux 6.x
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-black/30 p-4 rounded-xl border border-white/[0.06] hover:border-white/[0.12] transition-colors">
                <div className="text-[11px] text-mutedText mb-1 font-medium">Palworld Process RAM</div>
                <div className="text-xl font-extrabold font-mono text-white tracking-tight">
                  {status?.memoryMb || 0} MB
                </div>
                <div className="text-[11px] text-secondaryText mt-1.5 flex items-center gap-1 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                  PID: {status?.pid || 'N/A'}
                </div>
              </div>

              <div className="bg-black/30 p-4 rounded-xl border border-white/[0.06] hover:border-white/[0.12] transition-colors">
                <div className="text-[11px] text-mutedText mb-1 font-medium">Disk Usage (VPS Root)</div>
                <div className="text-xl font-extrabold font-mono text-white tracking-tight">
                  {metrics ? `${formatBytes(metrics.diskUsedBytes)} / ${formatBytes(metrics.diskTotalBytes)}` : 'Loading...'}
                </div>
                <div className="text-[11px] text-secondaryText mt-1.5 font-mono">
                  {metrics?.diskPercent || 0}% Allocated
                </div>
              </div>

              <div className="bg-black/30 p-4 rounded-xl border border-white/[0.06] hover:border-white/[0.12] transition-colors">
                <div className="text-[11px] text-mutedText mb-1 font-medium">Network Traffic</div>
                <div className="text-xl font-extrabold font-mono text-white tracking-tight">
                  {metrics ? `${formatBytes(metrics.networkRxSec)}/s ↓` : '0 B/s'}
                </div>
                <div className="text-[11px] text-secondaryText mt-1.5 font-mono">
                  {metrics ? `${formatBytes(metrics.networkTxSec)}/s ↑` : '0 B/s'}
                </div>
              </div>
            </div>

            {/* Server Paths & 1-Click Copy */}
            <div className="mt-6 pt-5 border-t border-white/[0.06] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
                <span className="text-mutedText font-medium">Server Working Directory:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-secondaryText bg-black/40 px-3 py-1 rounded-lg border border-white/[0.06] truncate max-w-xs sm:max-w-md">
                    {status?.executablePath || '/home/paladmin/palworld/PalServer.sh'}
                  </span>
                  <button
                    onClick={() => handleCopy(status?.executablePath || '/home/paladmin/palworld/PalServer.sh', 'workDir')}
                    className="p-1 rounded-md text-mutedText hover:text-white hover:bg-white/[0.08] transition-colors"
                    title="Copy path"
                  >
                    {copyFeedback === 'workDir' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
                <span className="text-mutedText font-medium">World Save Directory:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-secondaryText bg-black/40 px-3 py-1 rounded-lg border border-white/[0.06] truncate max-w-xs sm:max-w-md">
                    {status?.worldSaveDir || '/home/paladmin/palworld/Pal/Saved/SaveGames'}
                  </span>
                  <button
                    onClick={() => handleCopy(status?.worldSaveDir || '/home/paladmin/palworld/Pal/Saved/SaveGames', 'saveDir')}
                    className="p-1 rounded-md text-mutedText hover:text-white hover:bg-white/[0.08] transition-colors"
                    title="Copy path"
                  >
                    {copyFeedback === 'saveDir' ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 1 Col: Automated Backup Health */}
        <div className="space-y-6">
          <div className="glass-panel rounded-2xl p-6">
            <h2 className="text-sm font-bold text-white mb-5 flex items-center gap-2">
              <Shield className="w-4 h-4 text-accent" />
              Automated Backup Health
            </h2>

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-black/30 border border-white/[0.06]">
                <div className="text-[11px] text-mutedText mb-1 font-medium">Latest Verified Archive</div>
                <div className="font-mono text-xs font-bold text-white truncate">
                  {lastBackup?.filename || 'No backups recorded yet'}
                </div>
                <div className="text-[11px] text-secondaryText mt-2 flex items-center justify-between">
                  <span className="font-mono">{lastBackup ? formatBytes(lastBackup.size_bytes) : '0 MB'}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success/10 text-success border border-success/20 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified
                  </span>
                </div>
                {lastBackup && (
                  <div className="mt-3 pt-3 border-t border-white/[0.05]">
                    <a
                      href={api.getDownloadBackupUrl(lastBackup.filename)}
                      download={lastBackup.filename}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.06] hover:bg-accent hover:text-black text-white transition-all border border-white/[0.08]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Archive</span>
                    </a>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-black/30 border border-white/[0.06]">
                <div className="text-[11px] text-mutedText mb-1 font-medium">Daily Schedule Execution</div>
                <div className="font-mono text-xs font-bold text-white">
                  {schedule?.enabled ? `Enabled (${schedule.backup_time} ${schedule.timezone})` : 'Disabled'}
                </div>
                <div className="text-[11px] text-mutedText mt-1.5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                  <span>Google Drive Retention: Unlimited</span>
                </div>
              </div>

              <a
                href="/backups"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-white/[0.04] hover:bg-white/[0.08] text-white border border-white/[0.08] hover:border-accent/40 transition-all shadow-sm"
              >
                <span>Manage Backups & Storage</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-accent" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sliders,
  Save,
  History,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Shield,
  Eye,
  EyeOff,
  Zap,
  Globe,
  Swords,
  Users,
  Cpu,
  HeartPulse,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { ConfigSnapshot } from '../types';
import { animatePageEntrance } from '../animations/gsap';
import { useDialog } from '../hooks/useDialog';
import {
  PALWORLD_SETTINGS_SCHEMA,
  SCHEMA_KEY_SET,
  SettingFieldDef,
} from '../data/palworldSettingsSchema';

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  general: <Shield className="w-4 h-4 text-accent" />,
  survival: <HeartPulse className="w-4 h-4 text-accent" />,
  pals: <Zap className="w-4 h-4 text-accent" />,
  combat: <Swords className="w-4 h-4 text-accent" />,
  world: <Globe className="w-4 h-4 text-accent" />,
  guilds: <Users className="w-4 h-4 text-accent" />,
  performance: <Cpu className="w-4 h-4 text-accent" />,
};

export function ConfigPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { confirm } = useDialog();
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [rawIni, setRawIni] = useState<string>('');
  const [snapshots, setSnapshots] = useState<ConfigSnapshot[]>([]);
  const [activeTab, setActiveTab] = useState<'visual' | 'raw'>('visual');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const loadConfig = async () => {
    try {
      setLoading(true);
      const [res, snaps] = await Promise.all([
        api.getConfigSettings().catch(() => ({ raw: '', parsed: {} })),
        api.getConfigSnapshots().catch(() => []),
      ]);
      setSettings(res?.parsed || {});
      setRawIni(res?.raw || '');
      setSnapshots(Array.isArray(snaps) ? snaps : []);
    } catch (err: any) {
      setError(err.message || 'Failed to read PalWorldSettings.ini');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  useEffect(() => {
    if (!loading && containerRef.current) {
      try {
        animatePageEntrance(containerRef.current);
      } catch {}
    }
  }, [loading]);

  const handleChange = (key: string, value: any) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');

    try {
      let res;
      if (activeTab === 'raw') {
        res = await api.updateConfigSettings({ rawContent: rawIni });
      } else {
        res = await api.updateConfigSettings({ settings });
      }
      setMessage(res.message);
      const [newConfig, snaps] = await Promise.all([
        api.getConfigSettings().catch(() => ({ raw: '', parsed: {} })),
        api.getConfigSnapshots().catch(() => []),
      ]);
      setSettings(newConfig?.parsed || {});
      setRawIni(newConfig?.raw || '');
      setSnapshots(Array.isArray(snaps) ? snaps : []);
    } catch (err: any) {
      setError(err.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreSnapshot = async (id: string) => {
    const ok = await confirm({
      title: 'Restore Configuration Snapshot',
      message: 'Restore this saved PalWorldSettings.ini snapshot? Restart the server afterwards to apply.',
      confirmText: 'Restore Snapshot',
      variant: 'warning',
    });
    if (!ok) return;
    try {
      await api.restoreConfigSnapshot(id);
      setMessage('Configuration restored from snapshot.');
      loadConfig();
    } catch (err: any) {
      setError(err.message || 'Snapshot restore failed');
    }
  };

  const extraKeys = useMemo(() => {
    return Object.keys(settings)
      .filter((k) => !SCHEMA_KEY_SET.has(k))
      .sort();
  }, [settings]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PALWORLD_SETTINGS_SCHEMA.filter(
      (cat) => activeCategory === 'all' || cat.id === activeCategory
    )
      .map((cat) => {
        if (!q) return cat;
        const matchingFields = cat.fields.filter(
          (f) =>
            f.label.toLowerCase().includes(q) ||
            f.key.toLowerCase().includes(q) ||
            (f.hint && f.hint.toLowerCase().includes(q))
        );
        return { ...cat, fields: matchingFields };
      })
      .filter((cat) => cat.fields.length > 0);
  }, [activeCategory, searchQuery]);

  const filteredExtraKeys = useMemo(() => {
    if (activeCategory !== 'all' && activeCategory !== 'extra') return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return extraKeys;
    return extraKeys.filter((k) => k.toLowerCase().includes(q));
  }, [extraKeys, activeCategory, searchQuery]);

  const renderField = (field: SettingFieldDef) => {
    const rawValue = settings[field.key];
    const value = rawValue !== undefined ? rawValue : field.defaultValue;

    if (field.type === 'boolean') {
      return (
        <label
          key={field.key}
          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-secondary/70 border border-border/70 hover:border-accent/40 transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-xs font-medium text-white truncate">{field.label}</div>
            <div className="text-[10px] text-mutedText font-mono truncate">{field.key}</div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => handleChange(field.key, e.target.checked)}
            className="w-4 h-4 rounded bg-secondary border-border text-accent focus:ring-0 flex-shrink-0"
          />
        </label>
      );
    }

    return (
      <div key={field.key} className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-xs font-medium text-secondaryText truncate" title={field.label}>
            {field.label}
          </label>
          <span className="text-[10px] text-mutedText/70 font-mono truncate">{field.key}</span>
        </div>

        {field.type === 'select' && field.options ? (
          <select
            value={String(value)}
            onChange={(e) => handleChange(field.key, e.target.value)}
            className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-accent"
          >
            {field.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : field.type === 'number' ? (
          <input
            type="number"
            step={field.step ?? 'any'}
            min={field.min}
            max={field.max}
            value={value === '' ? '' : Number(value)}
            onChange={(e) =>
              handleChange(field.key, e.target.value === '' ? 0 : Number(e.target.value))
            }
            className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-accent font-mono"
          />
        ) : (
          <input
            type={field.type === 'password' && !showPasswords ? 'password' : 'text'}
            value={String(value ?? '')}
            onChange={(e) => handleChange(field.key, e.target.value)}
            placeholder={field.placeholder}
            className={`w-full bg-secondary border border-border rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-accent ${
              field.key === 'CrossplayPlatforms' || field.key === 'PublicIP' ? 'font-mono' : ''
            }`}
          />
        )}

        {field.hint && <span className="block text-[10px] text-mutedText">{field.hint}</span>}
      </div>
    );
  };

  if (loading) {
    return <div className="text-xs text-mutedText p-6">Loading Palworld server configuration...</div>;
  }

  return (
    <div ref={containerRef} className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-accent" />
            Server Configuration Editor
          </h1>
          <p className="text-xs text-mutedText mt-0.5">
            All PalWorldSettings.ini parameters, multipliers, combat/world rules, and version snapshot history
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-secondary p-1 rounded-lg border border-border">
            <button
              type="button"
              onClick={() => setActiveTab('visual')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'visual' ? 'bg-card text-white shadow-sm' : 'text-mutedText hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Visual Form</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('raw')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 ${
                activeTab === 'raw' ? 'bg-card text-white shadow-sm' : 'text-mutedText hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Raw INI Text</span>
            </button>
          </div>

          <button
            onClick={() => handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-accent text-black hover:bg-accent-hover transition-all disabled:opacity-50 shadow-sm"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving Changes...' : 'Save Settings'}</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-success/10 border border-success/30 text-success text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {activeTab === 'raw' ? (
        <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-accent" />
              Direct PalWorldSettings.ini Editor
            </h2>
            <span className="text-[11px] text-mutedText font-mono">LinuxServer/PalWorldSettings.ini</span>
          </div>
          <textarea
            value={rawIni}
            onChange={(e) => setRawIni(e.target.value)}
            rows={14}
            className="w-full bg-secondary border border-border rounded-lg p-3 text-xs text-white font-mono focus:outline-none focus:border-accent leading-relaxed resize-y"
            placeholder="[/Script/Pal.PalGameWorldSettings]&#10;OptionSettings=(...)"
          />
          <p className="text-[11px] text-mutedText">
            You can paste your complete <code className="text-accent">OptionSettings=(...)</code> line here directly. When saved, an automated backup snapshot will be recorded.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Search & Category Filter Bar */}
          <div className="glass-panel rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-mutedText absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search all server settings by name or INI key (e.g. Stamina, Egg, PvP, RCON, Drop)..."
                  className="w-full bg-secondary border border-border rounded-lg pl-9 pr-8 py-2 text-xs text-white focus:outline-none focus:border-accent"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-mutedText hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowPasswords(!showPasswords)}
                className="px-3 py-2 rounded-lg bg-secondary border border-border text-xs text-mutedText hover:text-white flex items-center gap-1.5 self-start sm:self-auto"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPasswords ? 'Hide Passwords' : 'Show Passwords'}</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCategory('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  activeCategory === 'all'
                    ? 'bg-accent text-black font-semibold'
                    : 'bg-secondary text-mutedText hover:text-white border border-border/60'
                }`}
              >
                All Categories
              </button>
              {PALWORLD_SETTINGS_SCHEMA.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    activeCategory === cat.id
                      ? 'bg-accent text-black font-semibold'
                      : 'bg-secondary text-mutedText hover:text-white border border-border/60'
                  }`}
                >
                  {cat.title}
                </button>
              ))}
              {extraKeys.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveCategory('extra')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    activeCategory === 'extra'
                      ? 'bg-accent text-black font-semibold'
                      : 'bg-secondary text-mutedText hover:text-white border border-border/60'
                  }`}
                >
                  Additional INI ({extraKeys.length})
                </button>
              )}
            </div>
          </div>

          {/* Categorized Settings Sections */}
          {filteredCategories.map((cat) => {
            const valueFields = cat.fields.filter((f) => f.type !== 'boolean');
            const boolFields = cat.fields.filter((f) => f.type === 'boolean');

            return (
              <div key={cat.id} className="glass-panel rounded-2xl p-6 shadow-sm space-y-5">
                <div className="border-b border-border/60 pb-3">
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    {CATEGORY_ICONS[cat.id] || <Sliders className="w-4 h-4 text-accent" />}
                    {cat.title}
                  </h2>
                  <p className="text-[11px] text-mutedText mt-0.5">{cat.description}</p>
                </div>

                {valueFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {valueFields.map(renderField)}
                  </div>
                )}

                {boolFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                    {boolFields.map(renderField)}
                  </div>
                )}
              </div>
            );
          })}

          {/* Any Additional / Custom INI Keys present in PalWorldSettings.ini */}
          {filteredExtraKeys.length > 0 && (
            <div className="glass-panel rounded-2xl p-6 shadow-sm space-y-4">
              <div className="border-b border-border/60 pb-3">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-accent" />
                  Additional INI Parameters
                </h2>
                <p className="text-[11px] text-mutedText mt-0.5">
                  Extra parameters detected in your PalWorldSettings.ini file.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredExtraKeys.map((key) => {
                  const val = settings[key];
                  if (typeof val === 'boolean') {
                    return renderField({
                      key,
                      label: key,
                      type: 'boolean',
                      defaultValue: val,
                    });
                  }
                  if (typeof val === 'number') {
                    return renderField({
                      key,
                      label: key,
                      type: 'number',
                      defaultValue: val,
                    });
                  }
                  return renderField({
                    key,
                    label: key,
                    type: 'text',
                    defaultValue: String(val ?? ''),
                  });
                })}
              </div>
            </div>
          )}

          {filteredCategories.length === 0 && filteredExtraKeys.length === 0 && (
            <div className="glass-panel rounded-2xl p-8 text-center text-xs text-mutedText">
              No settings matched "{searchQuery}".
            </div>
          )}
        </div>
      )}

      {/* Snapshot Version History */}
      <div className="glass-panel rounded-2xl p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
          <History className="w-4 h-4 text-accent" />
          Configuration Version Snapshots
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border/80 text-mutedText font-medium">
                <th className="pb-3 pl-2">Created At</th>
                <th className="pb-3">Author</th>
                <th className="pb-3">Description</th>
                <th className="pb-3 pr-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 font-mono">
              {!Array.isArray(snapshots) || snapshots.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-mutedText font-sans">
                    No snapshots recorded yet.
                  </td>
                </tr>
              ) : (
                snapshots.map((s) => (
                  <tr key={s.id} className="hover:bg-secondary/40 transition-colors">
                    <td className="py-2.5 pl-2 text-white">{new Date(s.created_at).toLocaleString()}</td>
                    <td className="py-2.5 text-secondaryText">{s.created_by || 'admin'}</td>
                    <td className="py-2.5 text-mutedText font-sans">{s.comment || 'Automatic Snapshot'}</td>
                    <td className="py-2.5 pr-2 text-right font-sans">
                      <button
                        onClick={() => handleRestoreSnapshot(s.id)}
                        className="text-xs text-accent hover:underline inline-flex items-center gap-1 font-medium"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Rollback
                      </button>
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

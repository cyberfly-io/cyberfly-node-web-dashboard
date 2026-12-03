import { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Save, RotateCcw, Wifi, CheckCircle2, AlertCircle, Loader2, X } from 'lucide-react';
import { getApiBaseUrl, getDefaultApiBaseUrl, testNodeConnection, type NodeInfo } from '../api/client';

const API_URL_STORAGE_KEY = 'cyberfly_api_url';

export function getApiUrl(): string {
  return getApiBaseUrl();
}

export function setApiUrl(url: string): void {
  localStorage.setItem(API_URL_STORAGE_KEY, url.trim().replace(/\/+$/, ''));
}

export function resetApiUrl(): void {
  localStorage.removeItem(API_URL_STORAGE_KEY);
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const defaultUrl = getDefaultApiBaseUrl();
  const [apiUrl, setApiUrlState] = useState(getApiUrl());
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [probeResult, setProbeResult] = useState<{ ok: boolean; node?: NodeInfo; error?: string } | null>(null);

  useEffect(() => {
    setApiUrlState(getApiUrl());
    setProbeResult(null);
  }, [isOpen]);

  const handleSave = () => {
    setApiUrl(apiUrl);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      window.location.reload();
    }, 800);
  };

  const handleReset = () => {
    resetApiUrl();
    setApiUrlState(defaultUrl);
    setProbeResult(null);
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      window.location.reload();
    }, 800);
  };

  const handleTest = async () => {
    setTesting(true);
    setProbeResult(null);
    try {
      const node = await testNodeConnection(apiUrl);
      setProbeResult({ ok: true, node });
    } catch (err) {
      setProbeResult({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach GraphQL endpoint',
      });
    } finally {
      setTesting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="glass dark:glass-dark border border-white/30 dark:border-white/10 rounded-2xl shadow-2xl p-6 w-full max-w-lg">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-400/30">
              <SettingsIcon className="text-cyan-500 dark:text-cyan-400" size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Node Connection Settings
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Point this dashboard to any CyberFly Rust node
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-white/40 dark:hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
              Node API Base URL
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={apiUrl}
                onChange={(e) => {
                  setApiUrlState(e.target.value);
                  setProbeResult(null);
                }}
                placeholder="http://localhost:31003"
                className="flex-1 px-3.5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white/80 dark:bg-gray-800/80 text-gray-900 dark:text-white font-mono text-sm focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
              />
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || !apiUrl.trim()}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50 text-sm font-medium transition"
              >
                {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wifi className="w-4 h-4" />}
                Test
              </button>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5 font-mono">
              Auto-detected default: {defaultUrl}
            </p>
          </div>

          {probeResult && (
            <div
              className={`p-3 rounded-xl border text-sm flex items-start gap-2.5 ${
                probeResult.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
              }`}
            >
              {probeResult.ok ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              )}
              <div className="min-w-0">
                {probeResult.ok && probeResult.node ? (
                  <>
                    <div className="font-semibold">
                      Connected ({probeResult.node.health.toUpperCase()} · {probeResult.node.connectedPeers} peers)
                    </div>
                    <div className="font-mono text-xs truncate opacity-85">
                      Node ID: {probeResult.node.nodeId}
                    </div>
                  </>
                ) : (
                  <div>{probeResult.error}</div>
                )}
              </div>
            </div>
          )}

          <div className="bg-blue-500/10 border border-blue-400/30 p-3 rounded-xl">
            <p className="text-xs text-blue-700 dark:text-blue-300">
              GraphQL requests target <code className="font-mono">{apiUrl.replace(/\/+$/, '')}/graphql</code>. Saving reloads to reset cached queries.
            </p>
          </div>

          {saved && (
            <div className="bg-emerald-500/10 border border-emerald-400/30 p-3 rounded-xl">
              <p className="text-sm text-emerald-700 dark:text-emerald-300 font-medium">
                Settings saved! Reloading...
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              onClick={handleSave}
              disabled={saved}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold rounded-xl hover:opacity-90 disabled:opacity-50 transition"
            >
              <Save size={16} />
              Save & Reload
            </button>
            <button
              onClick={handleReset}
              disabled={saved}
              className="flex items-center justify-center gap-2 px-4 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700/60 disabled:opacity-50 transition"
            >
              <RotateCcw size={16} />
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import { 
  Activity, 
  Database, 
  Zap, 
  Clock, 
  Server,
  HardDrive,
  Cpu,
  BarChart3,
  Network
} from 'lucide-react';
import { getNetworkResilienceSummary, graphqlQuery } from '../api/client';

interface MetricData {
  storageReads: number;
  storageWrites: number;
  storageDeletes: number;
  cacheHits: number;
  cacheMisses: number;
  cacheHotHits: number;
  cacheWarmHits: number;
  cacheSizeHot: number;
  cacheSizeWarm: number;
  avgReadLatency: number;
  avgWriteLatency: number;
  avgDeleteLatency: number;
  graphqlRequests: number;
  graphqlErrors: number;
}

interface HistoricalData {
  timestamp: number;
  reads: number;
  writes: number;
  latency: number;
  cacheHitRate: number;
}

export default function Metrics() {
  const [history, setHistory] = useState<HistoricalData[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Fetch real metrics from GraphQL endpoint
  const { data: metrics } = useQuery<MetricData>({
    queryKey: ['metrics'],
    queryFn: async () => {
      const result = await graphqlQuery<{ getMetrics: {
        storageReads: number;
        storageWrites: number;
        storageDeletes: number;
        cacheHits: number;
        cacheMisses: number;
        cacheHotHits: number;
        cacheWarmHits: number;
        cacheSizeHot: number;
        cacheSizeWarm: number;
        readLatencyAvg: number;
        writeLatencyAvg: number;
        deleteLatencyAvg: number;
        graphqlRequests: number;
        graphqlErrors: number;
      } }>(`
        query {
          getMetrics {
            storageReads
            storageWrites
            storageDeletes
            cacheHits
            cacheMisses
            cacheHotHits
            cacheWarmHits
            cacheSizeHot
            cacheSizeWarm
            readLatencyAvg
            writeLatencyAvg
            deleteLatencyAvg
            graphqlRequests
            graphqlErrors
          }
        }
      `);

      const data = result.getMetrics;

      return {
        storageReads: data.storageReads,
        storageWrites: data.storageWrites,
        storageDeletes: data.storageDeletes,
        cacheHits: data.cacheHits,
        cacheMisses: data.cacheMisses,
        cacheHotHits: data.cacheHotHits,
        cacheWarmHits: data.cacheWarmHits,
        cacheSizeHot: data.cacheSizeHot,
        cacheSizeWarm: data.cacheSizeWarm,
        avgReadLatency: data.readLatencyAvg,
        avgWriteLatency: data.writeLatencyAvg,
        avgDeleteLatency: data.deleteLatencyAvg,
        graphqlRequests: data.graphqlRequests,
        graphqlErrors: data.graphqlErrors,
      };
    },
    refetchInterval: autoRefresh ? 2000 : false,
  });

  const { data: resilience } = useQuery({
    queryKey: ['networkResilienceSummary'],
    queryFn: getNetworkResilienceSummary,
    refetchInterval: autoRefresh ? 4000 : false,
    retry: 0,
  });

  // Update history for charts
  useEffect(() => {
    if (metrics) {
      const totalCache = metrics.cacheHits + metrics.cacheMisses;
      const cacheHitRate = totalCache > 0 ? (metrics.cacheHits / totalCache) * 100 : 0;
      
      setHistory(prev => {
        const newPoint: HistoricalData = {
          timestamp: Date.now(),
          reads: metrics.storageReads,
          writes: metrics.storageWrites,
          latency: metrics.avgReadLatency,
          cacheHitRate: cacheHitRate,
        };
        
        // Keep last 50 points
        const updated = [...prev, newPoint].slice(-50);
        return updated;
      });
    }
  }, [metrics]);

  const cacheHitRate = metrics 
    ? (() => {
        const total = metrics.cacheHits + metrics.cacheMisses;
        return total > 0 ? ((metrics.cacheHits / total) * 100).toFixed(2) : '0';
      })()
    : '0';

  const errorRate = metrics
    ? (() => {
        return metrics.graphqlRequests > 0 
          ? ((metrics.graphqlErrors / metrics.graphqlRequests) * 100).toFixed(2) 
          : '0';
      })()
    : '0';

  // Show loading or error states
  if (!metrics) {
    return (
      <div className="p-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-8 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading metrics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pr-48">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Performance Metrics</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Real-time system performance monitoring</p>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-gray-300 dark:border-gray-600"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Auto-refresh</span>
          </label>
          <div className="flex items-center gap-2 px-3 py-1 bg-green-100 dark:bg-green-900/20 rounded-full">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm font-medium text-green-700 dark:text-green-400">Live</span>
          </div>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon={<Database className="w-6 h-6 text-blue-600" />}
          title="Total Operations"
          value={metrics ? (metrics.storageReads + metrics.storageWrites + metrics.storageDeletes).toLocaleString() : '0'}
          subtitle="Reads + Writes + Deletes"
          color="blue"
        />
        
        <MetricCard
          icon={<Zap className="w-6 h-6 text-green-600" />}
          title="Cache Hit Rate"
          value={`${cacheHitRate}%`}
          subtitle={`${metrics?.cacheHits.toLocaleString() || 0} hits`}
          color="green"
        />
        
        <MetricCard
          icon={<Clock className="w-6 h-6 text-purple-600" />}
          title="Avg Read Latency"
          value={`${metrics?.avgReadLatency.toFixed(2) || 0}ms`}
          subtitle="Average response time"
          color="purple"
        />
        
        <MetricCard
          icon={<Activity className="w-6 h-6 text-orange-600" />}
          title="Error Rate"
          value={`${errorRate}%`}
          subtitle={`${metrics?.graphqlErrors || 0} errors`}
          color="orange"
        />
      </div>

      {/* Detailed Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Storage Operations */}
        <MetricPanel title="Storage Operations" icon={<HardDrive className="w-5 h-5" />}>
          <div className="space-y-3">
            <MetricRow
              label="Reads"
              value={metrics?.storageReads.toLocaleString() || '0'}
              color="blue"
              percentage={metrics && (metrics.storageReads + metrics.storageWrites + metrics.storageDeletes) > 0 
                ? (metrics.storageReads / (metrics.storageReads + metrics.storageWrites + metrics.storageDeletes) * 100).toFixed(0)
                : '0'}
            />
            <MetricRow
              label="Writes"
              value={metrics?.storageWrites.toLocaleString() || '0'}
              color="green"
              percentage={metrics && (metrics.storageReads + metrics.storageWrites + metrics.storageDeletes) > 0
                ? (metrics.storageWrites / (metrics.storageReads + metrics.storageWrites + metrics.storageDeletes) * 100).toFixed(0)
                : '0'}
            />
            <MetricRow
              label="Deletes"
              value={metrics?.storageDeletes.toLocaleString() || '0'}
              color="red"
              percentage={metrics && (metrics.storageReads + metrics.storageWrites + metrics.storageDeletes) > 0
                ? (metrics.storageDeletes / (metrics.storageReads + metrics.storageWrites + metrics.storageDeletes) * 100).toFixed(0)
                : '0'}
            />
          </div>
        </MetricPanel>

        {/* Cache Performance */}
        <MetricPanel title="Cache Performance" icon={<Cpu className="w-5 h-5" />}>
          <div className="space-y-3">
            <MetricRow
              label="Hot Tier Hits"
              value={metrics?.cacheHotHits.toLocaleString() || '0'}
              color="orange"
              badge={`${metrics?.cacheSizeHot.toLocaleString() || 0} entries`}
            />
            <MetricRow
              label="Warm Tier Hits"
              value={metrics?.cacheWarmHits.toLocaleString() || '0'}
              color="yellow"
              badge={`${metrics?.cacheSizeWarm.toLocaleString() || 0} entries`}
            />
            <MetricRow
              label="Cache Misses"
              value={metrics?.cacheMisses.toLocaleString() || '0'}
              color="gray"
              percentage={metrics && (metrics.cacheHits + metrics.cacheMisses) > 0
                ? ((metrics.cacheMisses / (metrics.cacheHits + metrics.cacheMisses)) * 100).toFixed(1)
                : '0'}
            />
          </div>
        </MetricPanel>

        {/* Latency Stats */}
        <MetricPanel title="Operation Latency" icon={<Clock className="w-5 h-5" />}>
          <div className="space-y-3">
            <LatencyBar
              label="Read"
              value={metrics?.avgReadLatency || 0}
              color="blue"
            />
            <LatencyBar
              label="Write"
              value={metrics?.avgWriteLatency || 0}
              color="green"
            />
            <LatencyBar
              label="Delete"
              value={metrics?.avgDeleteLatency || 0}
              color="red"
            />
          </div>
        </MetricPanel>

        {/* GraphQL Stats */}
        <MetricPanel title="GraphQL Operations" icon={<Server className="w-5 h-5" />}>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Total Requests</span>
              <span className="text-2xl font-bold text-gray-900 dark:text-white">
                {metrics?.graphqlRequests.toLocaleString() || '0'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">Errors</span>
              <span className="text-2xl font-bold text-red-600 dark:text-red-400">
                {metrics?.graphqlErrors.toLocaleString() || '0'}
              </span>
            </div>
            <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Success Rate</span>
                <span className="text-lg font-bold text-green-600 dark:text-green-400">
                  {metrics && metrics.graphqlRequests > 0
                    ? ((1 - (metrics.graphqlErrors / metrics.graphqlRequests)) * 100).toFixed(2)
                    : '100'}%
                </span>
              </div>
            </div>
          </div>
        </MetricPanel>
      </div>

      {/* Iroh P2P Bandwidth & Resilience Summary */}
      {resilience && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <MetricPanel title="P2P Bandwidth" icon={<Network className="w-5 h-5 text-cyan-500" />}>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Uploaded</span>
                <span className="font-mono font-semibold text-gray-900 dark:text-white">
                  {formatBytes(resilience.bandwidth.totalUploaded)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Downloaded</span>
                <span className="font-mono font-semibold text-gray-900 dark:text-white">
                  {formatBytes(resilience.bandwidth.totalDownloaded)}
                </span>
              </div>
            </div>
          </MetricPanel>
          <MetricPanel title="Circuit Breakers" icon={<Zap className="w-5 h-5 text-emerald-500" />}>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Closed (Healthy)</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                  {resilience.circuitBreaker.closed}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Open / Half-Open</span>
                <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                  {resilience.circuitBreaker.open} / {resilience.circuitBreaker.halfOpen}
                </span>
              </div>
            </div>
          </MetricPanel>
          <MetricPanel title="Peer Reputation" icon={<Activity className="w-5 h-5 text-violet-500" />}>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Avg Reliability</span>
                <span className="font-mono font-semibold text-gray-900 dark:text-white">
                  {(resilience.reputation.avgReliability * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600 dark:text-gray-400">Avg Score / Banned</span>
                <span className="font-mono font-semibold text-gray-900 dark:text-white">
                  {resilience.reputation.avgScore.toFixed(1)} · {resilience.reputation.bannedPeers} banned
                </span>
              </div>
            </div>
          </MetricPanel>
        </div>
      )}

      {/* Charts Visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Storage Activity Chart */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center gap-2 mb-6">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Storage Activity</h2>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <defs>
                  <linearGradient id="colorReads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorWrites" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.1} />
                <XAxis 
                  dataKey="timestamp" 
                  tickFormatter={(ts) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  stroke="#6b7280"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="#6b7280"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'rgba(17, 24, 39, 0.8)', 
                    border: 'none', 
                    borderRadius: '8px',
                    color: '#fff'
                  }}
                  labelFormatter={(ts) => new Date(ts).toLocaleTimeString()}
                />
                <Legend />
                <Area 
                  type="monotone" 
                  dataKey="reads" 
                  name="Reads"
                  stroke="#3b82f6" 
                  fillOpacity={1} 
                  fill="url(#colorReads)" 
                  strokeWidth={2}
                />
                <Area 
                  type="monotone" 
                  dataKey="writes" 
                  name="Writes"
                  stroke="#10b981" 
                  fillOpacity={1} 
                  fill="url(#colorWrites)" 
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cache Performance Chart */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center gap-2 mb-6">
            <Activity className="w-5 h-5 text-purple-600" />
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Cache Performance</h2>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" opacity={0.1} />
                <XAxis 
                  dataKey="timestamp" 
                  tickFormatter={(ts) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  stroke="#6b7280"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  domain={[0, 100]}
                  stroke="#6b7280"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  unit="%"
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'rgba(17, 24, 39, 0.8)', 
                    border: 'none', 
                    borderRadius: '8px',
                    color: '#fff'
                  }}
                  labelFormatter={(ts) => new Date(ts).toLocaleTimeString()}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="cacheHitRate" 
                  name="Hit Rate"
                  stroke="#8b5cf6" 
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper Components
interface MetricCardProps {
  icon: React.ReactNode;
  title: string;
  value: string;
  subtitle: string;
  color: 'blue' | 'green' | 'purple' | 'orange';
}

function MetricCard({ icon, title, value, subtitle, color }: MetricCardProps) {
  const colors = {
    blue: 'bg-blue-50 dark:bg-blue-900/20',
    green: 'bg-green-50 dark:bg-green-900/20',
    purple: 'bg-purple-50 dark:bg-purple-900/20',
    orange: 'bg-orange-50 dark:bg-orange-900/20',
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
      <div className={`inline-flex p-3 rounded-lg ${colors[color]} mb-4`}>
        {icon}
      </div>
      <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">{title}</h3>
      <p className="text-3xl font-bold text-gray-900 dark:text-white mb-1">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-500">{subtitle}</p>
    </div>
  );
}

interface MetricPanelProps {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}

function MetricPanel({ title, icon, children }: MetricPanelProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
      <div className="flex items-center gap-2 mb-4">
        {icon}
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h2>
      </div>
      {children}
    </div>
  );
}

interface MetricRowProps {
  label: string;
  value: string;
  color: string;
  percentage?: string;
  badge?: string;
}

const COLOR_CLASSES: Record<string, string> = {
  blue: 'bg-blue-500',
  green: 'bg-green-500',
  red: 'bg-red-500',
  orange: 'bg-orange-500',
  yellow: 'bg-yellow-500',
  gray: 'bg-gray-500',
};

function MetricRow({ label, value, color, percentage, badge }: MetricRowProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <div className={`w-3 h-3 rounded-full ${COLOR_CLASSES[color] ?? 'bg-blue-500'}`}></div>
        <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
      </div>
      <div className="flex items-center gap-3">
        {badge && (
          <span className="text-xs px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-gray-600 dark:text-gray-400">
            {badge}
          </span>
        )}
        <span className="text-sm font-semibold text-gray-900 dark:text-white">{value}</span>
        {percentage && (
          <span className="text-xs text-gray-500 dark:text-gray-500">({percentage}%)</span>
        )}
      </div>
    </div>
  );
}

interface LatencyBarProps {
  label: string;
  value: number;
  color: string;
}

function LatencyBar({ label, value, color }: LatencyBarProps) {
  const percentage = Math.min((value / 50) * 100, 100); // Max 50ms for scale

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
        <span className="text-sm font-semibold text-gray-900 dark:text-white">{value.toFixed(2)}ms</span>
      </div>
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
        <div
          className={`${COLOR_CLASSES[color] ?? 'bg-blue-500'} h-2 rounded-full transition-all duration-300`}
          style={{ width: `${percentage}%` }}
        ></div>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}



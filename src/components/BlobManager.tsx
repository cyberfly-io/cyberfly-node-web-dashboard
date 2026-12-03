import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Upload, Download, File, Loader2, Copy, Check, Database, RefreshCw } from 'lucide-react';
import { uploadBlob, downloadBlob, getAllBlobOperations } from '../api/client';

export default function BlobManager() {
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [uploadResult, setUploadResult] = useState<{ hash?: string; error?: string }>({});
  const [downloadHash, setDownloadHash] = useState('');

  const { data: recentOps = [], isFetching: opsFetching, refetch: refetchOps } = useQuery({
    queryKey: ['blobOperations'],
    queryFn: () => getAllBlobOperations(20),
    refetchInterval: 10000,
    retry: 0,
  });

  const uploadMutation = useMutation({
    mutationFn: uploadBlob,
    onSuccess: (hash) => {
      setUploadResult({ hash });
      setDownloadHash(hash);
      setFile(null);
    },
    onError: (error: unknown) => {
      const msg = error instanceof Error ? error.message : 'Upload failed';
      setUploadResult({ error: msg });
    },
  });

  const downloadMutation = useMutation({
    mutationFn: downloadBlob,
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `blob-${downloadHash}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setUploadResult({});
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
      setUploadResult({});
    }
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  const handleUpload = () => {
    if (file) {
      uploadMutation.mutate(file);
    }
  };

  const handleDownload = () => {
    if (downloadHash.trim()) {
      downloadMutation.mutate(downloadHash.trim());
    }
  };

  return (
    <div className="p-4 sm:p-6 pt-16 lg:pt-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold gradient-text-blue">Iroh Blob Storage</h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
          Content-addressed BLAKE3 storage & live CRDT operation feed (iroh-blobs v0.105)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Section */}
        <div className="glass dark:glass-dark rounded-2xl border border-white/30 dark:border-white/10 shadow-xl p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-gray-900 dark:text-white">
            <Upload className="w-5 h-5 text-cyan-500" />
            Upload Blob
          </h2>

          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-8 text-center transition ${
                dragActive
                  ? 'border-cyan-500 bg-cyan-500/10'
                  : 'border-gray-300 dark:border-gray-600'
              }`}
            >
              {file ? (
                <div className="flex items-center justify-center gap-3">
                  <File className="w-8 h-8 text-cyan-500" />
                  <div className="text-left">
                    <p className="font-medium text-gray-900 dark:text-white">{file.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {(file.size / 1024).toFixed(2)} KB
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <Upload className="w-12 h-12 text-gray-500 dark:text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600 dark:text-gray-300">
                    Drag & drop a file here, or click to select
                  </p>
                </div>
              )}
              <input
                type="file"
                onChange={handleFileChange}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="mt-4 inline-block px-4 py-2 bg-gray-100 dark:bg-gray-700/80 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-100 rounded-lg cursor-pointer transition text-sm font-medium"
              >
                Choose File
              </label>
            </div>

            <button
              onClick={handleUpload}
              disabled={!file || uploadMutation.isPending}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold rounded-xl hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {uploadMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Upload to Iroh
                </>
              )}
            </button>

            {uploadResult.hash && (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                    Upload successful!
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyHash(uploadResult.hash!)}
                    className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-500/30"
                  >
                    {copiedHash ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedHash ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <code className="block text-xs text-emerald-800 dark:text-emerald-200 font-mono break-all">
                  Hash: {uploadResult.hash}
                </code>
              </div>
            )}

            {uploadResult.error && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
                <p className="text-sm text-red-700 dark:text-red-300">{uploadResult.error}</p>
              </div>
            )}
          </div>
        </div>

        {/* Download Section */}
        <div className="glass dark:glass-dark rounded-2xl border border-white/30 dark:border-white/10 shadow-xl p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2 text-gray-900 dark:text-white">
            <Download className="w-5 h-5 text-emerald-500" />
            Download Blob
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                BLAKE3 Blob Hash
              </label>
              <input
                type="text"
                value={downloadHash}
                onChange={(e) => setDownloadHash(e.target.value)}
                placeholder="Enter Iroh BLAKE3 blob hash"
                className="w-full px-3.5 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl bg-white/80 dark:bg-gray-800/80 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 font-mono text-sm"
              />
            </div>

            <button
              onClick={handleDownload}
              disabled={!downloadHash.trim() || downloadMutation.isPending}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold rounded-xl hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {downloadMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Download from Iroh
                </>
              )}
            </button>

            {downloadMutation.isError && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl">
                <p className="text-sm text-red-700 dark:text-red-300">
                  {downloadMutation.error instanceof Error
                    ? downloadMutation.error.message
                    : 'Download failed'}
                </p>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="mt-6 p-4 bg-blue-500/10 border border-blue-400/30 rounded-xl">
            <h3 className="font-medium text-blue-800 dark:text-blue-200 mb-2">About Iroh Blobs</h3>
            <ul className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
              <li>• Content-addressed storage (verified BLAKE3 hash)</li>
              <li>• Automatic chunk deduplication via bao-tree</li>
              <li>• P2P verified streaming across Iroh 1.6 nodes</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Recent Synced Operations */}
      <div className="glass dark:glass-dark rounded-2xl border border-white/30 dark:border-white/10 shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
            <Database className="w-5 h-5 text-violet-500" />
            Recent Synced Operations ({recentOps.length})
          </h2>
          <button
            type="button"
            onClick={() => refetchOps()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-white/50 dark:hover:bg-gray-700/60 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${opsFetching ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {recentOps.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            No synced operations recorded yet.
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
            {recentOps.map((op) => (
              <div
                key={op.opId}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-white/50 dark:bg-gray-800/50 border border-gray-200/60 dark:border-gray-700/60 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-semibold">
                      {op.storeType}
                    </span>
                    <span className="font-mono font-semibold text-gray-900 dark:text-white truncate">
                      {op.dbName}:{op.key}
                    </span>
                  </div>
                  <p className="font-mono text-gray-600 dark:text-gray-400 truncate mt-1">
                    {op.value}
                  </p>
                </div>
                <span className="font-mono text-gray-400 dark:text-gray-500 whitespace-nowrap">
                  {op.opId.slice(0, 8)}…
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Cloud, Search, Upload, X } from 'lucide-react';

const QUICK_CHIPS = ['Christmas', 'Thanksgiving', 'Birthday', 'Fireworks', 'Winter', 'Game Show'];

interface MediaResult {
  title: string;
  url: string;
  kind: 'photo' | 'gif';
}

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  onApply: (url: string) => void;
}

export const MediaPickerModal: React.FC<Props> = ({ open, title, onClose, onApply }) => {
  const [pickerTab, setPickerTab] = useState<'search' | 'upload'>('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaResults, setMediaResults] = useState<MediaResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState('');
  const [pasteUrl, setPasteUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState('');

  const runMediaSearch = async (q: string) => {
    setSearching(true);
    try {
      const resp = await fetch(`/api/media/search?q=${encodeURIComponent(q)}`);
      if (resp.ok) {
        const data = (await resp.json()) as { results: MediaResult[] };
        setMediaResults(data.results ?? []);
      }
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (open) {
      setPickerTab('search');
      setSelectedUrl('');
      setPasteUrl('');
      setUploadNote('');
      runMediaSearch(searchQuery);
    }
  }, [open]);

  if (!open) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadNote('');
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result ?? '');
      if (!dataUrl) {
        setUploading(false);
        return;
      }
      try {
        const resp = await fetch('/api/media/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, filename: file.name }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          url?: string;
          hosted?: 'drive' | 'local';
          error?: string;
        };
        if (resp.ok && data.ok && data.url) {
          setSelectedUrl(data.url);
          setUploadNote(
            data.hosted === 'drive'
              ? 'Uploaded to Google Drive — ready to sync to your Sheet!'
              : 'Loaded locally (configure Sheet webhook to auto-host in Google Drive).'
          );
        } else {
          setSelectedUrl(dataUrl);
          setUploadNote('Loaded locally.');
        }
      } catch {
        setSelectedUrl(dataUrl);
        setUploadNote('Loaded locally.');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const resolvedUrl = selectedUrl || pasteUrl.trim();

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.72)',
        zIndex: 95,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 760,
          maxHeight: '88vh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <h3 style={{ margin: 0 }}>{title}</h3>
          <button type="button" className="btn btn-light btn-sm" onClick={onClose}>
            <X size={15} /> Cancel
          </button>
        </div>

        {/* Picker Tabs */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`btn btn-sm ${pickerTab === 'search' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setPickerTab('search')}
          >
            <Search size={14} /> Search Photos &amp; GIFs
          </button>
          <button
            type="button"
            className={`btn btn-sm ${pickerTab === 'upload' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setPickerTab('upload')}
          >
            <Upload size={14} /> Upload from Computer / URL
          </button>
        </div>

        {pickerTab === 'search' ? (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runMediaSearch(searchQuery);
              }}
              style={{ display: 'flex', gap: 8 }}
            >
              <input
                className="input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search photos & GIFs (e.g. snowy cabin, fireworks, puppies)..."
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={searching}>
                {searching ? 'Searching...' : 'Search'}
              </button>
            </form>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="btn btn-light btn-sm"
                  onClick={() => {
                    setSearchQuery(chip);
                    runMediaSearch(chip);
                  }}
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Proper 16:9 Unsquished Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                gap: 12,
              }}
            >
              {mediaResults.map((m) => {
                const isSel = selectedUrl === m.url;
                return (
                  <button
                    key={m.url}
                    type="button"
                    onClick={() => setSelectedUrl(m.url)}
                    style={{
                      padding: 0,
                      border: isSel ? '3px solid var(--accent)' : '2px solid #e2d9cb',
                      borderRadius: 12,
                      overflow: 'hidden',
                      background: '#fff',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ width: '100%', aspectRatio: '16 / 9', overflow: 'hidden', background: '#111' }}>
                      <img
                        src={m.url}
                        alt={m.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </div>
                    <div
                      style={{
                        padding: '6px 8px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {m.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                background: '#f7f1e7',
                padding: 16,
                borderRadius: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <label style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                Upload Image or GIF from Computer
              </label>
              <input type="file" accept="image/*" onChange={handleFileUpload} disabled={uploading} />
              {uploading && (
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Cloud size={14} /> Uploading image to Google Drive...
                </div>
              )}
              {uploadNote && (
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#15803d' }}>
                  {uploadNote}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontWeight: 700, fontSize: '0.88rem' }}>Or Paste Image / GIF URL</label>
              <input
                className="input"
                value={pasteUrl}
                onChange={(e) => {
                  setPasteUrl(e.target.value);
                  setSelectedUrl('');
                }}
                placeholder="https://example.com/photo.jpg or .gif"
              />
            </div>

            {resolvedUrl && (
              <div
                style={{
                  width: '100%',
                  maxWidth: 360,
                  aspectRatio: '16 / 9',
                  borderRadius: 12,
                  overflow: 'hidden',
                  border: '2px solid #e2d9cb',
                }}
              >
                <img
                  src={resolvedUrl}
                  alt="Preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            )}
          </div>
        )}

        {/* Footer Apply Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 8,
            borderTop: '1px solid #ece3d5',
            paddingTop: 12,
          }}
        >
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!resolvedUrl || uploading}
            onClick={() => {
              if (!resolvedUrl) return;
              onApply(resolvedUrl);
              onClose();
            }}
          >
            Apply Image
          </button>
        </div>
      </div>
    </div>
  );
};

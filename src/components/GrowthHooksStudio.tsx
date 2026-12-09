import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, Check, Copy, RotateCcw, Trash2 } from 'lucide-react';
import {
  buildGrowthHooks,
  DEFAULT_UPLOAD_CHECKLIST,
  NICHE_OPTIONS,
} from '../data/presets';
import {
  ChannelProfile,
  HookScriptItem,
  UploadChecklistItem,
} from '../types/studio';

interface GrowthHooksStudioProps {
  profile: ChannelProfile;
  onUpdateProfile: (patch: Partial<ChannelProfile>) => void;
  onRegisterPrimaryAction: (fn: (() => void) | null) => void;
}

const SAVED_HOOKS_KEY = 'subcraft_saved_hooks_v1';
const CHECKLIST_KEY = 'subcraft_upload_checklist_v1';

const CATEGORY_LABELS: Record<HookScriptItem['category'], string> = {
  'opening-hook': 'Opening Hook',
  'midroll-cta': 'Mid-Roll Subscribe CTA',
  'pinned-comment': 'Pinned Comment',
  'end-screen': 'End-Screen Bridge',
};

export const GrowthHooksStudio: React.FC<GrowthHooksStudioProps> = ({
  profile,
  onUpdateProfile,
  onRegisterPrimaryAction,
}) => {
  const [topic, setTopic] = useState('fixing home studio lighting and audio on a budget');
  const [categoryFilter, setCategoryFilter] = useState<'all' | HookScriptItem['category']>('all');
  const [customEdits, setCustomEdits] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyAllNotice, setCopyAllNotice] = useState<string | null>(null);

  const [savedHooks, setSavedHooks] = useState<HookScriptItem[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_HOOKS_KEY);
      return raw ? (JSON.parse(raw) as HookScriptItem[]) : [];
    } catch {
      return [];
    }
  });

  const [checklist, setChecklist] = useState<UploadChecklistItem[]>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_KEY);
      return raw ? (JSON.parse(raw) as UploadChecklistItem[]) : DEFAULT_UPLOAD_CHECKLIST;
    } catch {
      return DEFAULT_UPLOAD_CHECKLIST;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_HOOKS_KEY, JSON.stringify(savedHooks));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedHooks]);

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_KEY, JSON.stringify(checklist));
    } catch {
      // Ignore storage quota errors
    }
  }, [checklist]);

  const directSubUrl = useMemo(() => {
    const raw = (profile.channelUrl || profile.handle || '').trim();
    if (/^https?:\/\//i.test(raw)) {
      try {
        const u = new URL(raw);
        u.searchParams.set('sub_confirmation', '1');
        return u.toString();
      } catch {
        return raw;
      }
    }
    const clean = raw.startsWith('@') ? raw : `@${raw.replace(/\s+/g, '')}`;
    return `https://www.youtube.com/${clean}?sub_confirmation=1`;
  }, [profile.channelUrl, profile.handle]);

  const generatedHooks = useMemo(
    () => buildGrowthHooks(profile.niche, topic, profile.name, directSubUrl),
    [profile.niche, topic, profile.name, directSubUrl]
  );

  const visibleHooks = useMemo(
    () =>
      categoryFilter === 'all'
        ? generatedHooks
        : generatedHooks.filter((h) => h.category === categoryFilter),
    [generatedHooks, categoryFilter]
  );

  const getScriptText = useCallback(
    (item: HookScriptItem) => customEdits[item.id] ?? item.script,
    [customEdits]
  );

  const handleCopyAll = useCallback(async () => {
    const bundle = generatedHooks
      .map(
        (h) =>
          `${CATEGORY_LABELS[h.category]} — ${h.title} (${h.timing})\n${getScriptText(h)}`
      )
      .join('\n\n---\n\n');
    try {
      await navigator.clipboard.writeText(bundle);
      setCopyAllNotice('Copied full video subscriber script pack to clipboard.');
      window.setTimeout(() => setCopyAllNotice(null), 3000);
    } catch {
      // Ignore clipboard failures
    }
  }, [generatedHooks, getScriptText]);

  useEffect(() => {
    onRegisterPrimaryAction(() => {
      void handleCopyAll();
    });
    return () => onRegisterPrimaryAction(null);
  }, [handleCopyAll, onRegisterPrimaryAction]);

  const copySingle = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // Ignore
    }
  };

  const saveHookToLibrary = (item: HookScriptItem) => {
    const text = getScriptText(item);
    const entry: HookScriptItem = {
      ...item,
      id: `${item.id}-${Date.now()}`,
      script: text,
    };
    setSavedHooks((prev) => [entry, ...prev]);
  };

  const removeSavedHook = (id: string) => {
    setSavedHooks((prev) => prev.filter((h) => h.id !== id));
  };

  const toggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  const completedCount = checklist.filter((c) => c.checked).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 8 Columns: Topic Builder + Editable Script Cards */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#111318]">
                Subscriber-Conversion Script Builder
              </h2>
              <p className="text-sm text-[#525866] mt-0.5">
                Tailor opening hooks, natural mid-roll subscribe cues, and pinned comments to your next upload.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyAll()}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#111318] hover:bg-[#232732] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Full Script Pack
            </button>
          </div>

          {copyAllNotice && (
            <div className="px-4 py-2.5 bg-[#ECFDF3] border border-[#ABEFC6] rounded-lg text-[#067647] text-xs font-medium">
              {copyAllNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Channel Niche
              </label>
              <select
                value={profile.niche}
                onChange={(e) => {
                  onUpdateProfile({ niche: e.target.value as ChannelProfile['niche'] });
                  setCustomEdits({});
                }}
                className="w-full px-3 py-2 text-sm border border-[#D8DCE3] rounded-lg bg-white focus:outline-none focus:border-[#111318]"
              >
                {NICHE_OPTIONS.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-8">
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Next Video Topic
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  setCustomEdits({});
                }}
                placeholder="e.g. building a 10-minute morning workout routine"
                className="w-full px-3.5 py-2 text-sm border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
          </div>

          {/* Interactive category filter bar */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg w-fit">
            {(
              [
                { id: 'all', label: 'All Scripts' },
                { id: 'opening-hook', label: 'Opening Hooks' },
                { id: 'midroll-cta', label: 'Mid-Roll CTAs' },
                { id: 'pinned-comment', label: 'Pinned Comment' },
                { id: 'end-screen', label: 'End Screen' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-white text-[#111318] shadow-xs'
                    : 'text-[#525866] hover:text-[#111318]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Script Cards List */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#ECEEF2]">
          {visibleHooks.map((item) => {
            const text = getScriptText(item);
            return (
              <div key={item.id} className="p-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#111318]">{item.title}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#525866] mt-0.5">
                      <span>{CATEGORY_LABELS[item.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.timing}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => saveHookToLibrary(item)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#344054] bg-white border border-[#D8DCE3] hover:bg-[#F6F7F9] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => void copySingle(item.id, text)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#111318] hover:bg-[#232732] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedId === item.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={text}
                  onChange={(e) =>
                    setCustomEdits((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 text-sm text-[#111318] bg-[#F8F9FB] border border-[#E4E7EC] rounded-xl leading-relaxed focus:outline-none focus:border-[#111318] focus:bg-white resize-y"
                />

                <p className="text-xs text-[#525866] leading-relaxed">
                  <span className="font-semibold text-[#344054]">Why it converts:</span>{' '}
                  {item.whyItWorks}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right 4 Columns: Pre-Publish Checklist + Saved Library */}
      <aside className="lg:col-span-4 space-y-6">
        {/* Upload Subscriber Checklist */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#111318]">Upload Launch Checklist</h2>
              <p className="text-xs font-mono tabular-nums text-[#525866] mt-0.5">
                {completedCount} of {checklist.length} completed
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setChecklist(DEFAULT_UPLOAD_CHECKLIST.map((c) => ({ ...c, checked: false })))
              }
              title="Reset checklist"
              className="p-2 text-[#525866] hover:text-[#111318] rounded-lg hover:bg-[#F2F4F7] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#ECEEF2]">
            {checklist.map((item) => (
              <label
                key={item.id}
                className="flex items-start gap-3 p-4 hover:bg-[#FAFBFD] cursor-pointer transition-colors"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => toggleChecklist(item.id)}
                  className="mt-0.5 w-4 h-4 accent-[#E11D2E] cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <p
                    className={`text-sm font-medium leading-snug ${
                      item.checked ? 'line-through text-[#98A2B3]' : 'text-[#111318]'
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className="text-xs text-[#667085] mt-1 leading-relaxed">{item.detail}</p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Saved Script Library */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#111318]">Saved Script Library</h2>
            <span className="text-xs font-mono tabular-nums text-[#525866]">
              {savedHooks.length} saved
            </span>
          </div>

          {savedHooks.length === 0 ? (
            <div className="p-5 text-xs text-[#667085] leading-relaxed">
              Click <span className="font-semibold text-[#111318]">Save</span> on any customized hook or CTA script to keep it ready for your next filming session.
            </div>
          ) : (
            <div className="divide-y divide-[#ECEEF2]">
              {savedHooks.map((item) => (
                <div key={item.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111318] truncate">
                      {item.title}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void copySingle(item.id, item.script)}
                        aria-label="Copy saved script"
                        className="p-1.5 text-[#525866] hover:text-[#111318] rounded hover:bg-[#F2F4F7] cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-[#067647]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedHook(item.id)}
                        aria-label="Delete saved script"
                        className="p-1.5 text-[#525866] hover:text-[#DC2626] rounded hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#475467] leading-relaxed">{item.script}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};

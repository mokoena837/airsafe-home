import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { FIRMWARE_FILES } from '../data/firmwareFiles';
import { FirmwareFile } from '../types/system';

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const FirmwareView: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(FIRMWARE_FILES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeFile: FirmwareFile =
    FIRMWARE_FILES.find((f) => f.id === activeId) || FIRMWARE_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedId(activeFile.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Fallback selection ignored in sandbox if clipboard blocked
    }
  };

  const handleDownloadBundle = () => {
    const bundle = FIRMWARE_FILES.map(
      (f) =>
        `================================================================\nFILE: ${f.filename}\nPURPOSE: ${f.description}\n================================================================\n\n${f.content}\n`
    ).join('\n\n');
    downloadText('airsafe-home-complete-config-bundle.txt', bundle);
  };

  const lines = activeFile.content.split('\n');

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Deliverable 4 · Complete Firmware &amp; Hub Configuration
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Production-structured files covering ESPHome, ESP-IDF C++, TLS 1.3 Mosquitto MQTT with ACLs, Home Assistant config, safety interlock automations, and PKI/OTA signing.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadBundle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download All Files
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* File List Sidebar */}
        <div className="xl:col-span-4 bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0] overflow-hidden">
          {FIRMWARE_FILES.map((file) => {
            const isActive = file.id === activeId;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setActiveId(file.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                  isActive ? 'bg-[#F0FDFA]' : 'hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileCode2
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#0F766E]' : 'text-[#64748B]'
                    }`}
                  />
                  <span
                    className={`text-xs font-semibold ${
                      isActive ? 'text-[#0F766E]' : 'text-[#0F172A]'
                    }`}
                  >
                    {file.label}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-[#475569] mt-1 pl-6">
                  {file.filename}
                </div>
                <div className="text-[11px] text-[#64748B] mt-1 pl-6 leading-snug">
                  {file.description}
                </div>
              </button>
            );
          })}
        </div>

        {/* Code Viewer */}
        <div className="xl:col-span-8 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-xs font-semibold text-[#0F172A]">
                {activeFile.filename}
              </div>
              <div className="text-[11px] text-[#64748B]">
                {lines.length} lines · {activeFile.language.toUpperCase()}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
              >
                {copiedId === activeFile.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => downloadText(activeFile.filename, activeFile.content)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
          </div>

          <div className="overflow-auto max-h-[620px] clean-scroll bg-[#0F172A] text-[#E2E8F0] p-4">
            <table className="font-mono text-[12px] leading-relaxed w-full border-collapse">
              <tbody>
                {lines.map((line, i) => (
                  <tr key={i} className="hover:bg-white/5">
                    <td className="select-none text-right pr-4 text-[#64748B] align-top tabular-nums w-10">
                      {i + 1}
                    </td>
                    <td className="whitespace-pre text-[#E2E8F0]">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};

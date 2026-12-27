import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { BOM_ITEMS } from '../data/systemData';
import { BomCategory, BomItem } from '../types/system';

type CurrencyCode = 'USD' | 'EUR' | 'GBP';

const RATES: Record<CurrencyCode, { symbol: string; mult: number }> = {
  USD: { symbol: '$', mult: 1 },
  EUR: { symbol: '€', mult: 0.92 },
  GBP: { symbol: '£', mult: 0.79 },
};

const CATEGORIES: ('All' | BomCategory)[] = [
  'All',
  'Sensor Node',
  'Certified Safety Alarms',
  'Local Hub & Networking',
  'Power & Battery Backup',
  'Ventilation & Actuation',
  'Wiring, Protection & Enclosures',
];

function computeQty(item: BomItem, roomCount: number): number {
  switch (item.qtyMode) {
    case 'per_room':
      return roomCount * item.baseQty;
    case 'per_floor':
      return Math.max(1, Math.ceil(roomCount / 3));
    case 'gas_zones':
      return Math.min(roomCount, Math.max(1, Math.round(roomCount * 0.5)));
    case 'damp_zones':
      return Math.max(2, roomCount - 2);
    case 'fixed':
    default:
      return item.baseQty;
  }
}

export const BomView: React.FC = () => {
  const [roomCount, setRoomCount] = useState<number>(6);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [category, setCategory] = useState<'All' | BomCategory>('All');
  const [excludedOptional, setExcludedOptional] = useState<Record<string, boolean>>({});

  const rate = RATES[currency];

  const rows = useMemo(() => {
    return BOM_ITEMS.map((item) => {
      const qty = computeQty(item, roomCount);
      const included = !(item.optional && excludedOptional[item.id]);
      const unitPrice = item.unitPriceUsd * rate.mult;
      const subtotal = included ? unitPrice * qty : 0;
      return { item, qty, included, unitPrice, subtotal };
    });
  }, [roomCount, rate, excludedOptional]);

  const filteredRows = category === 'All' ? rows : rows.filter((r) => r.item.category === category);
  const grandTotal = rows.reduce((sum, r) => sum + r.subtotal, 0);
  const nodeTotal = rows
    .filter((r) => r.item.category === 'Sensor Node' && r.included)
    .reduce((sum, r) => sum + r.subtotal, 0);
  const safetyTotal = rows
    .filter((r) => r.item.category === 'Certified Safety Alarms' && r.included)
    .reduce((sum, r) => sum + r.subtotal, 0);
  const hubPowerTotal = rows
    .filter(
      (r) =>
        (r.item.category === 'Local Hub & Networking' ||
          r.item.category === 'Power & Battery Backup') &&
        r.included
    )
    .reduce((sum, r) => sum + r.subtotal, 0);

  const fmt = (val: number) =>
    `${rate.symbol}${val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleExportCsv = () => {
    const header = ['Category', 'Item', 'Specification', 'Optional', 'Included', 'Qty', `Unit (${currency})`, `Subtotal (${currency})`, 'Supplier Hint', 'Notes'];
    const lines = rows.map((r) =>
      [
        r.item.category,
        r.item.name,
        r.item.partSpec,
        r.item.optional ? 'Yes' : 'No',
        r.included ? 'Yes' : 'No',
        r.qty,
        r.unitPrice.toFixed(2),
        r.subtotal.toFixed(2),
        r.item.supplierHint,
        r.item.notes,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `airsafe-home-bom-${roomCount}rooms.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Config & Total Strip */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Deliverable 2 · Parts List &amp; Estimated Costs (BOM)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Hardware prices exclude licensed electrician &amp; HVAC ductwork labor, shipping, and local VAT/sales tax.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md px-3 py-1.5">
              <span className="text-xs font-medium text-[#475569] whitespace-nowrap">
                Rooms: <strong className="font-mono text-[#0F172A] tabular-nums">{roomCount}</strong>
              </span>
              <input
                type="range"
                aria-label="Number of rooms"
                min={2}
                max={12}
                value={roomCount}
                onChange={(e) => setRoomCount(Number(e.target.value))}
                className="eng-slider w-24"
              />
            </div>

            <div className="flex bg-[#F1F5F9] p-0.5 rounded-md">
              {(['USD', 'EUR', 'GBP'] as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    currency === c ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#0F766E] text-white hover:bg-[#0D5E58] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0] pt-4">
          <div className="pr-4 py-1">
            <div className="text-xs text-[#64748B]">Estimated Total Hardware</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-[#0F172A] mt-0.5">
              {fmt(grandTotal)}
            </div>
          </div>
          <div className="lg:px-4 py-1">
            <div className="text-xs text-[#64748B]">ESP32 Sensor Nodes ({roomCount} rooms)</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-[#0F766E] mt-0.5">
              {fmt(nodeTotal)}
            </div>
            <div className="text-[11px] font-mono text-[#64748B] tabular-nums">
              ~{fmt(nodeTotal / roomCount)} / room
            </div>
          </div>
          <div className="lg:px-4 py-1">
            <div className="text-xs text-[#64748B]">Certified Primary Alarms</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] mt-0.5">
              {fmt(safetyTotal)}
            </div>
          </div>
          <div className="lg:pl-4 py-1">
            <div className="text-xs text-[#64748B]">Local Hub, VLAN &amp; UPS</div>
            <div className="text-xl font-mono font-semibold tabular-nums text-[#0F172A] mt-0.5">
              {fmt(hubPowerTotal)}
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter + Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap gap-1.5 bg-[#F8FAFC]">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#0F766E] text-white border-[#0F766E]'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#F1F5F9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto clean-scroll">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-white border-b border-[#E2E8F0] text-[#475569]">
                <th className="py-2.5 px-4 font-semibold w-10">Inc.</th>
                <th className="py-2.5 px-3 font-semibold">Part / Specification</th>
                <th className="py-2.5 px-3 font-semibold">Category</th>
                <th className="py-2.5 px-3 font-semibold text-right">Qty</th>
                <th className="py-2.5 px-3 font-semibold text-right">Unit</th>
                <th className="py-2.5 px-4 font-semibold text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredRows.map(({ item, qty, included, unitPrice, subtotal }) => (
                <tr key={item.id} className={!included ? 'opacity-50 bg-[#F8FAFC]' : 'hover:bg-[#F8FAFC]'}>
                  <td className="py-3 px-4 align-top">
                    <input
                      type="checkbox"
                      aria-label={`Include ${item.name}`}
                      checked={included}
                      disabled={!item.optional}
                      onChange={() =>
                        setExcludedOptional((prev) => ({
                          ...prev,
                          [item.id]: !prev[item.id],
                        }))
                      }
                      className="mt-0.5 accent-[#0F766E] cursor-pointer disabled:cursor-not-allowed"
                    />
                  </td>
                  <td className="py-3 px-3 align-top">
                    <div className="font-semibold text-[#0F172A]">
                      {item.name}
                      {item.optional && (
                        <span className="ml-2 text-[11px] font-normal text-[#64748B]">(Optional)</span>
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-[#0F766E] mt-0.5">{item.partSpec}</div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      {item.notes} · Sources: {item.supplierHint}
                    </div>
                  </td>
                  <td className="py-3 px-3 align-top text-[#475569] whitespace-nowrap">
                    {item.category}
                  </td>
                  <td className="py-3 px-3 align-top text-right font-mono tabular-nums text-[#0F172A]">
                    {qty}
                  </td>
                  <td className="py-3 px-3 align-top text-right font-mono tabular-nums text-[#475569]">
                    {fmt(unitPrice)}
                  </td>
                  <td className="py-3 px-4 align-top text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                    {included ? fmt(subtotal) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

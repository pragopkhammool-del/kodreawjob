import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  Boxes,
  Briefcase,
  Building2,
  Calculator,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cog,
  Cpu,
  Factory,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GraduationCap,
  Handshake,
  HardHat,
  Headphones,
  Landmark,
  Layers,
  Leaf,
  Package,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Utensils,
  Wallet,
  Warehouse,
  Wrench,
} from 'lucide-react';
import {
  CORE_25_MODULES,
  ENTERPRISE_VALUE_CHAINS,
  ERP_MODULE_GROUPS,
  ERP_MODULES,
  ErpModuleGroup,
  ErpModuleMeta,
  SME_ADDON_MODULES,
} from '../data/erpModulesConfig';
import { ErpRecordDoc } from './ErpDocumentModal';

export function getErpModuleIcon(key: string): React.ComponentType<{ className?: string }> {
  switch (key) {
    case 'bi_dashboard':
      return BarChart3;
    case 'hr_management':
      return Users;
    case 'attendance':
      return Clock;
    case 'hr_payroll':
      return Wallet;
    case 'manufacturing':
      return Factory;
    case 'production_planning':
      return CalendarRange;
    case 'mrp_bom':
      return Layers;
    case 'quality_control':
      return ClipboardCheck;
    case 'quality_assurance':
      return ShieldCheck;
    case 'cmms':
      return Wrench;
    case 'purchasing':
      return ShoppingCart;
    case 'supplier_management':
      return Handshake;
    case 'warehouse':
      return Warehouse;
    case 'stock':
      return Boxes;
    case 'sales_crm':
      return TrendingUp;
    case 'logistics':
      return Truck;
    case 'accounting':
      return Receipt;
    case 'finance':
      return Landmark;
    case 'safety_ehs':
      return HardHat;
    case 'environment':
      return Leaf;
    case 'engineering':
      return Cog;
    case 'it_helpdesk':
      return Headphones;
    case 'assets':
      return Cpu;
    case 'document_control':
      return FileCheck2;
    case 'company_settings':
      return Settings;
    case 'pos':
      return ShoppingBag;
    case 'sales_docs':
      return FileText;
    case 'ar_ap':
      return FileSpreadsheet;
    case 'leave':
      return Briefcase;
    case 'kpi':
      return Award;
    case 'fleet':
      return Truck;
    case 'projects':
      return FolderKanban;
    case 'online_orders':
      return Package;
    case 'food_cost':
      return Utensils;
    case 'rental':
      return Building2;
    case 'school':
      return GraduationCap;
    default:
      return Layers;
  }
}

function formatMetricValue(val: number, unit?: ErpModuleMeta['amountUnit']): string {
  if (!Number.isFinite(val)) return '0';
  switch (unit) {
    case 'baht':
      return `฿${val.toLocaleString('th-TH', { maximumFractionDigits: 0 })}`;
    case 'pct':
    case 'score':
      return `${val.toLocaleString('th-TH', { maximumFractionDigits: 1 })}%`;
    case 'hours':
      return `${val.toLocaleString('th-TH', { maximumFractionDigits: 1 })} ชม.`;
    case 'days':
      return `${val.toLocaleString('th-TH', { maximumFractionDigits: 0 })} วัน`;
    case 'ppm':
      return `${val.toLocaleString('th-TH', { maximumFractionDigits: 0 })} PPM`;
    case 'kwh':
      return `${val.toLocaleString('th-TH', { maximumFractionDigits: 0 })} หน่วย`;
    default:
      return val.toLocaleString('th-TH', { maximumFractionDigits: 0 });
  }
}

/* ==================== 1. EXECUTIVE 25-MODULE DIRECTORY + VALUE CHAINS ==================== */
interface ExecutiveSuiteDirectoryProps {
  records: ErpRecordDoc[];
  inventoryCount: number;
  teamCount: number;
  auditCount: number;
  onSelectModule: (key: string) => void;
}

export const ExecutiveSuiteDirectory: React.FC<ExecutiveSuiteDirectoryProps> = ({
  records,
  inventoryCount,
  teamCount,
  auditCount,
  onSelectModule,
}) => {
  const [groupFilter, setGroupFilter] = useState<'all' | ErpModuleGroup>('all');
  const [search, setSearch] = useState('');
  const [activeChainId, setActiveChainId] = useState<string>('o2c');
  const [showAddons, setShowAddons] = useState(false);

  const countByModule = useMemo(() => {
    const map: Record<string, { total: number; alerts: number }> = {};
    for (const r of records) {
      if (!map[r.moduleKey]) map[r.moduleKey] = { total: 0, alerts: 0 };
      map[r.moduleKey].total += 1;
      const meta = ERP_MODULES.find((m) => m.key === r.moduleKey);
      if (meta?.alertStatuses?.includes(r.status)) {
        map[r.moduleKey].alerts += 1;
      }
    }
    map.bi_dashboard = { total: records.length + inventoryCount, alerts: 0 };
    map.stock = { total: inventoryCount, alerts: 0 };
    map.company_settings = { total: Math.max(1, teamCount + auditCount), alerts: 0 };
    return map;
  }, [records, inventoryCount, teamCount, auditCount]);

  const coreGroups = useMemo(
    () => ERP_MODULE_GROUPS.filter((g) => g.id !== 'sme_addon'),
    []
  );

  const filteredCore = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CORE_25_MODULES.filter((m) => {
      if (groupFilter !== 'all' && m.group !== groupFilter) return false;
      if (!q) return true;
      return (
        m.numberLabel.includes(q) ||
        m.enName.toLowerCase().includes(q) ||
        m.thSubtitle.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.keyFeatures.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [groupFilter, search]);

  const activeChain =
    ENTERPRISE_VALUE_CHAINS.find((c) => c.id === activeChainId) || ENTERPRISE_VALUE_CHAINS[0];

  const getModuleMeta = (key: string) => ERP_MODULES.find((m) => m.key === key);

  return (
    <div className="space-y-6">
      {/* 5 End-to-End Enterprise Value Chains */}
      <section className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
              ผังเชื่อมโยงระบบครบวงจร (End-to-End Process Flows)
            </p>
            <h3 className="font-display font-bold text-base sm:text-lg text-[#1E1B18] dark:text-orange-50 mt-0.5">
              5 สายงานหลักที่เชื่อมต่อข้อมูลข้ามแผนกอัตโนมัติ
            </h3>
          </div>
          <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200/70 dark:border-orange-900/40">
            {ENTERPRISE_VALUE_CHAINS.map((chain) => {
              const selected = chain.id === activeChain.id;
              return (
                <button
                  key={chain.id}
                  type="button"
                  onClick={() => setActiveChainId(chain.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    selected
                      ? 'bg-orange-500 text-white shadow-sm'
                      : 'text-stone-700 dark:text-stone-300 hover:text-orange-600 dark:hover:text-orange-300'
                  }`}
                >
                  {chain.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-orange-100 dark:border-orange-900/30 space-y-3">
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300">
            <span className="font-semibold text-[#1E1B18] dark:text-orange-50">
              {activeChain.thLabel}
            </span>{' '}
            <span aria-hidden="true">·</span> {activeChain.summary}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {activeChain.moduleKeys.map((key, idx) => {
              const mod = getModuleMeta(key);
              if (!mod) return null;
              const Icon = getErpModuleIcon(mod.key);
              const stats = countByModule[mod.key] || { total: 0, alerts: 0 };
              return (
                <React.Fragment key={mod.key}>
                  <button
                    type="button"
                    onClick={() => onSelectModule(mod.key)}
                    className="group px-3.5 py-2.5 rounded-xl border border-orange-200/80 dark:border-orange-900/40 bg-[#FFF7ED]/60 dark:bg-[#241B17] hover:border-orange-500 hover:bg-orange-50 dark:hover:bg-[#2E221D] transition-colors text-left flex items-center gap-2.5"
                  >
                    <Icon className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1E1B18] dark:text-orange-50 whitespace-nowrap">
                        <span className="font-mono text-orange-600 dark:text-orange-400 mr-1">
                          {mod.numberLabel}
                        </span>
                        {mod.enName}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 whitespace-nowrap tabular-nums">
                        {mod.thSubtitle} · {stats.total} รายการ
                      </p>
                    </div>
                  </button>
                  {idx < activeChain.moduleKeys.length - 1 && (
                    <ArrowRight
                      className="w-4 h-4 text-stone-400 dark:text-stone-500 shrink-0 hidden sm:block"
                      aria-hidden="true"
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </section>

      {/* 25-Module Comprehensive Directory (4 Columns on Desktop) */}
      <section className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 border-b border-orange-100 dark:border-orange-900/30 pb-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
              โปรเจคเว็บแอป ERP ครบวงจร · โครงสร้างมาตรฐานองค์กรและโรงงานอุตสาหกรรม
            </p>
            <h3 className="font-display font-bold text-lg sm:text-xl text-[#1E1B18] dark:text-orange-50 [text-wrap:balance]">
              ชุดระบบบริหารองค์กรครบวงจร 25 โมดูล (01–25)
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
              คลิกเปิดใช้งานได้ทันทีทุกโมดูล · รองรับเพิ่ม/แก้ไข/อนุมัติรายการ พิมพ์เอกสาร A4/QR Tag และส่งออก Excel/CSV
            </p>
          </div>

          <div className="relative w-full xl:w-72 shrink-0">
            <Search className="w-4 h-4 text-orange-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาโมดูล 01–25, CMMS, ISO, BOM..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FFF7ED] dark:bg-[#2A201B] border border-orange-200 dark:border-orange-900/50 text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 focus:outline-none focus:border-orange-500"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              groupFilter === 'all'
                ? 'bg-[#1E1B18] dark:bg-orange-500 text-white'
                : 'bg-stone-100 dark:bg-[#2A201B] text-stone-700 dark:text-stone-300 hover:bg-orange-100/70 dark:hover:bg-[#332722]'
            }`}
          >
            ทั้งหมด (25)
          </button>
          {coreGroups.map((grp) => {
            const count = CORE_25_MODULES.filter((m) => m.group === grp.id).length;
            const active = groupFilter === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => setGroupFilter(grp.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-orange-500 text-white'
                    : 'bg-stone-100 dark:bg-[#2A201B] text-stone-700 dark:text-stone-300 hover:bg-orange-100/70 dark:hover:bg-[#332722]'
                }`}
              >
                {grp.shortLabel} ({count})
              </button>
            );
          })}
        </div>

        {/* 4-Column Desktop Grid */}
        {filteredCore.length === 0 ? (
          <div className="py-12 text-center space-y-2 border border-dashed border-orange-200 dark:border-orange-900/50 rounded-xl">
            <p className="font-display font-bold text-sm text-[#1E1B18] dark:text-orange-50">
              ไม่พบโมดูลที่ตรงกับคำค้น "{search}"
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setGroupFilter('all');
              }}
              className="px-4 py-1.5 rounded-lg bg-orange-500 text-white text-xs font-semibold"
            >
              แสดงครบทั้ง 25 โมดูล
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredCore.map((m) => {
              const Icon = getErpModuleIcon(m.key);
              const stat = countByModule[m.key] || { total: 0, alerts: 0 };
              const groupInfo = ERP_MODULE_GROUPS.find((g) => g.id === m.group);
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => onSelectModule(m.key)}
                  className="group text-left rounded-xl border border-orange-200/80 dark:border-orange-900/40 bg-[#FFFBF7] dark:bg-[#191310] hover:border-orange-500 hover:bg-orange-50/60 dark:hover:bg-[#261D19] p-4 flex flex-col justify-between gap-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                        {m.numberLabel} · {groupInfo?.shortLabel}
                      </span>
                      <Icon className="w-4 h-4 text-stone-500 dark:text-stone-400 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors shrink-0" />
                    </div>

                    <div>
                      <h4 className="font-display font-bold text-sm sm:text-[15px] text-[#1E1B18] dark:text-orange-50 leading-snug group-hover:text-orange-700 dark:group-hover:text-orange-300 transition-colors">
                        {m.enName}
                      </h4>
                      <p className="text-xs font-medium text-stone-700 dark:text-stone-300 mt-0.5">
                        {m.thSubtitle}
                      </p>
                    </div>

                    <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed line-clamp-2">
                      {m.keyFeatures.join(' · ')}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-orange-100 dark:border-orange-900/30 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span className="text-stone-600 dark:text-stone-400">
                      <strong className="font-mono text-[#1E1B18] dark:text-orange-100">
                        {stat.total.toLocaleString('th-TH')}
                      </strong>{' '}
                      รายการ
                      {stat.alerts > 0 && (
                        <span className="text-amber-700 dark:text-amber-400 font-semibold">
                          {' '}
                          · {stat.alerts} ติดตาม
                        </span>
                      )}
                    </span>
                    <span className="font-semibold text-orange-600 dark:text-orange-400 inline-flex items-center gap-0.5 whitespace-nowrap">
                      เปิดระบบ
                      <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Collapsible SME Add-On Modules (A1–A11) */}
        <div className="pt-3 border-t border-orange-100 dark:border-orange-900/30">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-stone-600 dark:text-stone-400">
              <strong className="text-[#1E1B18] dark:text-orange-100">
                ระบบเสริม SME เพิ่มเติม (11 โมดูล · A1–A11):
              </strong>{' '}
              POS หน้าร้าน · ใบกำกับภาษี · AR/AP Aging · วันลา · KPI · รถบริษัท · Kanban · ออเดอร์ออนไลน์ · ต้นทุนอาหาร · หอพัก · โรงเรียน
            </p>
            <button
              type="button"
              onClick={() => setShowAddons((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-orange-200 dark:border-orange-800 text-xs font-semibold text-orange-700 dark:text-orange-300 hover:bg-orange-50 dark:hover:bg-[#2A201B] whitespace-nowrap shrink-0"
            >
              {showAddons ? 'ซ่อนระบบเสริม' : 'แสดง 11 ระบบเสริม'}
            </button>
          </div>

          {showAddons && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 mt-4">
              {SME_ADDON_MODULES.map((m) => {
                const Icon = getErpModuleIcon(m.key);
                const count = records.filter((r) => r.moduleKey === m.key).length;
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => onSelectModule(m.key)}
                    className="text-left p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 hover:border-orange-400 hover:bg-orange-50/40 dark:hover:bg-[#261D19] transition-colors flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-bold text-stone-500 dark:text-stone-400">
                        {m.numberLabel} · {count} รายการ
                      </p>
                      <p className="font-display font-bold text-xs sm:text-sm text-[#1E1B18] dark:text-orange-50 truncate mt-0.5">
                        {m.enName}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        {m.thSubtitle}
                      </p>
                    </div>
                    <Icon className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

/* ==================== 2. PER-MODULE LIVE KPI & INTEGRATION STRIP ==================== */
interface ModuleContextHeaderStripProps {
  meta: ErpModuleMeta;
  moduleRecords: ErpRecordDoc[];
  onSelectModule: (key: string) => void;
  onNavigateExternal: (path: string) => void;
}

export const ModuleContextHeaderStrip: React.FC<ModuleContextHeaderStripProps> = ({
  meta,
  moduleRecords,
  onSelectModule,
  onNavigateExternal,
}) => {
  const stats = useMemo(() => {
    const total = moduleRecords.length;
    const isAvgMetric = meta.amountUnit === 'pct' || meta.amountUnit === 'score' || meta.amountUnit === 'ppm';
    const rawSum = moduleRecords.reduce((s, r) => s + Number(r.amount || 0), 0);
    const primaryAmount = isAvgMetric && total > 0 ? rawSum / total : rawSum;
    const totalQty = moduleRecords.reduce((s, r) => s + Number(r.qty || 0), 0);
    const doneCount = moduleRecords.filter((r) => meta.doneStatuses?.includes(r.status)).length;
    const alertCount = moduleRecords.filter((r) => meta.alertStatuses?.includes(r.status)).length;
    const donePct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    return { total, isAvgMetric, primaryAmount, totalQty, doneCount, alertCount, donePct };
  }, [meta, moduleRecords]);

  const connectedModules = useMemo(
    () =>
      meta.connectedKeys
        .map((k) => ERP_MODULES.find((m) => m.key === k))
        .filter((x): x is ErpModuleMeta => Boolean(x)),
    [meta.connectedKeys]
  );

  return (
    <div className="space-y-4">
      {/* 4-Column Contextual KPI Row */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5 tabular-nums">
        <div className="rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-4">
          <p className="text-[11px] text-stone-500 dark:text-stone-400">รายการทั้งหมดในระบบ</p>
          <p className="font-display font-bold text-xl sm:text-2xl text-[#1E1B18] dark:text-orange-50 mt-1 font-mono">
            {stats.total.toLocaleString('th-TH')}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
            {meta.qtyLabel}รวม {stats.totalQty.toLocaleString('th-TH')}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-4">
          <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
            {stats.isAvgMetric ? `ค่าเฉลี่ย ${meta.amountLabel}` : `ยอดรวม ${meta.amountLabel}`}
          </p>
          <p className="font-display font-bold text-xl sm:text-2xl text-orange-600 dark:text-orange-400 mt-1 font-mono truncate">
            {formatMetricValue(stats.primaryAmount, meta.amountUnit)}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
            {meta.standardRef || 'ข้อมูลเรียลไทม์'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-4">
          <p className="text-[11px] text-stone-500 dark:text-stone-400">เสร็จสิ้น / ผ่านเกณฑ์</p>
          <p className="font-display font-bold text-xl sm:text-2xl text-emerald-600 dark:text-emerald-400 mt-1 font-mono">
            {stats.doneCount} <span className="text-sm font-semibold">({stats.donePct}%)</span>
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
            สถานะปกติตามแผนงาน
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-4">
          <p className="text-[11px] text-stone-500 dark:text-stone-400">รอตรวจสอบ / ต้องติดตาม</p>
          <p
            className={`font-display font-bold text-xl sm:text-2xl mt-1 font-mono ${
              stats.alertCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-stone-600 dark:text-stone-300'
            }`}
          >
            {stats.alertCount.toLocaleString('th-TH')}
          </p>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 truncate">
            {stats.alertCount > 0 ? 'แนะนำตรวจสอบและอนุมัติ' : 'ไม่มีงานค้างเร่งด่วน'}
          </p>
        </div>
      </div>

      {/* Scope Line & Connected Module Jump Links */}
      <div className="rounded-xl bg-white dark:bg-[#1F1815] border border-orange-200/70 dark:border-orange-900/40 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-stone-600 dark:text-stone-300">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="font-semibold text-[#1E1B18] dark:text-orange-100">ขอบเขตหลัก:</span>
          <span>{meta.keyFeatures.join(' · ')}</span>
          {connectedModules.length > 0 && (
            <>
              <span className="text-stone-300 dark:text-stone-700 hidden sm:inline">|</span>
              <span className="text-stone-500 dark:text-stone-400">เชื่อมโยงกับ:</span>
              {connectedModules.map((cm, i) => (
                <React.Fragment key={cm.key}>
                  <button
                    type="button"
                    onClick={() => onSelectModule(cm.key)}
                    className="font-semibold text-orange-600 dark:text-orange-400 hover:underline whitespace-nowrap"
                  >
                    {cm.numberLabel} {cm.enName}
                  </button>
                  {i < connectedModules.length - 1 && (
                    <span className="text-stone-400" aria-hidden="true">
                      ·
                    </span>
                  )}
                </React.Fragment>
              ))}
            </>
          )}
        </div>

        {/* Helpful Domain Action Link */}
        {meta.key === 'hr_payroll' && (
          <button
            type="button"
            onClick={() => onNavigateExternal('/wht-calculator')}
            className="px-3 py-1.5 rounded-lg bg-[#1E1B18] dark:bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Calculator className="w-3.5 h-3.5" />
            คำนวณภาษี WHT (ไทย+ต่างชาติ)
          </button>
        )}
        {meta.key === 'mrp_bom' && (
          <button
            type="button"
            onClick={() => onSelectModule('purchasing')}
            className="px-3 py-1.5 rounded-lg bg-[#1E1B18] dark:bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            เปิดใบขอซื้อ / PO (11)
          </button>
        )}
        {meta.key === 'warehouse' && (
          <button
            type="button"
            onClick={() => onSelectModule('stock')}
            className="px-3 py-1.5 rounded-lg bg-[#1E1B18] dark:bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Boxes className="w-3.5 h-3.5" />
            เปิดสต๊อก SKU &amp; บาร์โค้ด (14)
          </button>
        )}
        {meta.key === 'sales_crm' && (
          <button
            type="button"
            onClick={() => onSelectModule('sales_docs')}
            className="px-3 py-1.5 rounded-lg bg-[#1E1B18] dark:bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            ออกใบกำกับภาษี / QT (A2)
          </button>
        )}
      </div>
    </div>
  );
};

/* ==================== 3. SHOWCASE SECTION FOR /webapps-demo ==================== */
interface WebAppDemoEnterpriseSectionProps {
  onOpenModule: (moduleKey: string) => void;
}

export const WebAppDemoEnterpriseSection: React.FC<WebAppDemoEnterpriseSectionProps> = ({
  onOpenModule,
}) => {
  const [groupFilter, setGroupFilter] = useState<'all' | ErpModuleGroup>('all');
  const coreGroups = useMemo(
    () => ERP_MODULE_GROUPS.filter((g) => g.id !== 'sme_addon'),
    []
  );

  const visibleModules = useMemo(
    () =>
      groupFilter === 'all'
        ? CORE_25_MODULES
        : CORE_25_MODULES.filter((m) => m.group === groupFilter),
    [groupFilter]
  );

  return (
    <section
      id="enterprise-25-suite"
      className="rounded-2xl bg-white dark:bg-[#1F1815] border border-orange-200/80 dark:border-orange-900/40 p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-orange-100 dark:border-orange-900/30 pb-5">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-semibold text-orange-600 dark:text-orange-400">
            โปรเจคใหม่ครบวงจร · Enterprise &amp; Factory ERP Suite
          </p>
          <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#1E1B18] dark:text-orange-50 [text-wrap:balance]">
            ชุดเว็บแอป ERP ครบวงจร 25 ระบบ (01–25)
          </h2>
          <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            ครอบคลุมตั้งแต่ Executive Dashboard, HR/Payroll, Production, MRP &amp; BOM, QC/QA, CMMS, จัดซื้อ, คลังสินค้า, ขาย CRM, ขนส่ง, บัญชี/การเงิน, EHS, สิ่งแวดล้อม ISO 14001, วิศวกรรม, IT Helpdesk, ทรัพย์สิน และควบคุมเอกสาร ISO — กดเข้าทดลองใช้งานจริงได้ทุกระบบ
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenModule('bi_dashboard')}
          className="px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <Building2 className="w-4 h-4" />
          เปิดห้องทำงาน ERP ทั้ง 25 ระบบ
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Group filter tabs */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setGroupFilter('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            groupFilter === 'all'
              ? 'bg-[#1E1B18] dark:bg-orange-500 text-white'
              : 'bg-stone-100 dark:bg-[#2A201B] text-stone-700 dark:text-stone-300 hover:bg-orange-100/70'
          }`}
        >
          ครบทั้ง 25 ระบบ
        </button>
        {coreGroups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGroupFilter(g.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              groupFilter === g.id
                ? 'bg-orange-500 text-white'
                : 'bg-stone-100 dark:bg-[#2A201B] text-stone-700 dark:text-stone-300 hover:bg-orange-100/70'
            }`}
          >
            {g.shortLabel}
          </button>
        ))}
      </div>

      {/* 4-Column Grid on Desktop */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {visibleModules.map((m) => {
          const Icon = getErpModuleIcon(m.key);
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => onOpenModule(m.key)}
              className="group text-left rounded-xl border border-orange-200/80 dark:border-orange-900/40 bg-[#FFFBF7] dark:bg-[#191310] hover:border-orange-500 hover:bg-orange-50/70 dark:hover:bg-[#261D19] p-4 flex flex-col justify-between gap-3 transition-all"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                    {m.numberLabel}
                  </span>
                  <Icon className="w-4 h-4 text-stone-500 dark:text-stone-400 group-hover:text-orange-600 transition-colors" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-[#1E1B18] dark:text-orange-50 group-hover:text-orange-700 dark:group-hover:text-orange-300 transition-colors">
                    {m.enName}
                  </h3>
                  <p className="text-xs font-medium text-stone-700 dark:text-stone-300 mt-0.5">
                    {m.thSubtitle}
                  </p>
                </div>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed line-clamp-2">
                  {m.keyFeatures.join(' · ')}
                </p>
              </div>
              <div className="pt-2 border-t border-orange-100 dark:border-orange-900/30 flex items-center justify-between text-[11px]">
                <span className="text-stone-500 dark:text-stone-400 truncate">
                  {m.standardRef || 'พร้อมฐานข้อมูลจริง'}
                </span>
                <span className="font-semibold text-orange-600 dark:text-orange-400 inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 ml-2">
                  เข้าใช้งาน
                  <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

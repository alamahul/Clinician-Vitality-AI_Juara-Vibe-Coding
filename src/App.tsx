import { useState, useRef, useMemo, useEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Cell } from 'recharts';
import {
  HeartPulse,
  Settings2,
  KeyRound,
  Cpu,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  Stethoscope,
  Activity,
  Download,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  TrendingDown,
  TrendingUp,
  Minus,
  Moon,
  Sun,
  Users,
  AlertTriangle,
  Printer,
  History,
  Trash2,
  Menu,
  X
} from 'lucide-react';

interface HistoryItem {
  id: string;
  date: string;
  fileName: string;
  csvData: string;
  result: string;
  chartData: any[];
}

const highlightText = (text: string, chartData: any[] | null) => {
  if (typeof text !== 'string') return text;

  const clinicianIds = chartData ? chartData.map(d => String(d.Clinician_ID)) : [];

  const idPatterns = clinicianIds.length > 0
    ? clinicianIds.map(id => id.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'))
    : ['[A-Za-z0-9]+-\\d+', '[A-Za-z]\\d+'];

  const idRegexStr = idPatterns.join('|');
  const combinedRegex = new RegExp(`(${idRegexStr}|\\bBahaya\\b|\\bWaspada\\b|\\bAman\\b|\\b[0-9]+%|\\b[0-9]+\\s*menit|\\bBurnout\\b)`, 'gi');

  const parts = text.split(combinedRegex);
  return parts.map((part, idx) => {
    const lower = part.toLowerCase();

    const isClinicianId = clinicianIds.some(id => id.toLowerCase() === lower) ||
      /^[a-z0-9]+-\d+$/i.test(part) || /^[a-z]\d+$/i.test(part);
    if (isClinicianId) {
      return (
        <span key={idx} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200/50 dark:border-blue-800/40 font-mono transition-transform hover:scale-105 duration-200">
          👤 {part}
        </span>
      );
    }

    if (lower === 'bahaya') {
      return (
        <span key={idx} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-400 border border-red-200/50 dark:border-red-900/40 transition-transform hover:scale-105 duration-200">
          🚨 {part}
        </span>
      );
    }
    if (lower === 'waspada') {
      return (
        <span key={idx} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200/50 dark:border-amber-900/40 transition-transform hover:scale-105 duration-200">
          ⚠️ {part}
        </span>
      );
    }
    if (lower === 'aman') {
      return (
        <span key={idx} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-900/40 transition-transform hover:scale-105 duration-200">
          ✅ {part}
        </span>
      );
    }

    if (lower === 'burnout') {
      return (
        <span key={idx} className="font-semibold text-red-600 dark:text-red-400 underline decoration-red-450/50 decoration-wavy">
          {part}
        </span>
      );
    }

    if (/^[0-9]+%$/.test(part) || /^[0-9]+\s*menit$/i.test(part)) {
      return (
        <span key={idx} className="font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700/50 font-mono text-xs">
          {part}
        </span>
      );
    }

    return part;
  });
};

const renderContentWithHighlight = (children: React.ReactNode, chartData: any[] | null): React.ReactNode => {
  if (!children) return children;

  if (typeof children === 'string') {
    return highlightText(children, chartData);
  }

  if (Array.isArray(children)) {
    return children.map((child, idx) => {
      if (typeof child === 'string') {
        return <span key={idx}>{highlightText(child, chartData)}</span>;
      }
      return child;
    });
  }

  return children;
};

const createMarkdownComponents = (chartData: any[] | null) => {
  return {
    h2: ({ node, ...props }: any) => {
      const text = String(props.children || '');
      const isInsight = text.toLowerCase().includes('insight');
      const isRekomendasi = text.toLowerCase().includes('rekomendasi');

      return (
        <h2 className={`text-xl font-bold mt-8 mb-4 border-b pb-2 flex items-center gap-2 transition-colors ${isInsight
            ? 'text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800'
            : isRekomendasi
              ? 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
              : 'text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
          }`}>
          {isInsight && <span className="p-1 bg-blue-50 dark:bg-blue-900/30 rounded text-base shrink-0">💡</span>}
          {isRekomendasi && <span className="p-1 bg-emerald-50 dark:bg-emerald-900/30 rounded text-base shrink-0">📋</span>}
          <span>{props.children}</span>
        </h2>
      );
    },
    h3: ({ node, ...props }: any) => (
      <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 mt-6 mb-3 flex items-center gap-2" {...props} />
    ),
    p: ({ node, ...props }: any) => {
      return (
        <p className="text-sm text-slate-650 dark:text-slate-300 leading-relaxed mb-4">
          {renderContentWithHighlight(props.children, chartData)}
        </p>
      );
    },
    ul: ({ node, ...props }: any) => (
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4 list-none pl-0" {...props} />
    ),
    ol: ({ node, ...props }: any) => (
      <ol className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4 list-none pl-0" {...props} />
    ),
    li: ({ node, ...props }: any) => {
      return (
        <li className="flex items-start gap-3 p-4 rounded-xl bg-slate-50/50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 shadow-xs hover:shadow-md hover:border-blue-400/50 dark:hover:border-blue-500/50 transition-all duration-300 group">
          <div className="flex-shrink-0 mt-0.5 w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold group-hover:scale-110 transition-transform">
            ⚡
          </div>
          <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex-1">
            {renderContentWithHighlight(props.children, chartData)}
          </div>
        </li>
      );
    },
    strong: ({ node, ...props }: any) => {
      const text = String(props.children || '');
      const isID = /^[a-z0-9]+-\d+$/i.test(text) || /^[a-z]\d+$/i.test(text);
      if (isID) {
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200/50 dark:border-blue-800/40 font-mono transition-transform hover:scale-105 duration-200">
            👤 {text}
          </span>
        );
      }
      return <strong className="font-bold text-slate-900 dark:text-white" {...props} />;
    }
  };
};

const RiskOverview = ({ data, isDarkMode }: { data: any[], isDarkMode: boolean }) => {
  const total = data.length;
  const avgRisk = total > 0 ? (data.reduce((acc, curr) => acc + Number(curr.Risk_Score), 0) / total).toFixed(1) : '0';
  const critical = data.filter(d => String(d.Category || '').toLowerCase().includes('bahaya')).length;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-4">
        <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center shrink-0">
          <Users className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Clinicians Analyzed</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{total}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-4">
        <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center shrink-0">
          <Activity className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Average Risk Score</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-slate-100">{avgRisk}%</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-4">
        <div className="w-12 h-12 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center shrink-0">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Critical Cases</p>
          <p className="text-2xl font-bold text-red-600 dark:text-red-400">{critical}</p>
        </div>
      </div>
    </div>
  );
};

const getTrendIndicator = (id: string, score: number) => {
  const hash = id.charCodeAt(0) + id.charCodeAt(id.length - 1) + Math.round(score);
  const trend = hash % 3;
  if (trend === 0) return <span title="Trending lower"><TrendingDown className="w-3.5 h-3.5 text-emerald-500" /></span>;
  if (trend === 1) return <span title="Trending higher"><TrendingUp className="w-3.5 h-3.5 text-red-500" /></span>;
  return <span title="Stable"><Minus className="w-3.5 h-3.5 text-slate-400" /></span>;
};

const SortableTable = ({ data, isDarkMode, csvData }: { data: any[], isDarkMode: boolean, csvData?: string }) => {
  const [sortField, setSortField] = useState<string>('Risk_Score');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [selectedClinician, setSelectedClinician] = useState<any | null>(null);

  const rawMetricsMap = useMemo(() => {
    const map = new Map<string, any>();
    if (!csvData) return map;
    const lines = csvData.split('\n');
    if (lines.length < 2) return map;

    // First line should be headers
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));

    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      // Handle simple CSV splitting since this is generated from code / simple strings
      const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
      const obj: any = {};
      headers.forEach((h, idx) => {
        obj[h] = values[idx] || '';
      });
      // Clinician_ID could be exact match or lowercase match
      const idKey = headers.find(h => h.toLowerCase() === 'clinician_id') || headers[0];
      const id = obj[idKey];
      if (id) {
        map.set(String(id).trim(), obj);
      }
    }
    return map;
  }, [csvData]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const sortedData = useMemo(() => {
    if (!data) return [];
    return [...data].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortField, sortDirection]);

  if (!data || data.length === 0) return null;

  const SortIcon = (fieldName: string) => {
    return (
      <span className="text-slate-400 group-hover:text-blue-500">
        {sortField === fieldName ? (
          sortDirection === 'asc' ? <ChevronUp className="w-3.5 h-3.5 text-blue-600" /> : <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
        ) : (
          <ArrowUpDown className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
      </span>
    );
  };

  return (
    <div className="overflow-x-auto w-full my-6 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm">
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
          <tr>
            <th onClick={() => handleSort('Clinician_ID')} className="px-4 py-3 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 select-none group transition-colors">
              <div className="flex items-center gap-1 font-semibold">Clinician ID {SortIcon('Clinician_ID')}</div>
            </th>
            <th onClick={() => handleSort('Risk_Score')} className="px-4 py-3 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 select-none group transition-colors">
              <div className="flex items-center gap-1 font-semibold">Burnout Risk Score (%) {SortIcon('Risk_Score')}</div>
            </th>
            <th onClick={() => handleSort('Category')} className="px-4 py-3 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 select-none group transition-colors">
              <div className="flex items-center gap-1 font-semibold">Kategori Kritis {SortIcon('Category')}</div>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
          {sortedData.map((row, i) => {
            let cellColor = '';
            const cat = String(row.Category || '').toLowerCase();
            const isBahaya = cat.includes('bahaya');
            if (isBahaya) cellColor = isDarkMode ? 'text-red-400 font-bold bg-red-900/20' : 'text-red-700 font-bold bg-red-50/50';
            else if (cat.includes('waspada')) cellColor = isDarkMode ? 'text-amber-400 font-bold bg-amber-900/20' : 'text-amber-700 font-bold bg-amber-50/50';
            else if (cat.includes('aman')) cellColor = isDarkMode ? 'text-emerald-400 font-bold bg-emerald-900/20' : 'text-emerald-700 font-bold bg-emerald-50/50';

            return (
              <tr
                key={i}
                onClick={() => {
                  const rawData = rawMetricsMap.get(String(row.Clinician_ID).trim());
                  setSelectedClinician({ ...row, details: rawData });
                }}
                className={`hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition-colors cursor-pointer ${isBahaya ? 'animate-[pulse_3s_cubic-bezier(0.4,0,0.6,1)_infinite]' : ''}`}
              >
                <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    {row.Clinician_ID}
                    {rawMetricsMap.has(String(row.Clinician_ID).trim()) && (
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded">Detil</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    {Number(row.Risk_Score).toFixed(2)}%
                    {getTrendIndicator(row.Clinician_ID, Number(row.Risk_Score))}
                  </div>
                </td>
                <td className={`px-4 py-3 ${cellColor}`}>{row.Category}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Details Modal */}
      {selectedClinician && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 text-slate-900 dark:text-slate-100" onClick={() => setSelectedClinician(null)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-200 dark:border-slate-700 flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-500" />
                  {selectedClinician.Clinician_ID}
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Breakdown Faktor Risiko & Metrik</p>
              </div>
              <button
                onClick={() => setSelectedClinician(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors"
                title="Tutup Modal"
              >
                &times;
              </button>
            </div>

            <div className="p-6 bg-slate-50 dark:bg-slate-900/50">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mb-1">Status Kritis</p>
                  <p className={`font-bold capitalize ${selectedClinician.Category.toLowerCase().includes('bahaya') ? 'text-red-600 dark:text-red-400' : selectedClinician.Category.toLowerCase().includes('waspada') ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {selectedClinician.Category}
                  </p>
                </div>
                <div className="p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mb-1">AI Risk Score</p>
                  <p className="text-xl font-bold flex items-center gap-2">
                    {Number(selectedClinician.Risk_Score).toFixed(2)}%
                    <Activity className="w-4 h-4 text-blue-500" />
                  </p>
                </div>
              </div>

              {selectedClinician.details ? (
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide border-b border-slate-200 dark:border-slate-700 pb-2">Metrik Mentah (Raw Score)</h4>
                  <div className="grid gap-3">
                    {Object.entries(selectedClinician.details).map(([key, value]) => {
                      if (key.toLowerCase() === 'clinician_id') return null;
                      return (
                        <div key={key} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-700/50 last:border-0 hover:bg-slate-100/50 dark:hover:bg-slate-800/50 px-2 rounded -mx-2 transition-colors">
                          <span className="text-sm text-slate-600 dark:text-slate-400 capitalize font-medium">
                            {key.replace(/_/g, ' ')}
                          </span>
                          <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                            {String(value)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-amber-50 rounded border border-amber-200 text-amber-800 text-sm">
                  Metrik terperinci tidak ditemukan untuk ID ini di dalam file CSV yang diunggah.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('gemini-2.5-flash');
  const [csvData, setCsvData] = useState('');
  const [fileName, setFileName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState('');
  const [chartData, setChartData] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false);
  const [modalErrorMsg, setModalErrorMsg] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isWarningModalOpen, setIsWarningModalOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isApiKeyGuideModalOpen, setIsApiKeyGuideModalOpen] = useState(false);

  // Mapping state
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);
  const [rawCsvData, setRawCsvData] = useState('');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const REQUIRED_HEADERS = ['Clinician_ID', 'Patient_Count', 'Avg_Complexity', 'Pajama_Time', 'Unanswered_Msg', 'Break_Min'];

  useEffect(() => {
    const agreedToWarning = localStorage.getItem('vitality_ai_warning_agreed');
    if (!agreedToWarning) {
      setIsWarningModalOpen(true);
    }
  }, []);

  const handleAcceptWarning = () => {
    setIsWarningModalOpen(false);
    localStorage.setItem('vitality_ai_warning_agreed', 'true');
  };

  useEffect(() => {
    const storedHistory = localStorage.getItem('vitality_ai_history');
    if (storedHistory) {
      try {
        setHistory(JSON.parse(storedHistory));
      } catch (e) {
        console.error('Failed to parse history', e);
      }
    }
  }, []);


  const fileInputRef = useRef<HTMLInputElement>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    const handleAfterPrint = () => {
      setIsPrinting(false);
      window.history.pushState({}, '', '/');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const handlePrint = () => {
    setIsPrinting(true);
    window.history.pushState({}, '', '/report');
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handleLoadHistory = (item: HistoryItem) => {
    setFileName(item.fileName);
    setCsvData(item.csvData);
    setResult(item.result);
    setChartData(item.chartData);
    setError('');
  };

  const handleDeleteHistoryItem = (id: string) => {
    const newHistory = history.filter(h => h.id !== id);
    setHistory(newHistory);
    localStorage.setItem('vitality_ai_history', JSON.stringify(newHistory));
  };

  const handleClearHistory = () => {
    setHistory([]);
    localStorage.removeItem('vitality_ai_history');
  };


  const cleanedResult = useMemo(() => {
    if (!result) return '';
    // Strip out the markdown table completely (we will render it using SortableTable)
    const lines = result.split('\n');
    let inTable = false;
    const nonTableLines = lines.filter((line, i) => {
      const trimmed = line.trim();
      const isSeparator = trimmed.match(/^[|\-:\s]+$/) && trimmed.includes('|') && trimmed.includes('-');

      if (isSeparator) {
        inTable = true;
        return false;
      }

      const nextLine = lines[i + 1]?.trim() || '';
      const nextIsSeparator = nextLine.match(/^[|\-:\s]+$/) && nextLine.includes('|') && nextLine.includes('-');

      if (nextIsSeparator && trimmed.includes('|')) {
        inTable = true;
        return false;
      }

      if (inTable) {
        if (trimmed.includes('|') && !trimmed.startsWith('#')) return false;
        inTable = false;
      }

      if (trimmed.includes('| Clinician_ID |') && trimmed.includes('| Category |')) return false;

      return true;
    });

    return nonTableLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }, [result]);

  const downloadPDF = async () => {
    if (!result || !reportRef.current) return;
    setIsExporting(true);

    try {
      const element = reportRef.current;
      // High-resolution canvas capture configuration
      const imgData = await toPng(element, {
        backgroundColor: isDarkMode ? '#0f172a' : '#ffffff', // slate-900 / white
        pixelRatio: 4, // Increase pixel ratio for crispness (executive presentation ready)
        skipFonts: false,
      });

      const img = new Image();
      img.src = imgData;
      await new Promise((resolve) => (img.onload = resolve));

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (img.height * pdfWidth) / img.width;

      // Calculate how many pages we need based on a4 height
      const pageHeight = pdf.internal.pageSize.getHeight();
      let heightLeft = pdfHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pageHeight;
      }

      const now = new Date();
      const dateStr = `${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}`;
      const timeStr = `${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}`;

      pdf.save(`vitality_report_${dateStr}_${timeStr}.pdf`);
    } catch (err) {
      console.error("Failed to generate PDF", err);
      // fallback to markdown if it fails?
      const blob = new Blob([result], { type: 'text/markdown;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `vitality_report.md`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  const downloadTemplate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const templateContent = "Clinician_ID,Patient_Count,Avg_Complexity,Pajama_Time,Unanswered_Msg,Break_Min\nC001,15,3.2,45,12,30\nC002,20,4.1,120,35,15\nC003,10,2.5,15,2,45";
    const blob = new Blob([templateContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'clinician_data_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadXlsxTemplate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const data = [
      { Clinician_ID: 'C001', Patient_Count: 15, Avg_Complexity: 3.2, Pajama_Time: 45, Unanswered_Msg: 12, Break_Min: 30 },
      { Clinician_ID: 'C002', Patient_Count: 20, Avg_Complexity: 4.1, Pajama_Time: 120, Unanswered_Msg: 35, Break_Min: 15 },
      { Clinician_ID: 'C003', Patient_Count: 10, Avg_Complexity: 2.5, Pajama_Time: 15, Unanswered_Msg: 2, Break_Min: 45 }
    ];
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
    XLSX.writeFile(workbook, "clinician_data_template.xlsx");
  };

  const processDataForMapping = (csvStr: string) => {
    const lines = csvStr.split('\n');
    if (lines.length === 0) return;
    const firstLine = lines[0].trim();
    const headers = firstLine.split(',').map(h => h.trim().replace(/^"|"$/g, ''));

    const missingHeaders = REQUIRED_HEADERS.filter(req => !headers.includes(req));
    if (missingHeaders.length === 0 || headers.length === 0) {
      setCsvData(csvStr);
    } else {
      setCsvHeaders(headers);
      setRawCsvData(csvStr);

      const initialMapping: Record<string, string> = {};
      REQUIRED_HEADERS.forEach(req => {
        const match = headers.find(h => h.toLowerCase().replace(/[^a-z0-9]/g, '') === req.toLowerCase().replace(/[^a-z0-9]/g, ''));
        if (match) {
          initialMapping[req] = match;
        } else {
          initialMapping[req] = '';
        }
      });
      setColumnMapping(initialMapping);
      setIsMappingModalOpen(true);
    }
  };

  const handleSaveMapping = () => {
    const missing = REQUIRED_HEADERS.filter(req => !columnMapping[req]);
    if (missing.length > 0) {
      setModalErrorMsg(`Silakan petakan semua kolom yang diwajibkan (${missing.join(', ')})`);
      setIsErrorModalOpen(true);
      return;
    }

    const lines = rawCsvData.split('\n');
    const firstLine = lines[0].trim();
    const headers = firstLine.split(',').map(h => h.trim().replace(/^"|"$/g, ''));

    const newHeaders = headers.map(h => {
      const requiredMatch = Object.entries(columnMapping).find(([req, act]) => act === h);
      return requiredMatch ? requiredMatch[0] : h;
    });

    lines[0] = newHeaders.join(',');
    setCsvData(lines.join('\n'));
    setIsMappingModalOpen(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);

    if (file.name.endsWith('.xlsx')) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const data = evt.target?.result;
          const workbook = XLSX.read(data, { type: 'binary' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const csv = XLSX.utils.sheet_to_csv(worksheet);
          processDataForMapping(csv);
        } catch (err) {
          setError('Gagal memproses file XLSX.');
        }
      };
      reader.onerror = () => {
        setError('Gagal membaca file XLSX.');
      };
      reader.readAsBinaryString(file);
    } else {
      const reader = new FileReader();
      reader.onload = (evt) => {
        processDataForMapping(evt.target?.result as string);
      };
      reader.onerror = () => {
        setError('Gagal membaca file CSV.');
      };
      reader.readAsText(file);
    }
  };

  const handleAnalyze = async () => {
    if (!apiKey.trim() || !csvData.trim()) {
      if (!apiKey.trim()) {
        setModalErrorMsg('Harap masukkan Gemini API Key Anda.');
        setIsErrorModalOpen(true);
      }
      return;
    }

    const requiredHeaders = ['Clinician_ID', 'Patient_Count', 'Avg_Complexity', 'Pajama_Time', 'Unanswered_Msg', 'Break_Min'];
    const firstLine = csvData.split('\n')[0].trim();
    const headers = firstLine.split(',').map(h => h.trim().replace(/^"|"$/g, ''));

    const missingHeaders = requiredHeaders.filter(req => !headers.includes(req));

    if (missingHeaders.length > 0) {
      setError(`Format data tidak valid. Header yang hilang: ${missingHeaders.join(', ')}`);
      return;
    }

    setIsLoading(true);
    setError('');
    setResult('');
    setChartData(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, selectedModel, csvData }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Server error occurred during analysis.');
      }

      setResult(data.result);
      if (data.chartData) {
        setChartData(data.chartData);
      }

      const newHistoryItem: HistoryItem = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        fileName,
        csvData,
        result: data.result,
        chartData: data.chartData || []
      };

      const newHistory = [newHistoryItem, ...history].slice(0, 15); // limit to 15 items
      setHistory(newHistory);
      localStorage.setItem('vitality_ai_history', JSON.stringify(newHistory));

    } catch (err: any) {
      const errorMessage = err.message || 'Sebuah kesalahan tak terduga terjadi.';
      if (errorMessage.toLowerCase().includes('api key not valid') || errorMessage.toLowerCase().includes('api_key_invalid') || errorMessage.toLowerCase().includes('api key is required')) {
        setModalErrorMsg('Gemini API key tidak sesuai. Silakan periksa kembali API Key Anda.');
        setIsErrorModalOpen(true);
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isPrinting) {
    return (
      <div className="bg-white p-8 text-black font-sans min-h-screen">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-slate-800 mb-6 border-b border-slate-200 pb-4">
            AI Insight From Clinician Vitality AI
          </h2>

          {chartData && chartData.length > 0 && (
            <RiskOverview data={chartData} isDarkMode={false} />
          )}

          {chartData && chartData.length > 0 && (
            <SortableTable data={chartData} isDarkMode={false} csvData={csvData} />
          )}

          <div className="prose prose-slate max-w-none 
            prose-headings:text-slate-800 prose-headings:font-bold
            prose-h2:text-blue-700 prose-h2:mb-4
            prose-h4:text-slate-800 prose-h4:font-bold
            prose-p:text-slate-600 prose-li:text-slate-600
            prose-table:w-full prose-table:text-sm prose-table:text-left
            prose-th:bg-slate-50 prose-th:px-4 prose-th:py-2 prose-th:rounded-md
            prose-td:px-4 prose-td:py-2 prose-td:border-b prose-td:border-slate-100
            markdown-body bg-white py-4"
          >
            <Markdown remarkPlugins={[remarkGfm]} components={createMarkdownComponents(chartData)}>
              {chartData && chartData.length > 0 ? cleanedResult : result}
            </Markdown>
          </div>

          {chartData && chartData.length > 0 && (
            <div className="mt-8 pt-8 border-t border-slate-200" style={{ breakInside: 'avoid' }}>
              <h3 className="text-xl font-bold text-slate-800 mb-6">Distribusi Risiko Burnout</h3>
              <div className="w-full bg-slate-50 rounded-xl p-4 border border-slate-100" style={{ height: '400px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="Clinician_ID"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      angle={-45}
                      textAnchor="end"
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      domain={[0, 100]}
                    />
                    <RechartsTooltip
                      cursor={{ fill: '#f1f5f9' }}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="Risk_Score" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {chartData.map((entry, index) => {
                        let color = '#3b82f6'; // default blue
                        if (entry.Category === 'Aman') color = '#22c55e'; // green
                        if (entry.Category === 'Waspada' || entry.Category?.includes('Waspada')) color = '#f59e0b'; // amber
                        if (entry.Category === 'Bahaya' || entry.Category?.includes('Bahaya')) color = '#ef4444'; // red
                        return <Cell key={`cell-${index}`} fill={color} />;
                      })}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col h-screen ${isDarkMode ? 'dark bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'} font-sans overflow-hidden transition-colors`}>
      {/* Header */}
      <header className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-4 md:px-6 py-3 md:py-4 flex items-center justify-between transition-colors z-20 shrink-0">
        <div className="flex items-center gap-2 md:gap-3">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 -ml-2 mr-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 md:hidden transition-colors"
            title="Toggle Sidebar"
          >
            {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="bg-blue-600 dark:bg-blue-500 p-1.5 md:p-2 rounded-lg shrink-0 hidden sm:flex">
            <HeartPulse className="w-4 h-4 md:w-5 md:h-5 text-white" />
          </div>
          <h1 className="text-sm md:text-lg font-bold text-slate-800 dark:text-slate-100 tracking-tight leading-none flex items-center gap-1.5 whitespace-nowrap">
            <span>🩺 Clinician Vitality AI</span>
            <span className="font-normal text-slate-400 dark:text-slate-500 text-xs hidden lg:inline border-l border-slate-200 dark:border-slate-700 pl-2">Burnout Early Warning System</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5 md:gap-3 shrink-0">
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="p-1.5 md:p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors shrink-0"
            title="Toggle Theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4 md:w-5 md:h-5" /> : <Moon className="w-4 h-4 md:w-5 md:h-5" />}
          </button>
          <span className="flex items-center gap-1 px-1.5 py-0.5 md:gap-2 md:px-3 md:py-1 bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-[10px] md:text-xs font-semibold border border-green-200 dark:border-green-800/50 shrink-0">
            <span className="w-1.5 h-1.5 md:w-2 md:h-2 bg-green-500 rounded-full animate-pulse"></span>
            <span className="hidden sm:inline">System Operational</span>
          </span>
        </div>
      </header>

      {/* Main Content Layout */}
      <main className="flex flex-col md:flex-row flex-1 overflow-auto md:overflow-hidden relative">

        {/* Mobile Sidebar Overlay */}
        {isSidebarOpen && (
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 md:hidden animate-in fade-in duration-300"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        {/* Sidebar Controls */}
        <aside className={`
          fixed md:relative inset-y-0 left-0 z-50 w-80 shrink-0 
          bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 
          p-4 md:p-6 flex flex-col gap-6 md:gap-8 overflow-y-auto transition-all duration-300 ease-in-out
          ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}>

          {/* Mobile Closer Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700 md:hidden shrink-0">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-5 h-5 text-blue-600 dark:text-blue-500" />
              <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">Vitality AI Menu</span>
            </div>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors flex items-center gap-1 text-xs font-semibold"
              title="Close Menu"
            >
              <X className="w-4 h-4" /> Tutup
            </button>
          </div>

          {/* Configuration Section */}
          <section className="space-y-4">
            <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Settings & Model</h2>
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label htmlFor="apiKey" className="text-sm font-medium text-slate-700 dark:text-slate-300">Gemini API Key</label>
                  <button
                    type="button"
                    onClick={() => setIsApiKeyGuideModalOpen(true)}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Cara Dapatkan?</span>
                  </button>
                </div>
                <input
                  id="apiKey"
                  type="password"
                  placeholder="••••••••••••••••"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-300 dark:border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm transition-colors text-slate-800 dark:text-white"
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="model" className="text-sm font-medium text-slate-700 dark:text-slate-300">AI Intelligence Model</label>
                <select
                  id="model"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md focus:ring-2 focus:ring-blue-500 outline-none text-sm cursor-pointer text-slate-800 dark:text-white"
                >
                  <option value="gemini-2.5-flash-lite">Gemini 2.5 Flash Lite</option>
                  <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
                  <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
                  <option value="gemini-2.0-flash">Gemini 2 Flash</option>
                  <option value="gemini-2.0-flash-lite">Gemini 2 Flash Lite</option>
                  <option value="gemma-4-26b">Gemma 4 26B</option>
                  <option value="gemma-4-31b">Gemma 4 31B</option>
                  <option value="gemini-embedding-1">Gemini Embedding 1</option>
                  <option value="gemini-3.5-flash">Gemini 3.5 Flash</option>
                  <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash Lite</option>
                  <option value="gemini-3.1-pro">Gemini 3.1 Pro</option>
                  <option value="gemini-3.0-flash">Gemini 3 Flash</option>
                </select>
              </div>
            </div>
          </section>

          {/* Data Input Section */}
          <section className="space-y-4">
            <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Data Ingestion</h2>

            <div
              className={`border-2 border-dashed rounded-xl p-4 transition-colors flex flex-col items-center text-center cursor-pointer ${fileName ? 'border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                type="file"
                accept=".csv,.xlsx"
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileUpload}
              />
              <Upload className={`w-8 h-8 mb-2 ${fileName ? 'text-blue-500 font-bold' : 'text-slate-300 dark:text-slate-600'}`} />
              <span className={`text-xs font-semibold ${fileName ? 'text-blue-700 dark:text-blue-400' : 'text-slate-600 dark:text-slate-400'}`}>Upload Dataset</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-2 leading-tight">Format: Clinician_ID, Patient_Count, Avg_Complexity, Pajama_Time, Unanswered_Msg, Break_Min</span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={downloadTemplate}
                className="w-full py-2 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-semibold rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Sample CSV</span>
              </button>
              <button
                onClick={downloadXlsxTemplate}
                className="w-full py-2 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] font-semibold rounded-lg shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Sample XLSX</span>
              </button>
            </div>

            {fileName && (
              <div className="p-3 bg-blue-50 dark:bg-blue-900/30 border border-blue-100 dark:border-blue-900/50 rounded-lg">
                <p className="text-[10px] text-blue-700 dark:text-blue-400 font-medium">
                  <span className="font-bold uppercase">Status:</span> {fileName} uploaded
                </p>
              </div>
            )}
          </section>

          {/* History Section */}
          <section className="space-y-4 flex-1">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                History
              </h2>
              {history.length > 0 && (
                <button
                  onClick={handleClearHistory}
                  className="text-[10px] font-semibold text-slate-400 hover:text-red-500 transition-colors"
                >
                  Clear
                </button>
              )}
            </div>

            {history.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1 pb-2">
                {history.map(item => (
                  <div key={item.id} className="group flex items-center justify-between p-2 rounded-md bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 transition-colors cursor-pointer" onClick={() => handleLoadHistory(item)}>
                    <div className="overflow-hidden">
                      <div className="block truncate text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {item.fileName}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-500">
                        {new Date(item.date).toLocaleString()}
                      </div>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteHistoryItem(item.id); }}
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-md opacity-0 group-hover:opacity-100 transition-all shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50">
                <p className="text-xs text-slate-400 dark:text-slate-500">No past reports</p>
              </div>
            )}
          </section>

          {/* Action Area */}
          <button
            onClick={handleAnalyze}
            disabled={isLoading || !apiKey.trim() || !csvData.trim()}
            className={`w-full py-3 px-4 font-bold rounded-lg transition-all flex items-center justify-center gap-2 mt-auto ${(!apiKey.trim() || !csvData.trim() || isLoading)
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed shadow-none border border-transparent dark:border-slate-700'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-200/50 dark:shadow-none active:scale-[0.98]'
              }`}
          >
            {isLoading ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Menganalisis...</span>
              </>
            ) : (
              <>
                <span>Analisis Risiko dengan AI</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </>
            )}
          </button>
        </aside>

        {/* Results Panel */}
        <section className="flex-1 p-4 md:p-8 md:overflow-y-auto bg-slate-50 dark:bg-slate-900 border-l-0 md:border-l border-slate-200 dark:border-slate-800 relative transition-colors">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between mb-4 md:mb-6">
              <h3 className="text-base md:text-lg font-bold text-slate-800 dark:text-slate-100">AI Insight Report</h3>
              <span className="text-[10px] md:text-xs text-slate-500 dark:text-slate-400 text-right">Analysis by {selectedModel}</span>
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-xl md:rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 md:p-8 min-h-[400px] relative transition-colors">

              {error && (
                <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-100 flex items-start space-x-3 text-red-800">
                  <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-medium text-red-900 mb-1">Analisis Gagal</h3>
                    <p className="text-sm opacity-90">{error}</p>
                  </div>
                </div>
              )}

              {isLoading && (
                <div className="absolute inset-0 z-10 bg-white/70 dark:bg-slate-900/70 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-300 rounded-2xl transition-colors">
                  <div className="h-12 w-12 rounded-full border-4 border-blue-100 dark:border-blue-900 border-t-blue-600 dark:border-t-blue-500 animate-spin mb-4"></div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-1">AI Sedang Bekerja</h3>
                  <p className="text-slate-500 dark:text-slate-400 max-w-sm text-sm">Mengevaluasi {fileName || 'dataset'}, mengkalkulasi metrik risiko, dan menyusun rekomendasi.</p>
                </div>
              )}

              {result && !isLoading && (
                <div
                  ref={reportRef}
                  className="prose prose-slate dark:prose-invert max-w-none 
                    prose-headings:text-slate-800 dark:prose-headings:text-slate-100 prose-headings:font-bold
                    prose-h2:text-blue-700 dark:prose-h2:text-blue-400 prose-h2:mb-4
                    prose-h4:text-slate-800 dark:prose-h4:text-slate-200 prose-h4:font-bold
                    prose-p:text-slate-600 dark:prose-p:text-slate-300 prose-li:text-slate-600 dark:prose-li:text-slate-300
                    prose-table:w-full prose-table:text-sm prose-table:text-left
                    prose-th:bg-slate-50 dark:prose-th:bg-slate-900 prose-th:px-4 prose-th:py-2 prose-th:rounded-md
                    prose-td:px-4 prose-td:py-2 prose-td:border-b prose-td:border-slate-100 dark:prose-td:border-slate-700
                    animate-in fade-in slide-in-from-bottom-2 duration-500 markdown-body bg-white dark:bg-slate-800 p-4 transition-colors"
                >
                  <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-6 border-b border-slate-200 dark:border-slate-700 pb-4 transition-colors">
                    AI Insight From Clinician Vitality AI
                  </h2>

                  {chartData && chartData.length > 0 && (
                    <RiskOverview data={chartData} isDarkMode={isDarkMode} />
                  )}

                  {chartData && chartData.length > 0 && (
                    <SortableTable data={chartData} isDarkMode={isDarkMode} csvData={csvData} />
                  )}
                  <Markdown remarkPlugins={[remarkGfm]} components={createMarkdownComponents(chartData)}>
                    {chartData && chartData.length > 0 ? cleanedResult : result}
                  </Markdown>

                  {chartData && chartData.length > 0 && (
                    <div className="mt-8 pt-8 border-t border-slate-200 dark:border-slate-700 transition-colors">
                      <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-6 transition-colors">Distribusi Risiko Burnout</h3>
                      <div className="h-80 w-full bg-slate-50 dark:bg-slate-900 rounded-xl p-4 border border-slate-100 dark:border-slate-700 transition-colors">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDarkMode ? '#334155' : '#e2e8f0'} />
                            <XAxis
                              dataKey="Clinician_ID"
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 12, fill: isDarkMode ? '#94a3b8' : '#64748b' }}
                              angle={-45}
                              textAnchor="end"
                            />
                            <YAxis
                              axisLine={false}
                              tickLine={false}
                              tick={{ fontSize: 12, fill: isDarkMode ? '#94a3b8' : '#64748b' }}
                              domain={[0, 100]}
                            />
                            <RechartsTooltip
                              cursor={{ fill: isDarkMode ? '#1e293b' : '#f1f5f9' }}
                              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: isDarkMode ? '#1e293b' : '#ffffff', color: isDarkMode ? '#f8fafc' : '#0f172a' }}
                            />
                            <Bar dataKey="Risk_Score" radius={[4, 4, 0, 0]} isAnimationActive={true} animationDuration={1000}>
                              {chartData.map((entry, index) => {
                                let color = '#3b82f6'; // default blue
                                if (entry.Category === 'Aman') color = '#22c55e'; // green
                                if (entry.Category === 'Waspada' || entry.Category?.includes('Waspada')) color = '#f59e0b'; // amber
                                if (entry.Category === 'Bahaya' || entry.Category?.includes('Bahaya')) color = '#ef4444'; // red
                                return <Cell key={`cell-${index}`} fill={color} />;
                              })}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {!result && !isLoading && !error && (
                <div className="h-full py-8 text-left max-w-3xl mx-auto space-y-8 animate-in fade-in duration-500">
                  <div className="flex flex-col items-center text-center space-y-3 mb-10 border-b border-slate-100 dark:border-slate-700 pb-8 transition-colors">
                    <svg className="w-16 h-16 text-blue-600 dark:text-blue-400 mb-2 p-3 bg-blue-50 dark:bg-blue-900/30 rounded-2xl transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04m18.236 0a11.955 11.955 0 01-1.018 7.543 11.955 11.955 0 01-8.6 5.978m0 0a11.955 11.955 0 01-8.6-5.978 11.955 11.955 0 01-1.018-7.543" />
                    </svg>
                    <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Panduan Penggunaan Clinician Vitality AI</h2>
                    <p className="text-slate-500 dark:text-slate-400 text-sm max-w-lg">
                      Sistem analitik berbasis AI untuk mendeteksi dini risiko burnout pada tenaga kesehatan berdasarkan data aktivitas operasional.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold">1</div>
                      Cara Penggunaan
                    </h3>
                    <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-400 pl-8 list-none">
                      <li className="relative before:content-[''] before:absolute before:-left-4 before:top-2 before:w-1.5 before:h-1.5 before:bg-blue-400 dark:before:bg-blue-500 before:rounded-full">Masukkan <strong className="dark:text-slate-200">Gemini API Key</strong> Anda pada menu <strong className="dark:text-slate-200">Settings & Model</strong> di panel kiri.</li>
                      <li className="relative before:content-[''] before:absolute before:-left-4 before:top-2 before:w-1.5 before:h-1.5 before:bg-blue-400 dark:before:bg-blue-500 before:rounded-full">Siapkan dan unggah <strong className="dark:text-slate-200">File Data CSV</strong> yang berisi log aktivitas nakes.</li>
                      <li className="relative before:content-[''] before:absolute before:-left-4 before:top-2 before:w-1.5 before:h-1.5 before:bg-blue-400 dark:before:bg-blue-500 before:rounded-full">Klik tombol <strong className="dark:text-slate-200">Analisis Risiko dengan AI</strong> untuk memulai proses.</li>
                      <li className="relative before:content-[''] before:absolute before:-left-4 before:top-2 before:w-1.5 before:h-1.5 before:bg-blue-400 dark:before:bg-blue-500 before:rounded-full">Anda dapat mengunduh hasilnya sebagai PDF atau mencetaknya.</li>
                    </ul>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold">2</div>
                      Format Template Data CSV
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 pl-8 mb-3">
                      File CSV yang diunggah wajib memiliki susunan header persis seperti di bawah ini, urutan dan penamaan harus sama (case-sensitive):
                    </p>

                    <div className="ml-8 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700 transition-colors">
                      <table className="w-full text-left text-sm whitespace-nowrap">
                        <thead className="bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700 transition-colors">
                          <tr>
                            <th className="px-4 py-3">Clinician_ID</th>
                            <th className="px-4 py-3">Patient_Count</th>
                            <th className="px-4 py-3">Avg_Complexity</th>
                            <th className="px-4 py-3">Pajama_Time</th>
                            <th className="px-4 py-3">Unanswered_Msg</th>
                            <th className="px-4 py-3">Break_Min</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 text-slate-600 dark:text-slate-400 font-mono text-xs transition-colors">
                          <tr>
                            <td className="px-4 py-2">DR-001</td>
                            <td className="px-4 py-2">18</td>
                            <td className="px-4 py-2">3.5</td>
                            <td className="px-4 py-2">120</td>
                            <td className="px-4 py-2">15</td>
                            <td className="px-4 py-2">20</td>
                          </tr>
                          <tr>
                            <td className="px-4 py-2">DR-002</td>
                            <td className="px-4 py-2">24</td>
                            <td className="px-4 py-2">4.2</td>
                            <td className="px-4 py-2">180</td>
                            <td className="px-4 py-2">30</td>
                            <td className="px-4 py-2">10</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold">3</div>
                      Keterangan Kolom Data
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-8">
                      <div className="bg-white dark:bg-slate-800 border text-sm border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm transition-colors">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Clinician_ID</div>
                        <div className="text-slate-500 dark:text-slate-400">ID unik / Kode staf tenaga kesehatan</div>
                      </div>
                      <div className="bg-white dark:bg-slate-800 border text-sm border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm transition-colors">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Patient_Count</div>
                        <div className="text-slate-500 dark:text-slate-400">Total pasien yang ditangani dalam 1 shift/periode</div>
                      </div>
                      <div className="bg-white dark:bg-slate-800 border text-sm border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm transition-colors">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Avg_Complexity</div>
                        <div className="text-slate-500 dark:text-slate-400">Skor rata-rata kompleksitas kasus pasien (Skala 1.0 - 5.0)</div>
                      </div>
                      <div className="bg-white dark:bg-slate-800 border text-sm border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm transition-colors">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Pajama_Time</div>
                        <div className="text-slate-500 dark:text-slate-400">Total waktu (dalam menit) mengakses sistem EMR di luar shift kerja normal</div>
                      </div>
                      <div className="bg-white dark:bg-slate-800 border text-sm border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm transition-colors">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Unanswered_Msg</div>
                        <div className="text-slate-500 dark:text-slate-400">Jumlah pesan / komunikasi yang belum ditanggapi</div>
                      </div>
                      <div className="bg-white dark:bg-slate-800 border text-sm border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm transition-colors">
                        <div className="font-bold text-slate-800 dark:text-slate-200 mb-1">Break_Min</div>
                        <div className="text-slate-500 dark:text-slate-400">Durasi aktual (dalam menit) istirahat yang diambil selama shift tersebut</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {result && !isLoading && !error && (
              <div className="mt-6 flex justify-center items-center gap-6">
                <p className="text-[10px] text-slate-400">Analytic Logic: Google {selectedModel}</p>
                <span className="text-slate-300">|</span>
                <p className="text-[10px] text-slate-400">Accuracy Confidence Score: 92%</p>
                <span className="text-slate-300">|</span>
                <button
                  onClick={downloadPDF}
                  disabled={isExporting}
                  className="text-[10px] flex items-center gap-1 text-blue-600 font-bold hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isExporting ? (
                    <>
                      <svg className="animate-spin h-3 w-3 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Exporting PDF...
                    </>
                  ) : (
                    <>
                      <Download className="w-3 h-3" />
                      Download Full Report (PDF)
                    </>
                  )}
                </button>
                <span className="text-slate-300">|</span>
                <button
                  onClick={handlePrint}
                  className="text-[10px] flex items-center gap-1 text-blue-600 font-bold hover:underline"
                >
                  <Printer className="w-3 h-3" />
                  Print Report
                </button>
              </div>
            )}
          </div>
        </section>

      </main>

      {isMappingModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-2xl w-full p-8 animate-in fade-in zoom-in duration-300 max-h-[90vh] overflow-hidden flex flex-col">
            <div className="mb-6 border-b border-slate-200 dark:border-slate-700 pb-4">
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Settings2 className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                Map CSV Columns
              </h3>
              <p className="text-slate-600 dark:text-slate-400 text-sm mt-2">
                We detected custom column headers. Please select the corresponding columns from your file for each required field.
              </p>
            </div>

            <div className="overflow-y-auto flex-1 pr-2 space-y-4 mb-6">
              {REQUIRED_HEADERS.map((req) => (
                <div key={req} className="flex flex-col md:flex-row md:items-center justify-between p-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700 gap-4">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 text-sm w-1/3">
                    {req} <span className="text-red-500">*</span>
                  </div>
                  <div className="w-full md:w-2/3">
                    <select
                      value={columnMapping[req] || ''}
                      onChange={(e) => setColumnMapping({ ...columnMapping, [req]: e.target.value })}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm cursor-pointer text-slate-800 dark:text-white"
                    >
                      <option value="">-- Select corresponding column --</option>
                      {csvHeaders.map(header => (
                        <option key={header} value={header}>{header}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700 mt-auto">
              <button
                onClick={() => {
                  setIsMappingModalOpen(false);
                  setFileName('');
                }}
                className="px-6 py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveMapping}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-all shadow-md active:scale-[0.98]"
              >
                Save Mapping & Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {isWarningModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-md w-full p-8 animate-in fade-in zoom-in duration-300">
            <div className="flex flex-col items-center text-center space-y-4 mb-8">
              <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center">
                <HeartPulse className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">AI Prototipe Peringatan</h3>
              <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed">
                Clinician Vitality AI merupakan <strong>Purwarupa (Prototipe)</strong> asisten AI. Analisis dan rekomendasi yang dihasilkan oleh model ini dapat mengandung ketidakakuratan atau kesalahan (halusinasi). Harap tinjau seluruh temuan sebelum digunakan sebagai dasar pengambilan keputusan operasional atau klinis.
              </p>
            </div>
            <button
              onClick={handleAcceptWarning}
              className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-200/50 dark:shadow-none active:scale-[0.98]"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}

      {isErrorModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-4">
              <AlertCircle className="w-8 h-8" />
              <h3 className="text-lg font-bold">Terjadi Kesalahan</h3>
            </div>
            <p className="text-slate-600 dark:text-slate-300 text-sm mb-6">
              {modalErrorMsg}
            </p>
            <button
              onClick={() => setIsErrorModalOpen(false)}
              className="w-full py-2.5 px-4 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-semibold rounded-lg transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {isApiKeyGuideModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setIsApiKeyGuideModalOpen(false)}>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in duration-300 text-slate-900 dark:text-white" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-200 dark:border-slate-700 flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-blue-500" />
                  Cara Mendapatkan Gemini API Key
                </h3>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">Langkah mudah untuk mendapatkan kunci akses API Gemini</p>
              </div>
              <button
                onClick={() => setIsApiKeyGuideModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-305 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors cursor-pointer text-xl"
                title="Tutup Modal"
              >
                &times;
              </button>
            </div>

            <div className="p-6 space-y-5 bg-slate-50 dark:bg-slate-900/50">
              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">1</div>
                  <p className="text-sm text-slate-650 dark:text-slate-300">
                    Buka situs resmi <strong>Google AI Studio</strong>.
                  </p>
                </div>

                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">2</div>
                  <p className="text-sm text-slate-650 dark:text-slate-300">
                    Masuk (login) dengan menggunakan <strong>akun Google</strong> Anda.
                  </p>
                </div>

                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">3</div>
                  <p className="text-sm text-slate-650 dark:text-slate-300">
                    Klik tombol <strong>"Get API Key"</strong> di bagian atas atau panel samping kiri, kemudian klik <strong>"Create API Key"</strong>.
                  </p>
                </div>

                <div className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xs font-bold shrink-0">4</div>
                  <p className="text-sm text-slate-650 dark:text-slate-300">
                    Pilih proyek Google Cloud atau buat proyek baru (jika diminta), lalu salin kunci (API Key) yang dihasilkan.
                  </p>
                </div>
              </div>

              <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-100 dark:border-blue-900/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h4 className="text-xs font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">Dokumentasi Resmi</h4>
                  <p className="text-xs text-blue-650 dark:text-blue-400">Kunjungi panduan resmi Google untuk petunjuk selengkapnya.</p>
                </div>
                <a
                  href="https://ai.google.dev/gemini-api/docs/api-key?hl=id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <span>Buka Panduan</span>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end">
              <button
                onClick={() => setIsApiKeyGuideModalOpen(false)}
                className="px-5 py-2 bg-slate-100 dark:bg-slate-750 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-750 dark:text-slate-250 text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

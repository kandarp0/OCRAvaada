import React, { useState, useRef, useMemo } from 'react';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Upload, 
  MoreHorizontal, 
  Search, 
  Filter, 
  ArrowUpDown,
  FileIcon,
  Loader2,
  Moon,
  Sun,
  LogOut,
  User as UserIcon,
  Lock,
  Mail
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { GoogleGenAI, Type } from "@google/genai";
import * as pdfjsLib from 'pdfjs-dist';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface User {
  id: string;
  email: string;
}

interface InvoiceRecord {
  id: string;
  fileName: string;
  invoiceNumber: string;
  issueDate: string;
  vendorName: string;
  vendorAddress: string;
  vendorGSTIN: string;
  consigneeName: string;
  consigneeAddress: string;
  consigneeGSTIN: string;
  itemDescription: string;
  quantity: string;
  unitPrice: string; // Rate
  amount: string; // Subtotal
  taxAmount: string; // GST
  gstRate: string;
  hsnSac: string;
  total: string;
  signatureFound: boolean;
  signatureImage?: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
}

const COLUMNS = [
  { key: 'fileName', label: 'Document', width: 'w-64' },
  { key: 'invoiceNumber', label: 'Invoice #', width: 'w-40' },
  { key: 'issueDate', label: 'Issue Date', width: 'w-32' },
  { key: 'vendorName', label: 'Vendor Name', width: 'w-48' },
  { key: 'vendorAddress', label: 'Vendor Address', width: 'w-64' },
  { key: 'vendorGSTIN', label: 'Vendor GSTIN', width: 'w-40' },
  { key: 'consigneeName', label: 'Consignee Name', width: 'w-48' },
  { key: 'consigneeAddress', label: 'Consignee Address', width: 'w-64' },
  { key: 'consigneeGSTIN', label: 'Consignee GSTIN', width: 'w-40' },
  { key: 'itemDescription', label: 'Description', width: 'w-64' },
  { key: 'quantity', label: 'Qty', width: 'w-20' },
  { key: 'unitPrice', label: 'Rate', width: 'w-32' },
  { key: 'amount', label: 'Amount', width: 'w-32' },
  { key: 'taxAmount', label: 'GST', width: 'w-32' },
  { key: 'gstRate', label: 'GST Rate', width: 'w-24' },
  { key: 'hsnSac', label: 'HSN/SAC', width: 'w-32' },
  { key: 'total', label: 'Total', width: 'w-32' },
  { key: 'signatureFound', label: 'Signature', width: 'w-32' },
];

function Login({ onLogin }: { onLogin: (user: User) => void }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (response.ok) {
        onLogin(data);
      } else {
        setError(data.error || 'Authentication failed');
      }
    } catch (err) {
      setError('Connection error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-sidebar)] p-4">
      <div className="w-full max-w-md bg-[var(--bg-app)] rounded-2xl shadow-xl border border-[var(--border-main)] p-8">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 bg-black text-white rounded-2xl flex items-center justify-center text-3xl mb-4">
            📄
          </div>
          <h1 className="text-2xl font-bold">AvaadaOCR</h1>
          <p className="text-[var(--text-secondary)] text-sm mt-1">
            {isRegister ? 'Create your account' : 'Sign in to your workspace'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={18} />
              <input
                type="email"
                required
                className="w-full pl-10 pr-4 py-2 bg-[var(--bg-sidebar)] border border-[var(--border-main)] rounded-lg focus:ring-2 focus:ring-black outline-none transition-all"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={18} />
              <input
                type="password"
                required
                className="w-full pl-10 pr-4 py-2 bg-[var(--bg-sidebar)] border border-[var(--border-main)] rounded-lg focus:ring-2 focus:ring-black outline-none transition-all"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <p className="text-[#eb5757] text-xs font-medium leading-relaxed">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-black text-white py-2.5 rounded-lg font-semibold hover:bg-[#222] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading && <Loader2 size={18} className="animate-spin" />}
            {isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            onClick={() => setIsRegister(!isRegister)}
            className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-main)] transition-colors"
          >
            {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Register"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('avaada_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('avaada_theme') === 'dark';
  });
  const [records, setRecords] = useState<InvoiceRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLogin = (userData: User) => {
    setUser(userData);
    localStorage.setItem('avaada_user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('avaada_user');
    setRecords([]);
  };

  const toggleTheme = () => {
    const newTheme = !isDarkMode;
    setIsDarkMode(newTheme);
    localStorage.setItem('avaada_theme', newTheme ? 'dark' : 'light');
  };

  // Load records on mount or user change
  React.useEffect(() => {
    if (!user) return;
    const fetchRecords = async () => {
      try {
        const response = await fetch('/api/records', {
          headers: { 'x-user-id': user.id }
        });
        if (response.ok) {
          const data = await response.json();
          setRecords(data);
        }
      } catch (err) {
        console.error('Failed to fetch records:', err);
      }
    };
    fetchRecords();
  }, [user]);

  const persistRecord = async (record: InvoiceRecord) => {
    if (!user) return;
    try {
      await fetch('/api/records', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': user.id
        },
        body: JSON.stringify(record),
      });
    } catch (err) {
      console.error('Failed to persist record:', err);
    }
  };

  const extractWithGemini = async (text: string, base64Data?: string, mimeType?: string) => {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    
    const systemInstruction = `
      You are an expert document AI. Extract structured data from invoices.
      
      FIELD MAPPING:
      - vendorName/vendorAddress: Seller details.
      - vendorGSTIN: Seller's GST/VAT ID.
      - consigneeName/consigneeAddress: Buyer details.
      - consigneeGSTIN: Buyer's GST/VAT ID.
      - invoiceNumber, issueDate, itemDescription, quantity, unitPrice, amount, taxAmount, gstRate, total.
      - signatureFound: true if a signature/stamp is present at the bottom.
      - signatureBox: [ymin, xmin, ymax, xmax] (0-1000) for the signature area. MANDATORY if signatureFound.
      
      RULES:
      - Return empty string for missing fields.
      - Include currency symbols.
      - Be fast and accurate.
    `;

    const userPrompt = `
      Extract all invoice details from the attached document. 
      Use the provided text context if the image is unclear:
      ${text}
    `;

    const parts: any[] = [{ text: userPrompt }];
    
    if (base64Data && mimeType && (mimeType.includes('image') || mimeType === 'application/pdf')) {
      parts.push({
        inlineData: {
          data: base64Data,
          mimeType: mimeType
        }
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              invoiceNumber: { type: Type.STRING },
              issueDate: { type: Type.STRING },
              vendorName: { type: Type.STRING },
              vendorAddress: { type: Type.STRING },
              vendorGSTIN: { type: Type.STRING },
              consigneeName: { type: Type.STRING },
              consigneeAddress: { type: Type.STRING },
              consigneeGSTIN: { type: Type.STRING },
              itemDescription: { type: Type.STRING },
              quantity: { type: Type.STRING },
              unitPrice: { type: Type.STRING },
              amount: { type: Type.STRING },
              taxAmount: { type: Type.STRING },
              gstRate: { type: Type.STRING },
              hsnSac: { type: Type.STRING },
              total: { type: Type.STRING },
              signatureFound: { type: Type.BOOLEAN },
              signatureBox: { 
                type: Type.ARRAY,
                items: { type: Type.NUMBER },
                description: "[ymin, xmin, ymax, xmax] normalized 0-1000"
              },
            }
          }
        }
      });

      const rawText = response.text || '{}';
      const cleanedText = rawText.replace(/```json\n?|```/g, '').trim();
      const structuredData = JSON.parse(cleanedText);

      if (structuredData.signatureFound && Array.isArray(structuredData.signatureBox) && structuredData.signatureBox.length === 4 && base64Data && mimeType) {
        try {
          structuredData.signatureImage = await cropImage(base64Data, mimeType, structuredData.signatureBox);
        } catch (cropErr) {
          console.error('Cropping error:', cropErr);
        }
      }

      return structuredData;
    } catch (error) {
      console.error('Gemini API Error:', error);
      throw error;
    }
  };

  const cropImage = async (base64: string, mimeType: string, box: number[]): Promise<string> => {
    try {
      let sourceCanvas: HTMLCanvasElement | HTMLImageElement;
      let originalWidth: number;
      let originalHeight: number;

      if (mimeType === 'application/pdf') {
        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        
        const loadingTask = pdfjsLib.getDocument({ data: bytes });
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(pdf.numPages);
        const viewport = page.getViewport({ scale: 2 });
        
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas context failed');
        
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        
        await page.render({ canvasContext: context, viewport, canvas }).promise;
        sourceCanvas = canvas;
        originalWidth = viewport.width;
        originalHeight = viewport.height;
      } else {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = reject;
          image.src = `data:${mimeType};base64,${base64}`;
        });
        sourceCanvas = img;
        originalWidth = img.width;
        originalHeight = img.height;
      }

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context failed');

      const [ymin, xmin, ymax, xmax] = box;
      
      const left = (xmin / 1000) * originalWidth;
      const top = (ymin / 1000) * originalHeight;
      const right = (xmax / 1000) * originalWidth;
      const bottom = (ymax / 1000) * originalHeight;

      const cropWidth = right - left;
      const cropHeight = bottom - top;

      const padding = 30;
      const pLeft = Math.max(0, left - padding);
      const pTop = Math.max(0, top - padding);
      const pRight = Math.min(originalWidth, right + padding);
      const pBottom = Math.min(originalHeight, bottom + padding);
      
      const finalWidth = pRight - pLeft;
      const finalHeight = pBottom - pTop;

      if (finalWidth <= 0 || finalHeight <= 0) {
        throw new Error('Invalid crop dimensions');
      }

      canvas.width = finalWidth;
      canvas.height = finalHeight;

      ctx.drawImage(sourceCanvas, pLeft, pTop, finalWidth, finalHeight, 0, 0, finalWidth, finalHeight);
      return canvas.toDataURL('image/png');
    } catch (err) {
      console.error('Crop error:', err);
      throw err;
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!user) return;
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList = Array.from(files) as File[];
    
    const newPlaceholders: InvoiceRecord[] = fileList.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      fileName: file.name,
      invoiceNumber: '',
      issueDate: '',
      vendorName: '',
      vendorAddress: '',
      vendorGSTIN: '',
      consigneeName: '',
      consigneeAddress: '',
      consigneeGSTIN: '',
      itemDescription: '',
      quantity: '',
      unitPrice: '',
      amount: '',
      taxAmount: '',
      gstRate: '',
      hsnSac: '',
      total: '',
      signatureFound: false,
      status: 'processing'
    }));

    setRecords(prev => [...newPlaceholders, ...prev]);

    const formData = new FormData();
    fileList.forEach(file => formData.append('documents', file));

    try {
      const response = await fetch('/api/extract-text', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to extract text');
      }

      const extractedDataList = await response.json();
      
      const concurrency = 2;
      for (let i = 0; i < extractedDataList.length; i += concurrency) {
        const chunk = extractedDataList.slice(i, i + concurrency);
        await Promise.all(chunk.map(async (extracted: any) => {
          try {
            const structuredData = await extractWithGemini(extracted.text, extracted.base64Data, extracted.fileType);
            
            setRecords(prev => {
              const updated = prev.map(r => 
                r.fileName === extracted.fileName && r.status === 'processing' 
                  ? { ...r, ...structuredData, status: 'completed' } 
                  : r
              );
              const completedRecord = updated.find(r => r.fileName === extracted.fileName && r.status === 'completed');
              if (completedRecord) persistRecord(completedRecord);
              return updated;
            });
          } catch (err) {
            console.error('Gemini extraction error for', extracted.fileName, err);
            setRecords(prev => prev.map(r => 
              r.fileName === extracted.fileName && r.status === 'processing' 
                ? { ...r, status: 'error' } 
                : r
            ));
          }
        }));
      }
    } catch (error) {
      console.error('Upload/Extraction Error:', error);
      setRecords(prev => prev.map(r => r.status === 'processing' ? { ...r, status: 'error' } : r));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const deleteRecord = async (id: string) => {
    if (!user) return;
    setRecords(prev => prev.filter(r => r.id !== id));
    try {
      await fetch(`/api/records/${id}`, { 
        method: 'DELETE',
        headers: { 'x-user-id': user.id }
      });
    } catch (err) {
      console.error('Failed to delete record:', err);
    }
  };

  const updateRecord = (id: string, field: keyof InvoiceRecord, value: any) => {
    setRecords(prev => {
      const updated = prev.map(r => r.id === id ? { ...r, [field]: value } : r);
      const recordToSave = updated.find(r => r.id === id);
      if (recordToSave) persistRecord(recordToSave);
      return updated;
    });
  };

  const filteredRecords = useMemo(() => {
    if (!searchQuery) return records;
    const query = searchQuery.toLowerCase();
    return records.filter(r => 
      r.fileName.toLowerCase().includes(query) ||
      r.invoiceNumber.toLowerCase().includes(query) ||
      r.vendorName.toLowerCase().includes(query) ||
      r.consigneeName.toLowerCase().includes(query)
    );
  }, [records, searchQuery]);

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className={cn("min-h-screen flex flex-col", isDarkMode && "dark")}>
      <div className="flex flex-1 bg-[var(--bg-app)]">
        {/* Sidebar */}
        <aside className="w-60 bg-[var(--bg-sidebar)] border-r border-[var(--border-main)] flex flex-col p-4 gap-4 hidden md:flex">
          <div className="flex items-center justify-between px-2 py-1">
            <div className="flex items-center gap-2 hover:bg-[var(--hover-main)] rounded cursor-pointer p-1 transition-colors">
              <div className="w-5 h-5 bg-black text-white rounded flex items-center justify-center text-[10px] font-bold">A</div>
              <span className="font-medium text-sm truncate max-w-[120px]">{user.email.split('@')[0]}'s Workspace</span>
            </div>
          </div>
          
          <nav className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2 px-2 py-1.5 hover:bg-[var(--hover-main)] rounded cursor-pointer text-sm text-[var(--text-secondary)]">
              <Search size={16} />
              <span>Search</span>
            </div>
            <div className="flex items-center gap-2 px-2 py-1.5 bg-[var(--hover-main)] rounded cursor-pointer text-sm text-[var(--text-main)] font-medium">
              <FileText size={16} />
              <span>Invoices</span>
            </div>
            <div className="flex items-center gap-2 px-2 py-1.5 hover:bg-[var(--hover-main)] rounded cursor-pointer text-sm text-[var(--text-secondary)]">
              <ArrowUpDown size={16} />
              <span>History</span>
            </div>
          </nav>

          <div className="mt-auto pt-4 border-t border-[var(--border-main)]">
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 px-2 py-1.5 hover:bg-[var(--hover-main)] rounded cursor-pointer text-sm text-[#eb5757] w-full"
            >
              <LogOut size={16} />
              <span>Log out</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <header className="h-12 flex items-center justify-between px-4 border-b border-[var(--border-main)]">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-[var(--text-secondary)]">Workspace</span>
              <span className="text-[var(--text-muted)]">/</span>
              <span className="font-medium">Invoice Tracker</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={toggleTheme} className="notion-btn p-1.5">
                {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <div className="w-px h-4 bg-[var(--border-main)] mx-1" />
              <button className="notion-btn text-xs">Share</button>
              <button className="notion-btn text-xs">
                <MoreHorizontal size={16} />
              </button>
            </div>
          </header>

          {/* Content */}
          <div className="p-8 max-w-full overflow-hidden">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-16 h-16 bg-[var(--bg-sidebar)] rounded-xl flex items-center justify-center text-3xl">
                📄
              </div>
              <div>
                <h1 className="text-4xl font-bold mb-1">Invoice Tracker</h1>
                <p className="text-[var(--text-secondary)] text-sm">Automated OCR extraction for corporate bills and invoices.</p>
              </div>
            </div>

            {/* Table Controls */}
            <div className="flex items-center justify-between mb-4 px-1 gap-4">
              <div className="flex items-center gap-4">
                <button className="notion-btn text-sm font-medium border-b-2 border-[var(--text-main)] rounded-none px-1">
                  Table View
                </button>
              </div>
              
              <div className="flex-1 max-w-md relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input 
                  type="text"
                  placeholder="Search invoices, vendors, or numbers..."
                  className="w-full pl-9 pr-4 py-1.5 bg-[var(--bg-sidebar)] border border-[var(--border-main)] rounded-lg text-sm focus:ring-1 focus:ring-black outline-none transition-all"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-2">
                <button className="notion-btn text-sm text-[var(--text-secondary)]">
                  <Filter size={14} />
                  Filter
                </button>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-black text-white dark:bg-white dark:text-black px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 transition-colors ml-2 hover:opacity-80"
                >
                  <Upload size={14} />
                  Upload
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileUpload} 
                  multiple 
                  className="hidden" 
                  accept=".pdf,.xlsx,.xls,.docx,.doc,image/*"
                />
              </div>
            </div>

            {/* Notion Table */}
            <div className="notion-table-container rounded-lg border border-[var(--border-main)]">
              <table className="notion-table">
                <thead>
                  <tr>
                    <th className="w-10 notion-th bg-[var(--bg-sidebar)] border-l border-[var(--border-main)]"></th>
                    {COLUMNS.map(col => (
                      <th key={col.key} className={cn(col.width, "notion-th")}>
                        {col.label}
                      </th>
                    ))}
                    <th className="w-10 notion-th"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => (
                    <tr key={record.id} className="group">
                      <td className="notion-td text-center text-[var(--text-muted)] border-l border-[var(--border-main)]">
                        <button 
                          onClick={() => deleteRecord(record.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-[var(--hover-main)] rounded text-[#eb5757] transition-all"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                      {COLUMNS.map(col => (
                        <td key={col.key} className="notion-td">
                          {col.key === 'fileName' ? (
                            <div className="flex items-center gap-2">
                              {record.status === 'processing' ? (
                                <Loader2 size={14} className="animate-spin text-[#2383e2]" />
                              ) : (
                                <FileIcon size={14} className="text-[var(--text-secondary)]" />
                              )}
                              <span className="truncate">{record.fileName}</span>
                            </div>
                          ) : col.key === 'signatureFound' ? (
                            <div className="flex flex-col items-center justify-center gap-1 py-2">
                              {record.signatureImage ? (
                                <div className="relative group/sig">
                                  <img 
                                    src={record.signatureImage} 
                                    alt="Signature" 
                                    className="max-h-16 w-auto object-contain border border-[var(--border-main)] rounded bg-white shadow-sm hover:scale-150 transition-transform z-10 cursor-zoom-in"
                                    referrerPolicy="no-referrer"
                                  />
                                </div>
                              ) : record.signatureFound ? (
                                <span className="bg-[#e7f3ef] text-[#0f7b6c] px-1.5 py-0.5 rounded text-[10px] font-bold uppercase">Detected</span>
                              ) : (
                                <span className="text-[var(--text-muted)]">—</span>
                              )}
                            </div>
                          ) : (
                            <input
                              className="notion-input"
                              value={record[col.key as keyof InvoiceRecord] as string}
                              onChange={(e) => updateRecord(record.id, col.key as keyof InvoiceRecord, e.target.value)}
                              placeholder="Empty"
                            />
                          )}
                        </td>
                      ))}
                      <td className="notion-td"></td>
                    </tr>
                  ))}
                  {/* Empty Row Placeholder */}
                  <tr 
                    className="cursor-pointer hover:bg-[var(--bg-sidebar)]"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <td className="notion-td border-l border-[var(--border-main)]"></td>
                    <td colSpan={COLUMNS.length} className="notion-td text-[var(--text-muted)] py-3">
                      <div className="flex items-center gap-2">
                        <Plus size={14} />
                        <span>New</span>
                      </div>
                    </td>
                    <td className="notion-td"></td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <div className="mt-4 text-[var(--text-muted)] text-xs flex items-center justify-between px-1">
              <span>Count: {filteredRecords.length}</span>
              {searchQuery && <span>Showing results for "{searchQuery}"</span>}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

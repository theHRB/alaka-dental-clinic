import { GoogleLogin } from '@react-oauth/google';
import { ClinicAPI } from './api';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  HeartPulse,
  History,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
  Lock,
  LogOut,
  Mail,
  Menu,
  Phone,
  Pill,
  Play,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  Users,
  X
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from 'recharts';

// ============================================================================
// CONSTANTS, DATE HELPERS & FINANCIAL CALCULATORS
// ============================================================================

const STORAGE_KEY = 'alaka_dental_clinic_live_v8';

const PAYMENT_MODES = ['Cash', 'UPI', 'Card', 'Other'];
const MODE_COLORS = {
  Cash: '#0d9488',
  UPI: '#0284c7',
  Card: '#7c3aed',
  Other: '#f59e0b'
};

const TIME_SLOTS = [
  { time: '09:30', label: '09:30 AM', period: 'Morning' },
  { time: '10:00', label: '10:00 AM', period: 'Morning' },
  { time: '10:30', label: '10:30 AM', period: 'Morning' },
  { time: '11:00', label: '11:00 AM', period: 'Morning' },
  { time: '11:30', label: '11:30 AM', period: 'Morning' },
  { time: '12:00', label: '12:00 PM', period: 'Morning' },
  { time: '12:30', label: '12:30 PM', period: 'Morning' },
  { time: '13:00', label: '01:00 PM', period: 'Morning' },
  { time: '16:00', label: '04:00 PM', period: 'Evening' },
  { time: '16:30', label: '04:30 PM', period: 'Evening' },
  { time: '17:00', label: '05:00 PM', period: 'Evening' },
  { time: '17:30', label: '05:30 PM', period: 'Evening' },
  { time: '18:00', label: '06:00 PM', period: 'Evening' },
  { time: '18:30', label: '06:30 PM', period: 'Evening' },
  { time: '19:00', label: '07:00 PM', period: 'Evening' },
  { time: '19:30', label: '07:30 PM', period: 'Evening' }
];

const ADULT_UPPER_TEETH = ['18','17','16','15','14','13','12','11','21','22','23','24','25','26','27','28'];
const ADULT_LOWER_TEETH = ['48','47','46','45','44','43','42','41','31','32','33','34','35','36','37','38'];
const CHILD_UPPER_TEETH = ['55','54','53','52','51','61','62','63','64','65'];
const CHILD_LOWER_TEETH = ['85','84','83','82','81','71','72','73','74','75'];

const RX_TEMPLATES = [
  {
    medicine: 'Tab. Amoxiclav 625mg',
    dosage: '1-0-1 (After food)',
    duration: '5 Days',
    instruction: 'Complete full course',
    allergyTags: ['penicillin', 'amoxicillin', 'amoxiclav']
  },
  {
    medicine: 'Tab. Ketorol-DT 10mg',
    dosage: '1 tab SOS (Severe pain)',
    duration: '3 Days',
    instruction: 'Dissolve in water after meals',
    allergyTags: ['nsaid', 'nsaids', 'ibuprofen', 'ketorol', 'aspirin']
  },
  {
    medicine: 'Tab. Paracetamol 650mg',
    dosage: '1-0-1 (After food)',
    duration: '3 Days',
    instruction: 'Safe for pain / fever',
    allergyTags: ['paracetamol']
  },
  {
    medicine: 'Tab. Pantop-40 (Pantoprazole)',
    dosage: '1-0-0 (Before breakfast)',
    duration: '5 Days',
    instruction: 'Take 30 mins before food',
    allergyTags: []
  },
  {
    medicine: 'Hexidine Mouthwash (Chlorhexidine 0.2%)',
    dosage: '10 ml twice daily',
    duration: '7 Days',
    instruction: 'Swish for 30 sec, do not swallow',
    allergyTags: []
  },
  {
    medicine: 'Tab. Azithromycin 500mg',
    dosage: '1-0-0 (Once daily)',
    duration: '3 Days',
    instruction: 'Alternative for penicillin allergy',
    allergyTags: ['azithromycin', 'macrolide']
  }
];

function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getOffsetISO(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatISODateLabel(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function formatNowTimestamp() {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })}`;
}

function formatSlotLabel(time24) {
  const found = TIME_SLOTS.find((s) => s.time === time24);
  if (found) return found.label;
  return time24 || '';
}

function computeInvoiceSummary(invoice, allPayments) {
  const subtotal = (invoice.items || []).reduce(
    (sum, it) => sum + Number(it.qty || 1) * Number(it.unitPrice || 0),
    0
  );
  const discount = Math.min(subtotal, Math.max(0, Number(invoice.discount || 0)));
  const taxable = subtotal - discount;
  const gstRate = Number(invoice.gstRate || 0);
  const gstAmount = Number(((taxable * gstRate) / 100).toFixed(2));
  const netTotal = Number((taxable + gstAmount).toFixed(2));

  const relatedPayments = (allPayments || []).filter((p) => p.invoiceId === invoice.id);
  const validPayments = relatedPayments.filter((p) => !p.voided);
  const paidAmount = validPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const balanceDue = Math.max(0, Number((netTotal - paidAmount).toFixed(2)));
  const status = balanceDue <= 0 ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Unpaid';

  return {
    subtotal,
    discount,
    gstRate,
    gstAmount,
    netTotal,
    paidAmount,
    balanceDue,
    status,
    relatedPayments
  };
}

function checkAllergyConflict(patient, medicineName) {
  if (!patient || !medicineName) return null;
  const allergies = (patient.drugAllergies || []).map((a) => a.toLowerCase());
  if (allergies.length === 0) return null;
  const med = medicineName.toLowerCase();

  for (const allergy of allergies) {
    if (med.includes(allergy)) return allergy;
    if (allergy.includes('penicillin') && (med.includes('amox') || med.includes('augmentin') || med.includes('ampicillin'))) {
      return 'Penicillin';
    }
    if (allergy.includes('nsaid') && (med.includes('ketorol') || med.includes('ibuprofen') || med.includes('diclo') || med.includes('aceclo') || med.includes('zerodol'))) {
      return 'NSAIDs';
    }
  }
  return null;
}

/**
 * Custom Alaka Multi-Speciality Dental Home tooth-and-home logo SVG
 * (falls back gracefully or renders uploaded custom logo image if set).
 */
function ClinicLogo({ logoDataUrl, className = 'w-10 h-10' }) {
  if (logoDataUrl) {
    return (
      <img
        src={logoDataUrl}
        alt="Alaka Multi-Speciality Dental Home Logo"
        className={`${className} object-contain rounded-xl bg-white p-0.5`}
      />
    );
  }
  return (
    <svg
      viewBox="0 0 120 120"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Alaka Multi-Speciality Dental Home Logo"
    >
      <defs>
        <linearGradient id="alakaToothStroke" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="50%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id="alakaHomeFill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#bae6fd" />
          <stop offset="55%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      {/* Upper tooth crown outline */}
      <path
        d="M32 58 C22 44 20 26 30 17 C39 10 51 15 60 21 C69 15 81 10 90 17 C100 26 98 44 88 58"
        fill="#ffffff"
        stroke="url(#alakaToothStroke)"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle crown groove */}
      <path
        d="M52 21 C58 24 66 25 74 22"
        fill="none"
        stroke="#38bdf8"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* House + lower tooth roots filled body */}
      <path
        d="M33 64 L60 44 L87 64 L84 85 C82 99 75 106 69 104 C64 102 63 91 60 91 C57 91 56 102 51 104 C45 106 38 99 36 85 Z"
        fill="url(#alakaHomeFill)"
        stroke="url(#alakaToothStroke)"
        strokeWidth="6"
        strokeLinejoin="round"
      />
      {/* Chimney */}
      <rect x="75" y="42" width="8.5" height="14" rx="2" fill="url(#alakaToothStroke)" />
      {/* House roof eaves */}
      <path
        d="M22 68 L60 40 L98 68"
        fill="none"
        stroke="url(#alakaToothStroke)"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Smiling curve */}
      <path
        d="M46 70 Q60 82 74 70"
        fill="none"
        stroke="#1e40af"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path d="M44 71 Q46 68 48 69" fill="none" stroke="#1e40af" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M76 71 Q74 68 72 69" fill="none" stroke="#1e40af" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Generates standalone A4/A5 print-ready HTML for receipts and prescriptions.
 */
function buildStandalonePrintHTML(title, innerHTML) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 24px;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.5;
    }
    .sheet { max-width: 760px; margin: 0 auto; }
    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f766e;
      padding-bottom: 14px;
      margin-bottom: 16px;
      gap: 16px;
    }
    .clinic-title { font-size: 20px; font-weight: 800; color: #134e4a; margin: 0 0 2px; }
    .sub-line { margin: 2px 0; color: #475569; font-size: 11px; }
    .doc-meta { text-align: right; }
    .doc-id { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; font-weight: 800; color: #0f172a; margin: 0; }
    .patient-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 14px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      gap: 12px;
    }
    .allergy-tag { color: #b91c1c; font-weight: 800; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; }
    th {
      text-align: left;
      font-size: 10px;
      text-transform: uppercase;
      color: #64748b;
      border-bottom: 1.5px solid #cbd5e1;
      padding: 8px 6px;
    }
    td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; }
    .text-right { text-align: right; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .totals-box {
      margin-top: 12px;
      border-top: 1.5px solid #cbd5e1;
      padding-top: 10px;
      text-align: right;
    }
    .totals-box p { margin: 3px 0; }
    .net-total { font-size: 14px; font-weight: 800; color: #0f172a; }
    .paid-text { color: #047857; font-weight: 700; }
    .due-text { color: #b45309; font-weight: 800; }
    .rx-symbol { font-family: Georgia, serif; font-size: 20px; font-weight: 800; color: #134e4a; margin: 12px 0 8px; }
    .rx-item { border-left: 3px solid #0d9488; padding: 4px 0 4px 10px; margin-bottom: 8px; }
    .footer-row {
      margin-top: 36px;
      padding-top: 12px;
      border-top: 1px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .sig-line { width: 170px; border-bottom: 1px solid #64748b; margin-bottom: 4px; }
    @page { size: A4; margin: 14mm; }
  </style>
</head>
<body>
  <div class="sheet">${innerHTML}</div>
</body>
</html>`;
}

/**
 * Prints a receipt/Rx reliably across desktop browsers and embedded previews
 * using an isolated hidden iframe first, then popup window, then window.print().
 */
function triggerClinicPrint(elementId, docTitle) {
  const el = document.getElementById(elementId);
  if (!el) return false;
  const html = buildStandalonePrintHTML(docTitle, el.innerHTML);

  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (frameDoc) {
      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          window.print();
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
          }, 1000);
        }
      }, 250);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const win = window.open('', '_blank', 'width=820,height=900');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 300);
      return true;
    }
  } catch {
    // Final fallback
  }

  window.print();
  return true;
}

/**
 * Downloads a standalone printable HTML receipt/Rx file (works in any sandbox).
 */
function downloadPrintableSheet(elementId, filename, docTitle) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const html = buildStandalonePrintHTML(docTitle, el.innerHTML);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// INITIAL REALISTIC CLINIC DATABASE
// ============================================================================

function createInitialClinicDB() {
  const today = getTodayISO();
  const yesterday = getOffsetISO(-1);
  const twoDaysAgo = getOffsetISO(-2);
  const fourDaysAgo = getOffsetISO(-4);
  const fiveDaysAgo = getOffsetISO(-5);

  return {
    settings: {
      clinicName: 'Alaka Multi-Speciality Dental Home',
      tagline: 'Smarter Clinic. Better Care.',
      doctorName: 'Dr. Rituraj Barman',
      qualification: 'BDS, Reg. Dental Surgeon (IDA)',
      regNumber: 'ADC/REG/2016/4082',
      phone: '9864011223',
      address: '1st Floor, Barman Chambers, GS Road, Guwahati, Assam - 781005',
      invoiceFooterNote:
        'Valid payments are acknowledged digitally. Please bring previous prescriptions on follow-up.',
      appointmentLengthMins: 30,
      staffCanRecordPayments: true,
      staffCanViewPatientBalance: true,
      gstEnabled: false,
      gstRate: 0,
      logoDataUrl: '',
      lastBackupAt: null
    },
    users: [
      {
        id: 'USR-01',
        name: 'Dr. Rituraj Barman',
        designation: 'Clinic Owner & Chief Dental Surgeon',
        phone: '9864011223',
        email: 'rituraj@barmandental.in',
        password: 'owner123',
        role: 'OWNER',
        active: true
      },
      {
        id: 'USR-02',
        name: 'Hritwik Barman',
        designation: 'Clinic Operations & Desk',
        phone: '9864055667',
        email: 'hritwik@alakadental.in',
        password: 'staff123',
        role: 'STAFF',
        active: true
      },
      {
        id: 'USR-03',
        name: 'Rani Barman',
        designation: 'Front-Desk Receptionist',
        phone: '9864088990',
        email: 'rani@alakadental.in',
        password: 'staff123',
        role: 'STAFF',
        active: true
      },
      {
        id: 'USR-04',
        name: 'Pahi Barman',
        designation: 'Dental Assistant',
        phone: '9864077881',
        email: 'pahi@alakadental.in',
        password: 'staff123',
        role: 'STAFF',
        active: true
      },
      {
        id: 'USR-05',
        name: 'Bikash Barman',
        designation: 'Dental Chair Assistant',
        phone: '9864066552',
        email: 'bikash@alakadental.in',
        password: 'staff123',
        role: 'STAFF',
        active: true
      }
    ],
    treatmentCatalog: [
      { id: 'TRT-01', name: 'Dental Consultation & Checkup', category: 'Diagnostic', defaultFee: 300 },
      { id: 'TRT-02', name: 'Digital Dental X-Ray (RVG)', category: 'Diagnostic', defaultFee: 300 },
      { id: 'TRT-03', name: 'Ultrasonic Scaling & Polishing', category: 'Preventive', defaultFee: 1200 },
      { id: 'TRT-04', name: 'Composite Light-Cure Filling', category: 'Restorative', defaultFee: 1500 },
      { id: 'TRT-05', name: 'GIC Tooth Restoration', category: 'Restorative', defaultFee: 900 },
      { id: 'TRT-06', name: 'Root Canal Treatment (RCT) - Anterior/Premolar', category: 'Endodontics', defaultFee: 3500 },
      { id: 'TRT-07', name: 'Root Canal Treatment (RCT) - Molar', category: 'Endodontics', defaultFee: 4500 },
      { id: 'TRT-08', name: 'PFM Dental Crown (Per Unit)', category: 'Prosthodontics', defaultFee: 3500 },
      { id: 'TRT-09', name: 'Zirconia Crown (Per Unit)', category: 'Prosthodontics', defaultFee: 8000 },
      { id: 'TRT-10', name: 'Simple Tooth Extraction', category: 'Oral Surgery', defaultFee: 800 },
      { id: 'TRT-11', name: 'Surgical / Wisdom Tooth Extraction', category: 'Oral Surgery', defaultFee: 3000 },
      { id: 'TRT-12', name: 'Pediatric Pit & Fissure Sealant', category: 'Pediatric', defaultFee: 800 }
    ],
    patients: [
      {
        id: 'PAT0001',
        name: 'Ramesh Kalita',
        phone: '9864122334',
        age: 48,
        gender: 'Male',
        bloodGroup: 'B+',
        address: 'Zoo Road Tiniali, Guwahati',
        medicalConditions: ['Type 2 Diabetes', 'Hypertension (BP)'],
        drugAllergies: ['Penicillin'],
        notes: 'Check random blood sugar before invasive procedures.',
        dpdpConsent: true,
        registeredAt: formatISODateLabel(fiveDaysAgo)
      },
      {
        id: 'PAT0002',
        name: 'Sunita Kalita',
        phone: '9864122334',
        age: 43,
        gender: 'Female',
        bloodGroup: 'O+',
        address: 'Zoo Road Tiniali, Guwahati',
        medicalConditions: [],
        drugAllergies: [],
        notes: 'Shares family mobile number with Ramesh Kalita (PAT0001).',
        dpdpConsent: true,
        registeredAt: formatISODateLabel(fourDaysAgo)
      },
      {
        id: 'PAT0003',
        name: 'Bikash Sharma',
        phone: '9864334455',
        age: 31,
        gender: 'Male',
        bloodGroup: 'A+',
        address: 'Six Mile, Guwahati',
        medicalConditions: [],
        drugAllergies: [],
        notes: 'Prefers morning slots before office.',
        dpdpConsent: true,
        registeredAt: formatISODateLabel(fiveDaysAgo)
      },
      {
        id: 'PAT0004',
        name: 'Meenakshi Gogoi',
        phone: '9864778899',
        age: 62,
        gender: 'Female',
        bloodGroup: 'AB+',
        address: 'Uzan Bazar, Guwahati',
        medicalConditions: ['On Blood Thinners (Aspirin)', 'Hypertension (BP)'],
        drugAllergies: ['NSAIDs'],
        notes: 'Requires cardiologist clearance before any extraction.',
        dpdpConsent: true,
        registeredAt: formatISODateLabel(yesterday)
      },
      {
        id: 'PAT0005',
        name: 'Aarav Saikia',
        phone: '9864556677',
        age: 9,
        gender: 'Male',
        bloodGroup: 'O+',
        address: 'Beltola Survey, Guwahati',
        medicalConditions: [],
        drugAllergies: [],
        notes: 'Pediatric patient — accompanied by mother.',
        dpdpConsent: true,
        registeredAt: formatISODateLabel(fourDaysAgo)
      }
    ],
    appointments: [
      {
        id: 'APT-501',
        patientId: 'PAT0003',
        date: today,
        time: '09:30',
        reason: 'Ultrasonic Scaling & Polishing',
        status: 'Completed',
        notes: 'Completed on time.'
      },
      {
        id: 'APT-502',
        patientId: 'PAT0001',
        date: today,
        time: '10:30',
        reason: 'Molar RCT — Sitting 2 (BMP & Dressing)',
        status: 'Arrived',
        notes: 'Patient arrived with FBS report.'
      },
      {
        id: 'APT-503',
        patientId: 'PAT0004',
        date: today,
        time: '11:30',
        reason: 'Cardiologist Clearance Review (#36)',
        status: 'Scheduled',
        notes: 'Check BP prior to seating.'
      },
      {
        id: 'APT-504',
        patientId: 'PAT0005',
        date: today,
        time: '16:30',
        reason: 'Pediatric Checkup & Fluoride Varnish',
        status: 'Scheduled',
        notes: 'Evening school-after slot.'
      }
    ],
    queue: [
      {
        id: 'Q-801',
        date: today,
        token: 'T-01',
        patientId: 'PAT0003',
        appointmentId: 'APT-501',
        source: 'Appointment',
        status: 'Completed',
        notes: 'Scaling completed'
      },
      {
        id: 'Q-802',
        date: today,
        token: 'T-02',
        patientId: 'PAT0001',
        appointmentId: 'APT-502',
        source: 'Appointment',
        status: 'In Consultation',
        notes: 'RCT Sitting 2 on Dental Chair'
      },
      {
        id: 'Q-803',
        date: today,
        token: 'T-03',
        patientId: 'PAT0002',
        appointmentId: null,
        source: 'Walk-In',
        status: 'Waiting',
        notes: 'Sensitivity check on #26 filling'
      }
    ],
    visits: [
      {
        id: 'VIS-1004',
        patientId: 'PAT0003',
        visitDate: today,
        chiefComplaint: 'Staining and mild gum bleeding while brushing',
        toothNumbers: ['Full Mouth'],
        diagnosis: 'Generalized supragingival calculus & mild gingivitis',
        procedures: [
          { catalogId: 'TRT-03', name: 'Ultrasonic Scaling & Polishing', tooth: 'Full Mouth', fee: 1200 }
        ],
        sittingPlan: null,
        clinicalNotes: 'Full mouth scaling done. Oral hygiene instructions reinforced.',
        staffNotes: [],
        prescriptions: [
          {
            medicine: 'Hexidine Mouthwash (Chlorhexidine 0.2%)',
            dosage: '10 ml twice daily',
            duration: '7 Days',
            instruction: 'Swish for 30 sec after brushing'
          }
        ],
        followUpDate: getOffsetISO(180),
        createdBy: 'Dr. Rituraj Barman',
        revisions: []
      },
      {
        id: 'VIS-1003',
        patientId: 'PAT0004',
        visitDate: yesterday,
        chiefComplaint: 'Mobile lower left molar with dull ache',
        toothNumbers: ['36'],
        diagnosis: 'Grade III mobility #36 — advised extraction post cardiac clearance',
        procedures: [
          { catalogId: 'TRT-01', name: 'Dental Consultation & Checkup', tooth: '36', fee: 300 },
          { catalogId: 'TRT-02', name: 'Digital Dental X-Ray (RVG)', tooth: '36', fee: 300 }
        ],
        sittingPlan: null,
        clinicalNotes: 'Patient on Aspirin & allergic to NSAIDs. Prescribed Paracetamol only.',
        staffNotes: [
          {
            text: 'Reminded daughter to bring cardiologist fitness note tomorrow.',
            addedBy: 'Rani Barman',
            addedAt: `${formatISODateLabel(yesterday)}, 04:45 PM`
          }
        ],
        prescriptions: [
          {
            medicine: 'Tab. Paracetamol 650mg',
            dosage: '1-0-1 (After food)',
            duration: '3 Days',
            instruction: 'Safe alternative — avoid NSAIDs'
          }
        ],
        followUpDate: today,
        createdBy: 'Dr. Rituraj Barman',
        revisions: []
      },
      {
        id: 'VIS-1001',
        patientId: 'PAT0001',
        visitDate: twoDaysAgo,
        chiefComplaint: 'Throbbing night pain in lower right back tooth',
        toothNumbers: ['46'],
        diagnosis: 'Acute irreversible pulpitis #46',
        procedures: [
          { catalogId: 'TRT-02', name: 'Digital Dental X-Ray (RVG)', tooth: '46', fee: 300 },
          { catalogId: 'TRT-07', name: 'Root Canal Treatment (RCT) - Molar', tooth: '46', fee: 4500 }
        ],
        sittingPlan: {
          label: 'Molar RCT #46',
          current: 1,
          total: 3,
          status: 'In Progress'
        },
        clinicalNotes: 'Access opening & pulpectomy done under LA without adrenaline. Penicillin allergic.',
        staffNotes: [],
        prescriptions: [
          {
            medicine: 'Tab. Azithromycin 500mg',
            dosage: '1-0-0 (Once daily)',
            duration: '3 Days',
            instruction: 'Penicillin-safe antibiotic'
          },
          {
            medicine: 'Tab. Paracetamol 650mg',
            dosage: '1-0-1 (After food)',
            duration: '3 Days',
            instruction: 'For post-op comfort'
          }
        ],
        followUpDate: today,
        createdBy: 'Dr. Rituraj Barman',
        revisions: []
      }
    ],
    invoices: [
      {
        id: 'INV-2004',
        patientId: 'PAT0003',
        visitId: 'VIS-1004',
        invoiceDate: today,
        createdBy: 'Rani Barman',
        items: [
          {
            id: 'ITM-401',
            catalogId: 'TRT-03',
            description: 'Ultrasonic Scaling & Polishing',
            tooth: 'Full Mouth',
            qty: 1,
            unitPrice: 1200
          }
        ],
        discount: 0,
        discountReason: '',
        gstRate: 0,
        notes: 'Settled at reception.'
      },
      {
        id: 'INV-2003',
        patientId: 'PAT0004',
        visitId: 'VIS-1003',
        invoiceDate: yesterday,
        createdBy: 'Hritwik Barman',
        items: [
          {
            id: 'ITM-301',
            catalogId: 'TRT-01',
            description: 'Dental Consultation & Checkup',
            tooth: '36',
            qty: 1,
            unitPrice: 300
          },
          {
            id: 'ITM-302',
            catalogId: 'TRT-02',
            description: 'Digital Dental X-Ray (RVG)',
            tooth: '36',
            qty: 1,
            unitPrice: 300
          }
        ],
        discount: 0,
        discountReason: '',
        gstRate: 0,
        notes: 'Patient to settle at next review.'
      },
      {
        id: 'INV-2001',
        patientId: 'PAT0001',
        visitId: 'VIS-1001',
        invoiceDate: twoDaysAgo,
        createdBy: 'Rani Barman',
        items: [
          {
            id: 'ITM-101',
            catalogId: 'TRT-02',
            description: 'Digital Dental X-Ray (RVG)',
            tooth: '46',
            qty: 1,
            unitPrice: 300
          },
          {
            id: 'ITM-102',
            catalogId: 'TRT-07',
            description: 'Root Canal Treatment (RCT) - Molar',
            tooth: '46',
            qty: 1,
            unitPrice: 4500
          }
        ],
        discount: 0,
        discountReason: '',
        gstRate: 0,
        notes: '3-sitting Molar RCT package (#46). Balance payable across remaining sittings.'
      },
      {
        id: 'INV-2000',
        patientId: 'PAT0005',
        visitId: null,
        invoiceDate: fourDaysAgo,
        createdBy: 'Pahi Barman',
        items: [
          {
            id: 'ITM-091',
            catalogId: 'TRT-01',
            description: 'Dental Consultation & Checkup',
            tooth: '85',
            qty: 1,
            unitPrice: 300
          },
          {
            id: 'ITM-092',
            catalogId: 'TRT-12',
            description: 'Pediatric Pit & Fissure Sealant',
            tooth: '84',
            qty: 1,
            unitPrice: 800
          }
        ],
        discount: 0,
        discountReason: '',
        gstRate: 0,
        notes: 'Pediatric preventive care.'
      }
    ],
    payments: [
      {
        id: 'PAY-3004',
        invoiceId: 'INV-2004',
        patientId: 'PAT0003',
        paymentDate: today,
        recordedAt: `${formatISODateLabel(today)}, 10:00 AM`,
        recordedBy: 'Rani Barman',
        amount: 1200,
        mode: 'Card',
        reference: 'POS #8814',
        note: 'Full payment',
        voided: false,
        voidReason: null,
        voidedBy: null
      },
      {
        id: 'PAY-3002',
        invoiceId: 'INV-2001',
        patientId: 'PAT0001',
        paymentDate: twoDaysAgo,
        recordedAt: `${formatISODateLabel(twoDaysAgo)}, 10:53 AM`,
        recordedBy: 'Hritwik Barman',
        amount: 2000,
        mode: 'Cash',
        reference: '',
        note: 'Accidental duplicate click',
        voided: true,
        voidReason: 'Duplicate entry — patient paid ₹2,000 via UPI (PAY-3001), no cash received.',
        voidedBy: 'Dr. Rituraj Barman'
      },
      {
        id: 'PAY-3001',
        invoiceId: 'INV-2001',
        patientId: 'PAT0001',
        paymentDate: twoDaysAgo,
        recordedAt: `${formatISODateLabel(twoDaysAgo)}, 10:52 AM`,
        recordedBy: 'Hritwik Barman',
        amount: 2000,
        mode: 'UPI',
        reference: 'GPay UTR #4345198201',
        note: 'RCT Sitting 1 advance',
        voided: false,
        voidReason: null,
        voidedBy: null
      },
      {
        id: 'PAY-3000',
        invoiceId: 'INV-2000',
        patientId: 'PAT0005',
        paymentDate: fourDaysAgo,
        recordedAt: `${formatISODateLabel(fourDaysAgo)}, 05:18 PM`,
        recordedBy: 'Pahi Barman',
        amount: 1100,
        mode: 'UPI',
        reference: 'PhonePe #7712904412',
        note: 'Settled in full',
        voided: false,
        voidReason: null,
        voidedBy: null
      }
    ],
    logs: [
      {
        id: 'LOG-1003',
        timestamp: `${formatISODateLabel(today)}, 10:00 AM`,
        actorName: 'Rani Barman',
        actorRole: 'STAFF',
        category: 'Payment',
        description: 'Recorded PAY-3004 of ₹1,200 (Card) against INV-2004 (Bikash Sharma).'
      },
      {
        id: 'LOG-1002',
        timestamp: `${formatISODateLabel(twoDaysAgo)}, 11:02 AM`,
        actorName: 'Dr. Rituraj Barman',
        actorRole: 'OWNER',
        category: 'Payment Void',
        description:
          'VOIDED PAY-3002 (₹2,000 Cash). Reason: Duplicate entry — patient paid via UPI (PAY-3001).'
      },
      {
        id: 'LOG-1001',
        timestamp: `${formatISODateLabel(twoDaysAgo)}, 10:50 AM`,
        actorName: 'Dr. Rituraj Barman',
        actorRole: 'OWNER',
        category: 'Visit',
        description: 'Recorded clinical visit VIS-1001 for Ramesh Kalita (PAT0001) — Molar RCT Sitting 1/3.'
      }
    ],
    nextPatientSeq: 6,
    nextAppointmentSeq: 505,
    nextQueueSeq: 804,
    nextVisitSeq: 1005,
    nextInvoiceSeq: 2005,
    nextPaymentSeq: 3005,
    nextUserSeq: 6,
    nextCatalogSeq: 13
  };
}

// ============================================================================
// MAIN APPLICATION
// ============================================================================

export default function App() {
  const [db, setDb] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.settings && Array.isArray(parsed.users) && Array.isArray(parsed.patients)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to clean seed
    }
    return createInitialClinicDB();
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore storage quota errors
    }
  }, [db]);

  const [currentUserId, setCurrentUserId] = useState(null);
   const [apiUser, setApiUser] = useState(null);

  useEffect(() => {
    ClinicAPI.me()
      .then((data) => {
        if (data?.user) setApiUser({ ...data.user, active: true });
      })
      .catch(() => {});
  }, []);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [selectedApptDate, setSelectedApptDate] = useState(getTodayISO());
  const [toast, setToast] = useState(null);

  // Modals
  const [patientModal, setPatientModal] = useState({ open: false, mode: 'create', patient: null, prefillPhone: '' });
  const [walkInModal, setWalkInModal] = useState({ open: false, patientId: '' });
  const [apptModal, setApptModal] = useState({ open: false, patientId: '', date: getTodayISO(), time: '10:00' });
  const [visitModal, setVisitModal] = useState({ open: false, mode: 'create', patientId: '', visit: null });
  const [invoiceModal, setInvoiceModal] = useState({ open: false, patientId: '', visitId: null });
  const [paymentModal, setPaymentModal] = useState({ open: false, invoiceId: null });
  const [voidModal, setVoidModal] = useState({ open: false, payment: null });
  const [printRxVisitId, setPrintRxVisitId] = useState(null);
  const [printInvoiceId, setPrintInvoiceId] = useState(null);

   const currentUser = useMemo(
    () => apiUser || (db.users || []).find((u) => u.id === currentUserId && u.active) || null,
    [apiUser, db.users, currentUserId]
  );

  const isOwner = currentUser?.role === 'OWNER';

  // Enforce strict Owner-only route protection if role switches
  useEffect(() => {
    if (!isOwner && ['revenue', 'employees', 'logs', 'settings'].includes(activeTab)) {
      setActiveTab('dashboard');
    }
  }, [isOwner, activeTab]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3200);
  };

  const makeLog = (category, description, actorOverride) => {
    const actor = actorOverride || currentUser || { name: 'System', role: 'SYSTEM' };
    return {
      id: `LOG-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`,
      timestamp: formatNowTimestamp(),
      actorName: actor.name,
      actorRole: actor.role,
      category,
      description
    };
  };

  // ==========================================================================
  // AUTH HANDLERS (PHONE OR EMAIL + PASSWORD)
  // ==========================================================================

   {const handleLogin = (identifierRaw, passwordRaw) => {
    const identifier = String(identifierRaw || '').trim();
    const password = String(passwordRaw || '');
    if (!identifier || !password) {
      return { ok: false, error: 'Please enter your phone number or email and password.' };
    }
    const isEmail = identifier.includes('@');
    const normalized = isEmail ? identifier.toLowerCase() : normalizePhone(identifier);

    const matched = (db.users || []).find((u) =>
      isEmail ? u.email.toLowerCase() === normalized : normalizePhone(u.phone) === normalized
    );

    if (!matched) {
      setDb((prev) => ({
        ...prev,
        logs: [
          makeLog('Auth', `Failed login attempt: no clinic account matches "${identifier}".`, {
            name: identifier,
            role: 'UNKNOWN'
          }),
          ...(prev.logs || [])
        ]
      }));
      return { ok: false, error: 'Invalid phone number/email or password.' };
    }

    if (!matched.active) {
      setDb((prev) => ({
        ...prev,
        logs: [
          makeLog('Auth', `Blocked login attempt for deactivated staff account ${matched.name} (${matched.id}).`, matched),
          ...(prev.logs || [])
        ]
      }));
      return {
        ok: false,
        error: 'This staff account has been deactivated. Please contact Dr. Rituraj Barman.'
      };
    }

    if (matched.password !== password) {
      setDb((prev) => ({
        ...prev,
        logs: [
          makeLog('Auth', `Failed login attempt (incorrect password) for ${matched.name}.`, matched),
          ...(prev.logs || [])
        ]
      }));
      return { ok: false, error: 'Invalid phone number/email or password.' };
    }

    setDb((prev) => ({
      ...prev,
      logs: [
        makeLog('Auth', `Signed in via ${isEmail ? 'email' : 'mobile number'}.`, matched),
        ...(prev.logs || [])
      ]
    }));
    setCurrentUserId(matched.id);
    setActiveTab('dashboard');
    showToast(`Welcome back, ${matched.name}`);
    return { ok: true };
  };

   const handleLogout = () => {
    setApiUser(null);
    ClinicAPI.logout().catch(() => {});
    if (currentUser) {
      setDb((prev) => ({
        ...prev,
        logs: [makeLog('Auth', 'Signed out of clinic workspace.', currentUser), ...(prev.logs || [])]
      }));
    }
    setCurrentUserId(null);
    setSelectedPatientId(null);
    setActiveTab('dashboard');
  };
  
  // ==========================================================================
  // PATIENT HANDLERS
  // ==========================================================================

  const handleSavePatient = (mode, payload) => {
    const cleanName = String(payload.name || '').trim();
    const cleanPhone = normalizePhone(payload.phone);
    if (!cleanName) return { ok: false, error: 'Patient full name is required.' };
    if (cleanPhone.length !== 10) {
      return { ok: false, error: 'Enter a valid 10-digit Indian mobile number.' };
    }

    if (mode === 'create') {
      const exactDup = (db.patients || []).find(
        (p) => normalizePhone(p.phone) === cleanPhone && p.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (exactDup) {
        return {
          ok: false,
          error: `Duplicate blocked: ${exactDup.name} (${exactDup.id}) is already registered with +91 ${cleanPhone}.`
        };
      }

      const seq = db.nextPatientSeq || (db.patients || []).length + 1;
      const newId = `PAT${String(seq).padStart(4, '0')}`;
      const newPatient = {
        id: newId,
        name: cleanName,
        phone: cleanPhone,
        age: payload.age ? Number(payload.age) : '',
        gender: payload.gender || 'Male',
        bloodGroup: payload.bloodGroup || '',
        address: String(payload.address || '').trim(),
        medicalConditions: payload.medicalConditions || [],
        drugAllergies: payload.drugAllergies || [],
        notes: String(payload.notes || '').trim(),
        dpdpConsent: Boolean(payload.dpdpConsent),
        registeredAt: formatISODateLabel(getTodayISO())
      };

      setDb((prev) => ({
        ...prev,
        nextPatientSeq: seq + 1,
        patients: [newPatient, ...(prev.patients || [])],
        logs: [
          makeLog('Patient', `Registered ${newPatient.name} (${newId}) with mobile +91 ${cleanPhone}.`),
          ...(prev.logs || [])
        ]
      }));
      setSelectedPatientId(newId);
      setActiveTab('patients');
      showToast(`Registered ${newPatient.name} (${newId})`);
      return { ok: true };
    } else {
      setDb((prev) => ({
        ...prev,
        patients: (prev.patients || []).map((p) =>
          p.id === payload.id
            ? {
                ...p,
                name: cleanName,
                phone: cleanPhone,
                age: payload.age ? Number(payload.age) : '',
                gender: payload.gender || 'Male',
                bloodGroup: payload.bloodGroup || '',
                address: String(payload.address || '').trim(),
                medicalConditions: payload.medicalConditions || [],
                drugAllergies: payload.drugAllergies || [],
                notes: String(payload.notes || '').trim(),
                dpdpConsent: Boolean(payload.dpdpConsent)
              }
            : p
        ),
        logs: [
          makeLog('Patient', `Updated profile & medical alerts for ${cleanName} (${payload.id}).`),
          ...(prev.logs || [])
        ]
      }));
      showToast(`Updated ${cleanName}`);
      return { ok: true };
    }
  };

  // ==========================================================================
  // APPOINTMENT & LIVE QUEUE HANDLERS
  // ==========================================================================

  const handleBookAppointment = (payload) => {
    const { patientId, date, time, reason, notes } = payload;
    if (!patientId || !date || !time) {
      return { ok: false, error: 'Patient, date, and 30-min time slot are required.' };
    }
    const conflict = (db.appointments || []).find(
      (a) => a.date === date && a.time === time && ['Scheduled', 'Arrived'].includes(a.status)
    );
    if (conflict) {
      return {
        ok: false,
        error: `Double-booking blocked: ${formatSlotLabel(time)} on ${date} is already booked (${conflict.id}).`
      };
    }

    const seq = db.nextAppointmentSeq || 505;
    const newId = `APT-${seq}`;
    const pt = (db.patients || []).find((p) => p.id === patientId);
    const newAppt = {
      id: newId,
      patientId,
      date,
      time,
      reason: String(reason || 'Dental Consultation').trim(),
      status: 'Scheduled',
      notes: String(notes || '').trim()
    };

    setDb((prev) => ({
      ...prev,
      nextAppointmentSeq: seq + 1,
      appointments: [...(prev.appointments || []), newAppt],
      logs: [
        makeLog(
          'Appointment',
          `Booked ${newId} for ${pt?.name || patientId} on ${date} at ${formatSlotLabel(time)}.`
        ),
        ...(prev.logs || [])
      ]
    }));
    showToast(`Booked ${formatSlotLabel(time)} for ${pt?.name || patientId}`);
    return { ok: true };
  };

  const handleUpdateAppointmentStatus = (apptId, nextStatus) => {
    const target = (db.appointments || []).find((a) => a.id === apptId);
    if (!target) return;
    const pt = (db.patients || []).find((p) => p.id === target.patientId);
    const today = getTodayISO();

    setDb((prev) => {
      let nextQueue = prev.queue || [];
      let nextQueueSeq = prev.nextQueueSeq || 804;
      let tokenInfo = '';

      if (nextStatus === 'Arrived') {
        const alreadyInQueue = nextQueue.some(
          (q) => q.date === today && q.patientId === target.patientId && ['Waiting', 'In Consultation'].includes(q.status)
        );
        if (!alreadyInQueue) {
          const todayCount = nextQueue.filter((q) => q.date === today).length;
          const tokenLabel = `T-${String(todayCount + 1).padStart(2, '0')}`;
          nextQueue = [
            ...nextQueue,
            {
              id: `Q-${nextQueueSeq}`,
              date: today,
              token: tokenLabel,
              patientId: target.patientId,
              appointmentId: target.id,
              source: 'Appointment',
              status: 'Waiting',
              notes: target.reason
            }
          ];
          nextQueueSeq += 1;
          tokenInfo = ` → Auto-issued Queue Token ${tokenLabel}`;
        }
      }

      return {
        ...prev,
        nextQueueSeq,
        queue: nextQueue,
        appointments: (prev.appointments || []).map((a) =>
          a.id === apptId ? { ...a, status: nextStatus } : a
        ),
        logs: [
          makeLog('Appointment', `Marked ${target.id} (${pt?.name || target.patientId}) as ${nextStatus}${tokenInfo}.`),
          ...(prev.logs || [])
        ]
      };
    });
    showToast(
      nextStatus === 'Arrived'
        ? `${pt?.name || 'Patient'} marked Arrived & added to Live Queue`
        : `Appointment ${apptId} marked ${nextStatus}`
    );
  };

  const handleAddWalkIn = (patientId, notes) => {
    if (!patientId) return { ok: false, error: 'Select a patient first.' };
    const today = getTodayISO();
    const active = (db.queue || []).find(
      (q) => q.date === today && q.patientId === patientId && ['Waiting', 'In Consultation'].includes(q.status)
    );
    if (active) {
      return { ok: false, error: `Patient already has an active token today (${active.token}).` };
    }

    const pt = (db.patients || []).find((p) => p.id === patientId);
    const todayCount = (db.queue || []).filter((q) => q.date === today).length;
    const tokenLabel = `T-${String(todayCount + 1).padStart(2, '0')}`;
    const qSeq = db.nextQueueSeq || 804;

    setDb((prev) => ({
      ...prev,
      nextQueueSeq: qSeq + 1,
      queue: [
        ...(prev.queue || []),
        {
          id: `Q-${qSeq}`,
          date: today,
          token: tokenLabel,
          patientId,
          appointmentId: null,
          source: 'Walk-In',
          status: 'Waiting',
          notes: String(notes || 'Walk-in consultation').trim()
        }
      ],
      logs: [
        makeLog('Queue', `Walk-in check-in for ${pt?.name || patientId} (${tokenLabel}).`),
        ...(prev.logs || [])
      ]
    }));
    showToast(`Issued Token ${tokenLabel} for ${pt?.name || patientId}`);
    return { ok: true };
  };

  const handleUpdateQueueStatus = (queueId, nextStatus) => {
    const target = (db.queue || []).find((q) => q.id === queueId);
    if (!target) return;
    const pt = (db.patients || []).find((p) => p.id === target.patientId);

    setDb((prev) => ({
      ...prev,
      queue: (prev.queue || []).map((q) => {
        if (q.id === queueId) return { ...q, status: nextStatus };
        // Single-doctor chair rule: moving someone In Consultation completes previous chair occupant
        if (nextStatus === 'In Consultation' && q.date === target.date && q.status === 'In Consultation') {
          return { ...q, status: 'Completed' };
        }
        return q;
      }),
      logs: [
        makeLog('Queue', `Updated ${target.token} (${pt?.name || target.patientId}) to ${nextStatus}.`),
        ...(prev.logs || [])
      ]
    }));
    showToast(`${target.token} → ${nextStatus}`);
  };

  // ==========================================================================
  // VISIT, REVISION & RX HANDLERS
  // ==========================================================================

  const handleSaveVisit = (mode, payload) => {
    if (!payload.patientId || !String(payload.chiefComplaint || '').trim()) {
      return { ok: false, error: 'Patient and Chief Complaint are required.' };
    }
    const pt = (db.patients || []).find((p) => p.id === payload.patientId);

    if (mode === 'create') {
      const vSeq = db.nextVisitSeq || 1005;
      const newId = `VIS-${vSeq}`;
      const newVisit = {
        id: newId,
        patientId: payload.patientId,
        visitDate: payload.visitDate || getTodayISO(),
        chiefComplaint: String(payload.chiefComplaint).trim(),
        toothNumbers: payload.toothNumbers || [],
        diagnosis: String(payload.diagnosis || '').trim(),
        procedures: payload.procedures || [],
        sittingPlan: payload.sittingPlan || null,
        clinicalNotes: String(payload.clinicalNotes || '').trim(),
        staffNotes: [],
        prescriptions: payload.prescriptions || [],
        followUpDate: payload.followUpDate || '',
        createdBy: currentUser.name,
        revisions: []
      };

      setDb((prev) => ({
        ...prev,
        nextVisitSeq: vSeq + 1,
        visits: [newVisit, ...(prev.visits || [])],
        logs: [
          makeLog('Visit', `Recorded clinical visit ${newId} for ${pt?.name || payload.patientId}.`),
          ...(prev.logs || [])
        ]
      }));
      showToast(`Saved visit ${newId}`);
      return { ok: true };
    } else {
      if (!isOwner) {
        return { ok: false, error: 'Only Dr. Rituraj Barman (Owner) can revise saved clinical visits.' };
      }
      const reason = String(payload.revisionReason || '').trim();
      if (reason.length < 4) {
        return { ok: false, error: 'A mandatory revision reason is required.' };
      }

      setDb((prev) => ({
        ...prev,
        visits: (prev.visits || []).map((v) => {
          if (v.id !== payload.id) return v;
          const snapshot = {
            revisionNumber: (v.revisions?.length || 0) + 1,
            editedAt: formatNowTimestamp(),
            editedBy: currentUser.name,
            reason,
            previousDiagnosis: v.diagnosis,
            previousComplaint: v.chiefComplaint
          };
          return {
            ...v,
            chiefComplaint: String(payload.chiefComplaint).trim(),
            toothNumbers: payload.toothNumbers || [],
            diagnosis: String(payload.diagnosis || '').trim(),
            procedures: payload.procedures || [],
            sittingPlan: payload.sittingPlan || null,
            clinicalNotes: String(payload.clinicalNotes || '').trim(),
            prescriptions: payload.prescriptions || [],
            followUpDate: payload.followUpDate || '',
            revisions: [snapshot, ...(v.revisions || [])]
          };
        }),
        logs: [
          makeLog('Visit Revision', `Revised ${payload.id} for ${pt?.name || payload.patientId}. Reason: ${reason}`),
          ...(prev.logs || [])
        ]
      }));
      showToast(`Revised ${payload.id} (snapshot archived)`);
      return { ok: true };
    }
  };

  const handleAddStaffNote = (visitId, noteText) => {
    const clean = String(noteText || '').trim();
    if (!clean) return;
    setDb((prev) => ({
      ...prev,
      visits: (prev.visits || []).map((v) =>
        v.id === visitId
          ? {
              ...v,
              staffNotes: [
                ...(v.staffNotes || []),
                { text: clean, addedBy: currentUser.name, addedAt: formatNowTimestamp() }
              ]
            }
          : v
      ),
      logs: [makeLog('Visit', `Appended staff note to ${visitId}.`), ...(prev.logs || [])]
    }));
    showToast(`Added note to ${visitId}`);
  };

  // ==========================================================================
  // BILLING, PAYMENT & OWNER VOID HANDLERS
  // ==========================================================================

  const handleCreateInvoice = (payload) => {
    if (!payload.patientId || !Array.isArray(payload.items) || payload.items.length === 0) {
      return { ok: false, error: 'Patient and at least one bill item are required.' };
    }
    const iSeq = db.nextInvoiceSeq || 2005;
    const newId = `INV-${iSeq}`;
    const pt = (db.patients || []).find((p) => p.id === payload.patientId);

    const newInvoice = {
      id: newId,
      patientId: payload.patientId,
      visitId: payload.visitId || null,
      invoiceDate: getTodayISO(),
      createdBy: currentUser.name,
      items: payload.items,
      discount: Math.max(0, Number(payload.discount || 0)),
      discountReason: String(payload.discountReason || '').trim(),
      gstRate: db.settings.gstEnabled ? Number(db.settings.gstRate || 0) : 0,
      notes: String(payload.notes || '').trim()
    };

    const summary = computeInvoiceSummary(newInvoice, []);
    setDb((prev) => ({
      ...prev,
      nextInvoiceSeq: iSeq + 1,
      invoices: [newInvoice, ...(prev.invoices || [])],
      logs: [
        makeLog('Billing', `Generated invoice ${newId} for ${pt?.name || payload.patientId} (${formatINR(summary.netTotal)}).`),
        ...(prev.logs || [])
      ]
    }));
    showToast(`Created ${newId}`);
    return { ok: true, invoiceId: newId };
  };

  const handleRecordPayment = (invoiceId, amountRaw, mode, reference, note) => {
    if (!isOwner && !db.settings.staffCanRecordPayments) {
      return { ok: false, error: 'Staff payment recording is currently disabled in Clinic Settings.' };
    }
    const inv = (db.invoices || []).find((i) => i.id === invoiceId);
    if (!inv) return { ok: false, error: 'Invoice not found.' };

    const summary = computeInvoiceSummary(inv, db.payments || []);
    const amount = Number(amountRaw);
    if (!(amount > 0)) return { ok: false, error: 'Enter a valid payment amount greater than ₹0.' };
    if (amount > summary.balanceDue + 0.01) {
      return { ok: false, error: `Amount exceeds remaining balance due (${formatINR(summary.balanceDue)}).` };
    }

    const pSeq = db.nextPaymentSeq || 3005;
    const newPayId = `PAY-${pSeq}`;
    const newPayment = {
      id: newPayId,
      invoiceId: inv.id,
      patientId: inv.patientId,
      paymentDate: getTodayISO(),
      recordedAt: formatNowTimestamp(),
      recordedBy: currentUser.name,
      amount,
      mode: mode || 'Cash',
      reference: String(reference || '').trim(),
      note: String(note || '').trim(),
      voided: false,
      voidReason: null,
      voidedBy: null
    };

    setDb((prev) => ({
      ...prev,
      nextPaymentSeq: pSeq + 1,
      payments: [newPayment, ...(prev.payments || [])],
      logs: [
        makeLog('Payment', `Recorded ${newPayId} of ${formatINR(amount)} (${newPayment.mode}) against ${inv.id}.`),
        ...(prev.logs || [])
      ]
    }));
    showToast(`Recorded ${newPayId} (${formatINR(amount)})`);
    return { ok: true };
  };

  const handleVoidPayment = (paymentId, reasonRaw) => {
    if (!isOwner) return { ok: false, error: 'Only Dr. Rituraj Barman (Owner) can void payments.' };
    const reason = String(reasonRaw || '').trim();
    if (reason.length < 5) {
      return { ok: false, error: 'Enter a clear void reason (at least 5 characters).' };
    }
    const target = (db.payments || []).find((p) => p.id === paymentId);
    if (!target || target.voided) return { ok: false, error: 'Payment not eligible for voiding.' };

    setDb((prev) => ({
      ...prev,
      payments: (prev.payments || []).map((p) =>
        p.id === paymentId
          ? { ...p, voided: true, voidReason: reason, voidedBy: currentUser.name }
          : p
      ),
      logs: [
        makeLog(
          'Payment Void',
          `VOIDED ${target.id} (${formatINR(target.amount)} ${target.mode}). Reason: ${reason}`
        ),
        ...(prev.logs || [])
      ]
    }));
    showToast(`Voided ${target.id} (preserved in ledger)`);
    return { ok: true };
  };

  // ==========================================================================
  // OWNER ADMIN HANDLERS (EMPLOYEES, SETTINGS, CATALOG, BACKUP)
  // ==========================================================================

  const handleSaveEmployee = (mode, payload) => {
    if (!isOwner) return { ok: false, error: 'Owner access required.' };
    const cleanName = String(payload.name || '').trim();
    const cleanPhone = normalizePhone(payload.phone);
    const cleanEmail = String(payload.email || '').trim().toLowerCase();

    if (!cleanName || cleanPhone.length !== 10 || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Full name, 10-digit phone, and valid email are required.' };
    }
    const conflict = (db.users || []).find(
      (u) =>
        (mode !== 'edit' || u.id !== payload.id) &&
        (normalizePhone(u.phone) === cleanPhone || u.email.toLowerCase() === cleanEmail)
    );
    if (conflict) {
      return { ok: false, error: `Phone or email already assigned to ${conflict.name}.` };
    }

    if (mode === 'create') {
      if (String(payload.password || '').length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      const seq = db.nextUserSeq || 5;
      const newId = `USR-${String(seq).padStart(2, '0')}`;
      setDb((prev) => ({
        ...prev,
        nextUserSeq: seq + 1,
        users: [
          ...(prev.users || []),
          {
            id: newId,
            name: cleanName,
            designation: String(payload.designation || 'Clinic Staff').trim(),
            phone: cleanPhone,
            email: cleanEmail,
            password: payload.password,
            role: 'STAFF',
            active: true
          }
        ],
        logs: [makeLog('Employee', `Added staff login for ${cleanName} (${newId}).`), ...(prev.logs || [])]
      }));
      showToast(`Added staff account for ${cleanName}`);
      return { ok: true };
    } else {
      setDb((prev) => ({
        ...prev,
        users: (prev.users || []).map((u) =>
          u.id === payload.id
            ? {
                ...u,
                name: cleanName,
                designation: String(payload.designation || 'Clinic Staff').trim(),
                phone: cleanPhone,
                email: cleanEmail
              }
            : u
        ),
        logs: [makeLog('Employee', `Updated employee details for ${cleanName} (${payload.id}).`), ...(prev.logs || [])]
      }));
      showToast(`Updated ${cleanName}`);
      return { ok: true };
    }
  };

  const handleToggleEmployeeActive = (userId) => {
    if (!isOwner) return;
    const target = (db.users || []).find((u) => u.id === userId);
    if (!target || target.role === 'OWNER') return;
    const nextActive = !target.active;
    setDb((prev) => ({
      ...prev,
      users: (prev.users || []).map((u) => (u.id === userId ? { ...u, active: nextActive } : u)),
      logs: [
        makeLog('Employee', `${nextActive ? 'Reactivated' : 'Deactivated'} ${target.name} (${target.id}).`),
        ...(prev.logs || [])
      ]
    }));
    showToast(`${target.name} is now ${nextActive ? 'Active' : 'Deactivated'}`);
  };

  const handleResetEmployeePassword = (userId, newPass) => {
    if (!isOwner) return { ok: false, error: 'Owner access required.' };
    if (String(newPass || '').length < 6) {
      return { ok: false, error: 'New password must be at least 6 characters.' };
    }
    const target = (db.users || []).find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Account not found.' };
    setDb((prev) => ({
      ...prev,
      users: (prev.users || []).map((u) => (u.id === userId ? { ...u, password: newPass } : u)),
      logs: [makeLog('Employee', `Reset login password for ${target.name} (${target.id}).`), ...(prev.logs || [])]
    }));
    showToast(`Password reset for ${target.name}`);
    return { ok: true };
  };

  const handleSaveSettings = (next) => {
    if (!isOwner) return { ok: false, error: 'Owner access required.' };
    const cleanPhone = normalizePhone(next.phone);
    if (!String(next.clinicName || '').trim() || cleanPhone.length !== 10) {
      return { ok: false, error: 'Clinic name and 10-digit clinic phone are required.' };
    }
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...next,
        phone: cleanPhone,
        gstRate: next.gstEnabled ? Number(next.gstRate || 0) : 0
      },
      logs: [makeLog('Settings', 'Updated clinic letterhead & staff permission rules.'), ...(prev.logs || [])]
    }));
    showToast('Saved clinic settings');
    return { ok: true };
  };

  const handleSaveCatalogItem = (mode, item) => {
    if (!isOwner) return { ok: false, error: 'Owner access required.' };
    const cleanName = String(item.name || '').trim();
    if (!cleanName) return { ok: false, error: 'Treatment name is required.' };
    if (mode === 'create') {
      const seq = db.nextCatalogSeq || 13;
      const id = `TRT-${String(seq).padStart(2, '0')}`;
      setDb((prev) => ({
        ...prev,
        nextCatalogSeq: seq + 1,
        treatmentCatalog: [
          ...(prev.treatmentCatalog || []),
          { id, name: cleanName, category: item.category || 'General', defaultFee: Math.max(0, Number(item.defaultFee || 0)) }
        ],
        logs: [makeLog('Settings', `Added "${cleanName}" (${formatINR(item.defaultFee)}) to price catalog.`), ...(prev.logs || [])]
      }));
      showToast(`Added ${cleanName}`);
      return { ok: true };
    } else {
      setDb((prev) => ({
        ...prev,
        treatmentCatalog: (prev.treatmentCatalog || []).map((c) =>
          c.id === item.id
            ? { ...c, name: cleanName, category: item.category || 'General', defaultFee: Math.max(0, Number(item.defaultFee || 0)) }
            : c
        ),
        logs: [makeLog('Settings', `Updated catalog fee for "${cleanName}" to ${formatINR(item.defaultFee)}.`), ...(prev.logs || [])]
      }));
      showToast(`Updated ${cleanName}`);
      return { ok: true };
    }
  };

  const handleDeleteCatalogItem = (id) => {
    if (!isOwner) return;
    setDb((prev) => ({
      ...prev,
      treatmentCatalog: (prev.treatmentCatalog || []).filter((c) => c.id !== id),
      logs: [makeLog('Settings', `Removed catalog item ${id}.`), ...(prev.logs || [])]
    }));
    showToast('Removed catalog item');
  };

  const handleExportBackup = () => {
    if (!isOwner) return;
    const stamp = formatNowTimestamp();
    const payload = { ...db, settings: { ...db.settings, lastBackupAt: stamp }, exportedAt: stamp };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alaka-dental-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastBackupAt: stamp },
      logs: [makeLog('Backup', `Downloaded clinic JSON backup (${getTodayISO()}).`), ...(prev.logs || [])]
    }));
    showToast('Downloaded clinic JSON backup');
  };

  const handleRestoreBackup = (parsed) => {
    if (!isOwner) return { ok: false, error: 'Owner access required.' };
    if (!parsed?.settings || !Array.isArray(parsed.users) || !Array.isArray(parsed.patients)) {
      return { ok: false, error: 'Invalid backup schema.' };
    }
    setDb({
      ...createInitialClinicDB(),
      ...parsed,
      logs: [makeLog('Backup', 'Restored clinic database from verified JSON backup.'), ...(parsed.logs || [])]
    });
    showToast('Restored clinic database');
    return { ok: true };
  };

  const handleResetDemo = () => {
    if (!isOwner) return;
    setDb(createInitialClinicDB());
    setCurrentUserId('USR-01');
    setSelectedPatientId(null);
    showToast('Reset sample clinic data');
  };

  // ==========================================================================
  // GLOBAL SEARCH RESULTS
  // ==========================================================================

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const digits = normalizePhone(q);
    return (db.patients || [])
      .filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (digits && normalizePhone(p.phone).includes(digits))
      )
      .slice(0, 6);
  }, [db.patients, globalSearch]);

  // ==========================================================================
  // LOGIN GATE
  // ==========================================================================

  if (!currentUser) {
   return (
    <LoginGate
      settings={db.settings}
      onLogin={handleLogin}
      onGoogleLogin={handleGoogleLogin}
    />
  );
  }

  const today = getTodayISO();
  const waitingCount = (db.queue || []).filter((q) => q.date === today && q.status === 'Waiting').length;
  const openBillsCount = (db.invoices || []).filter(
    (inv) => computeInvoiceSummary(inv, db.payments || []).balanceDue > 0
  ).length;

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'patients', label: 'Patients', icon: Users, badge: String((db.patients || []).length) },
    { id: 'appointments', label: 'Appointments', icon: Calendar },
    { id: 'queue', label: 'Live Queue', icon: ListOrdered, badge: waitingCount > 0 ? String(waitingCount) : null },
    { id: 'visits', label: 'Visits & Rx', icon: Stethoscope },
    { id: 'billing', label: 'Billing & Receipts', icon: Receipt, badge: openBillsCount > 0 ? String(openBillsCount) : null },
    ...(isOwner
      ? [
          { id: 'revenue', label: 'Revenue & Reports', icon: BarChart3, ownerOnly: true },
          { id: 'employees', label: 'Employees', icon: UserCog, ownerOnly: true },
          { id: 'logs', label: 'Activity Logs', icon: Activity, ownerOnly: true },
          { id: 'settings', label: 'Clinic Settings', icon: Settings, ownerOnly: true }
        ]
      : [])
  ];

  const openPatientProfile = (patientId) => {
    setSelectedPatientId(patientId);
    setActiveTab('patients');
    setGlobalSearch('');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col md:flex-row">
      {/* Print Styling */}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #clinic-print-sheet, #clinic-print-sheet * { visibility: visible; }
          #clinic-print-sheet { position: fixed; inset: 0; width: 100%; background: white; padding: 24px; box-shadow: none !important; border: none !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar (Clinical Teal) */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 h-screen w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="overflow-y-auto">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center shadow-xs shrink-0 p-1">
                <ClinicLogo logoDataUrl={db.settings.logoDataUrl} className="w-full h-full" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 truncate">
                  {db.settings.clinicName}
                </p>
                <p className="text-[10px] font-bold text-teal-700 truncate">
                  {db.settings.tagline}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    if (item.id === 'patients') setSelectedPatientId(null);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                    active
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-teal-50/70 hover:text-teal-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        active ? 'bg-white/20 text-white' : 'bg-teal-100 text-teal-900'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Logged-in Profile Card */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/70">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900 truncate">{currentUser.name}</p>
                <p className="text-[10px] text-slate-500 truncate">{currentUser.designation}</p>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 ${
                  isOwner ? 'bg-teal-700 text-white' : 'bg-sky-100 text-sky-900'
                }`}
              >
                {currentUser.role}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Persistent Search & Quick Action Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[220px] max-w-xl relative">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-xl bg-slate-100 text-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Fast patient search by phone, name, or PAT0001..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium focus:bg-white focus:border-teal-600 focus:outline-none"
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Instant Search Dropdown */}
              {globalSearch.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-50">
                  {searchResults.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                      {searchResults.map((p) => {
                        const hasAlert = (p.drugAllergies?.length || 0) > 0 || (p.medicalConditions?.length || 0) > 0;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => openPatientProfile(p.id)}
                            className="w-full px-4 py-2.5 text-left hover:bg-teal-50/70 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <p className="text-xs font-extrabold text-slate-900">
                                {p.name}{' '}
                                <span className="font-mono text-teal-700">({p.id})</span>
                              </p>
                              <p className="text-[11px] font-mono text-slate-500">
                                +91 {p.phone} • {p.age ? `${p.age}y` : ''} {p.gender}
                              </p>
                            </div>
                            {hasAlert && (
                              <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-extrabold">
                                Medical Alert
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-3.5 text-center space-y-2">
                      <p className="text-xs text-slate-500">
                        No patient matched &ldquo;{globalSearch}&rdquo;
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const digits = normalizePhone(globalSearch);
                          setPatientModal({
                            open: true,
                            mode: 'create',
                            patient: null,
                            prefillPhone: digits.length >= 6 ? digits : ''
                          });
                          setGlobalSearch('');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
                      >
                        + Register New Patient
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWalkInModal({ open: true, patientId: '' })}
              className="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-teal-700" />
              + Walk-In
            </button>
            <button
              type="button"
              onClick={() => setPatientModal({ open: true, mode: 'create', patient: null, prefillPhone: '' })}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              + New Patient
            </button>
          </div>
        </header>

        {/* Active View Body */}
        <main className="p-4 sm:p-6 max-w-7xl w-full mx-auto flex-1">
          {activeTab === 'dashboard' && (
            <DashboardView
              currentUser={currentUser}
              isOwner={isOwner}
              db={db}
              onNavigate={setActiveTab}
              onOpenPatient={openPatientProfile}
              onQuickRegister={() => setPatientModal({ open: true, mode: 'create', patient: null, prefillPhone: '' })}
              onQuickWalkIn={() => setWalkInModal({ open: true, patientId: '' })}
              onQuickBook={() => setApptModal({ open: true, patientId: '', date: today, time: '10:00' })}
              onQuickVisit={() => setVisitModal({ open: true, mode: 'create', patientId: '', visit: null })}
              onQuickInvoice={() => setInvoiceModal({ open: true, patientId: '', visitId: null })}
            />
          )}

          {activeTab === 'patients' && (
            <PatientsView
              patients={db.patients || []}
              visits={db.visits || []}
              appointments={db.appointments || []}
              invoices={db.invoices || []}
              payments={db.payments || []}
              selectedPatientId={selectedPatientId}
              isOwner={isOwner}
              settings={db.settings}
              onSelectPatient={setSelectedPatientId}
              onNewPatient={() => setPatientModal({ open: true, mode: 'create', patient: null, prefillPhone: '' })}
              onEditPatient={(pt) => setPatientModal({ open: true, mode: 'edit', patient: pt, prefillPhone: '' })}
              onBookAppt={(patientId) => setApptModal({ open: true, patientId, date: today, time: '10:00' })}
              onWalkIn={(patientId) => setWalkInModal({ open: true, patientId })}
              onRecordVisit={(patientId) => setVisitModal({ open: true, mode: 'create', patientId, visit: null })}
              onCreateInvoice={(patientId, visitId) => setInvoiceModal({ open: true, patientId, visitId })}
              onRecordPayment={(invoiceId) => setPaymentModal({ open: true, invoiceId })}
              onPrintRx={setPrintRxVisitId}
              onPrintInvoice={setPrintInvoiceId}
            />
          )}

          {activeTab === 'appointments' && (
            <AppointmentsView
              date={selectedApptDate}
              onChangeDate={setSelectedApptDate}
              appointments={db.appointments || []}
              patients={db.patients || []}
              onOpenBook={(time) => setApptModal({ open: true, patientId: '', date: selectedApptDate, time })}
              onUpdateStatus={handleUpdateAppointmentStatus}
              onOpenPatient={openPatientProfile}
            />
          )}

          {activeTab === 'queue' && (
            <LiveQueueView
              queue={(db.queue || []).filter((q) => q.date === today)}
              patients={db.patients || []}
              onAddWalkIn={() => setWalkInModal({ open: true, patientId: '' })}
              onUpdateStatus={handleUpdateQueueStatus}
              onOpenPatient={openPatientProfile}
              onRecordVisit={(patientId) => setVisitModal({ open: true, mode: 'create', patientId, visit: null })}
            />
          )}

          {activeTab === 'visits' && (
            <VisitsView
              visits={db.visits || []}
              patients={db.patients || []}
              invoices={db.invoices || []}
              isOwner={isOwner}
              onNewVisit={() => setVisitModal({ open: true, mode: 'create', patientId: '', visit: null })}
              onNewSitting={(visit) =>
                setVisitModal({
                  open: true,
                  mode: 'create',
                  patientId: visit.patientId,
                  visit: {
                    ...visit,
                    sittingPlan: visit.sittingPlan
                      ? {
                          ...visit.sittingPlan,
                          current: Math.min(visit.sittingPlan.total, visit.sittingPlan.current + 1)
                        }
                      : null
                  }
                })
              }
              onEditVisit={(visit) => setVisitModal({ open: true, mode: 'edit', patientId: visit.patientId, visit })}
              onAddStaffNote={handleAddStaffNote}
              onPrintRx={setPrintRxVisitId}
              onGenerateBill={(patientId, visitId) => setInvoiceModal({ open: true, patientId, visitId })}
              onOpenPatient={openPatientProfile}
            />
          )}

          {activeTab === 'billing' && (
            <BillingView
              invoices={db.invoices || []}
              payments={db.payments || []}
              patients={db.patients || []}
              isOwner={isOwner}
              settings={db.settings}
              onCreateInvoice={() => setInvoiceModal({ open: true, patientId: '', visitId: null })}
              onRecordPayment={(invoiceId) => setPaymentModal({ open: true, invoiceId })}
              onVoidPayment={(payment) => setVoidModal({ open: true, payment })}
              onPrintInvoice={setPrintInvoiceId}
              onOpenPatient={openPatientProfile}
            />
          )}

          {activeTab === 'revenue' && isOwner && (
            <RevenueReportsView
              invoices={db.invoices || []}
              payments={db.payments || []}
              patients={db.patients || []}
              visits={db.visits || []}
              onRecordPayment={(invoiceId) => setPaymentModal({ open: true, invoiceId })}
              onPrintInvoice={setPrintInvoiceId}
              onOpenPatient={openPatientProfile}
            />
          )}

          {activeTab === 'employees' && isOwner && (
            <EmployeesView
              users={db.users || []}
              currentUser={currentUser}
              onSaveEmployee={handleSaveEmployee}
              onToggleActive={handleToggleEmployeeActive}
              onResetPassword={handleResetEmployeePassword}
            />
          )}

          {activeTab === 'logs' && isOwner && <ActivityLogsView logs={db.logs || []} />}

          {activeTab === 'settings' && isOwner && (
            <ClinicSettingsView
              settings={db.settings}
              treatmentCatalog={db.treatmentCatalog || []}
              dbStats={{
                patients: (db.patients || []).length,
                visits: (db.visits || []).length,
                invoices: (db.invoices || []).length,
                payments: (db.payments || []).length
              }}
              onSaveSettings={handleSaveSettings}
              onSaveCatalogItem={handleSaveCatalogItem}
              onDeleteCatalogItem={handleDeleteCatalogItem}
              onExportBackup={handleExportBackup}
              onRestoreBackup={handleRestoreBackup}
              onResetDemo={handleResetDemo}
            />
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-400" />
          {toast}
        </div>
      )}

      {/* Modals */}
      {patientModal.open && (
        <PatientFormModal
          mode={patientModal.mode}
          patient={patientModal.patient}
          prefillPhone={patientModal.prefillPhone}
          existingPatients={db.patients || []}
          onClose={() => setPatientModal({ open: false, mode: 'create', patient: null, prefillPhone: '' })}
          onSave={handleSavePatient}
        />
      )}

      {walkInModal.open && (
        <WalkInModal
          patients={db.patients || []}
          initialPatientId={walkInModal.patientId}
          onClose={() => setWalkInModal({ open: false, patientId: '' })}
          onSubmit={handleAddWalkIn}
        />
      )}

      {apptModal.open && (
        <BookAppointmentModal
          patients={db.patients || []}
          appointments={db.appointments || []}
          initialPatientId={apptModal.patientId}
          initialDate={apptModal.date}
          initialTime={apptModal.time}
          onClose={() => setApptModal({ open: false, patientId: '', date: today, time: '10:00' })}
          onBook={handleBookAppointment}
        />
      )}

      {visitModal.open && (
        <VisitFormModal
          mode={visitModal.mode}
          patients={db.patients || []}
          catalog={db.treatmentCatalog || []}
          initialPatientId={visitModal.patientId}
          initialVisit={visitModal.visit}
          onClose={() => setVisitModal({ open: false, mode: 'create', patientId: '', visit: null })}
          onSave={handleSaveVisit}
        />
      )}

      {invoiceModal.open && (
        <CreateInvoiceModal
          patients={db.patients || []}
          visits={db.visits || []}
          catalog={db.treatmentCatalog || []}
          settings={db.settings}
          initialPatientId={invoiceModal.patientId}
          initialVisitId={invoiceModal.visitId}
          onClose={() => setInvoiceModal({ open: false, patientId: '', visitId: null })}
          onCreate={handleCreateInvoice}
        />
      )}

      {paymentModal.open && (
        <RecordPaymentModal
          invoice={(db.invoices || []).find((i) => i.id === paymentModal.invoiceId)}
          payments={db.payments || []}
          patients={db.patients || []}
          onClose={() => setPaymentModal({ open: false, invoiceId: null })}
          onSubmit={handleRecordPayment}
        />
      )}

      {voidModal.open && (
        <VoidPaymentModal
          payment={voidModal.payment}
          onClose={() => setVoidModal({ open: false, payment: null })}
          onConfirm={handleVoidPayment}
        />
      )}

      {printRxVisitId && (
        <PrintRxModal
          visit={(db.visits || []).find((v) => v.id === printRxVisitId)}
          patients={db.patients || []}
          settings={db.settings}
          onClose={() => setPrintRxVisitId(null)}
        />
      )}

      {printInvoiceId && (
        <PrintInvoiceModal
          invoice={(db.invoices || []).find((i) => i.id === printInvoiceId)}
          payments={db.payments || []}
          patients={db.patients || []}
          settings={db.settings}
          onClose={() => setPrintInvoiceId(null)}
        />
      )}
    </div>
  );
}

// ============================================================================
// LOGIN GATE (PHONE NUMBER OR EMAIL + PASSWORD)
// ============================================================================

 function LoginGate({ settings, onLogin, onGoogleLogin }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const res = onLogin(identifier, password);
    if (!res.ok) setError(res.error);
  };

  const quickFill = (id, pass) => {
    setIdentifier(id);
    setPassword(pass);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 via-white to-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="bg-teal-700 px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-13 h-13 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-sm shrink-0">
              <ClinicLogo logoDataUrl={settings.logoDataUrl} className="w-10 h-10" />
            </div>
            <div>
              <h1 className="text-base font-extrabold leading-tight">{settings.clinicName}</h1>
              <p className="text-xs text-teal-100 font-semibold">{settings.tagline}</p>
            </div>
          </div>
          <p className="text-[11px] text-teal-100 mt-3 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            Private Clinical Desk — Authorized Doctor &amp; Staff Only
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Mobile Number or Email
            </label>
            <input
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="e.g. 9864011223 or rituraj@barmandental.in"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:bg-white focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter clinic password"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:bg-white focus:border-teal-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow-xs cursor-pointer"
          >
            Sign In to Clinic Desk
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="px-3 text-[10px] font-bold uppercase text-slate-400">or</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <div className="flex justify-center">
            <GoogleLogin
              onSuccess={async (credResponse) => {
                setError('');
                const res = await onGoogleLogin(credResponse.credential);
                if (!res.ok) setError(res.error);
              }}
              onError={() => setError('Google Sign-In popup failed. Please try again.')}
              theme="outline"
              size="large"
              text="signin_with"
              shape="pill"
            />
          </div>

          {/* Quick Preview Account Switcher */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Quick Sign-In (Click to Fill)
            </p>
            <div className="grid grid-cols-1 gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => quickFill('9864011223', 'owner123')}
                className="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-left flex items-center justify-between cursor-pointer"
              >
                <span className="font-bold text-teal-950">Dr. Rituraj Barman (Owner)</span>
                <span className="font-mono text-teal-700">9864011223</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill('hritwik@alakadental.in', 'staff123')}
                className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-left flex items-center justify-between cursor-pointer"
              >
                <span className="font-bold text-sky-950">Hritwik Barman (Staff)</span>
                <span className="font-mono text-sky-700">9864055667</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill('rani@alakadental.in', 'staff123')}
                className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-left flex items-center justify-between cursor-pointer"
              >
                <span className="font-bold text-sky-950">Rani Barman (Staff)</span>
                <span className="font-mono text-sky-700">9864088990</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// DASHBOARD VIEW (STRICT OWNER VS STAFF SEPARATION)
// ============================================================================

function DashboardView({
  currentUser,
  isOwner,
  db,
  onNavigate,
  onOpenPatient,
  onQuickRegister,
  onQuickWalkIn,
  onQuickBook,
  onQuickVisit,
  onQuickInvoice
}) {
  const today = getTodayISO();
  const todayAppts = (db.appointments || []).filter((a) => a.date === today);
  const todayQueue = (db.queue || []).filter((q) => q.date === today);
  const inChair = todayQueue.find((q) => q.status === 'In Consultation');
  const waitingQueue = todayQueue.filter((q) => q.status === 'Waiting');

  const ownerFinance = useMemo(() => {
    if (!isOwner) return null;
    const validPayments = (db.payments || []).filter((p) => !p.voided);
    const todayRevenue = validPayments
      .filter((p) => p.paymentDate === today)
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const totalRevenue = validPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const pendingDues = (db.invoices || []).reduce(
      (s, inv) => s + computeInvoiceSummary(inv, db.payments || []).balanceDue,
      0
    );
    return { todayRevenue, totalRevenue, pendingDues };
  }, [isOwner, db.payments, db.invoices, today]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Good day, {currentUser.name}
          </h2>
          <p className="text-xs text-slate-500">
            {formatISODateLabel(today)} •{' '}
            {isOwner
              ? 'Full Owner Clinical & Financial Overview'
              : 'Front-Desk Operations View (Clinic revenue hidden)'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onQuickBook}
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            + Book Slot
          </button>
          <button
            type="button"
            onClick={onQuickVisit}
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            + Record Visit &amp; Rx
          </button>
          <button
            type="button"
            onClick={onQuickInvoice}
            className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
          >
            + New Bill
          </button>
        </div>
      </div>

      {/* Owner-Only Financial Banner (Strictly omitted for Staff) */}
      {isOwner && ownerFinance && (
        <div className="rounded-2xl bg-gradient-to-r from-teal-800 to-teal-700 p-5 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-teal-200">
                Today&apos;s Revenue (Payments)
              </p>
              <p className="text-2xl font-extrabold mt-0.5">
                {formatINR(ownerFinance.todayRevenue)}
              </p>
            </div>
            <div className="h-10 w-px bg-teal-500/50 hidden sm:block" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-teal-200">
                Total Collected
              </p>
              <p className="text-xl font-extrabold mt-0.5">
                {formatINR(ownerFinance.totalRevenue)}
              </p>
            </div>
            <div className="h-10 w-px bg-teal-500/50 hidden sm:block" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">
                Pending Patient Dues
              </p>
              <p className="text-xl font-extrabold text-amber-200 mt-0.5">
                {formatINR(ownerFinance.pendingDues)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('revenue')}
            className="px-4 py-2 rounded-xl bg-white text-teal-900 hover:bg-teal-50 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-teal-700" />
            Revenue &amp; Charts →
          </button>
        </div>
      )}

      {/* Operational KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          onClick={() => onNavigate('patients')}
          className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-teal-300 cursor-pointer shadow-xs"
        >
          <p className="text-[11px] font-bold text-slate-500">Registered Patients</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{(db.patients || []).length}</p>
        </div>
        <div
          onClick={() => onNavigate('appointments')}
          className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-teal-300 cursor-pointer shadow-xs"
        >
          <p className="text-[11px] font-bold text-slate-500">Today&apos;s Appointments</p>
          <p className="text-2xl font-extrabold text-teal-700 mt-1">{todayAppts.length}</p>
        </div>
        <div
          onClick={() => onNavigate('queue')}
          className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-teal-300 cursor-pointer shadow-xs"
        >
          <p className="text-[11px] font-bold text-slate-500">Waiting in Queue</p>
          <p className="text-2xl font-extrabold text-amber-600 mt-1">{waitingQueue.length}</p>
        </div>
        <div
          onClick={() => onNavigate('visits')}
          className="bg-white p-4 rounded-2xl border border-slate-200 hover:border-teal-300 cursor-pointer shadow-xs"
        >
          <p className="text-[11px] font-bold text-slate-500">Clinical Visits Logged</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{(db.visits || []).length}</p>
        </div>
      </div>

      {/* Live Dental Chair & Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Dental Chair &amp; Live Queue</h3>
            <button
              type="button"
              onClick={() => onNavigate('queue')}
              className="text-xs font-bold text-teal-700 hover:underline cursor-pointer"
            >
              Open Queue →
            </button>
          </div>

          {inChair ? (
            (() => {
              const pt = (db.patients || []).find((p) => p.id === inChair.patientId);
              return (
                <div className="p-3.5 rounded-2xl bg-teal-50 border border-teal-200 space-y-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-teal-700 text-white text-[10px] font-extrabold uppercase">
                    In Consultation • {inChair.token}
                  </span>
                  <p className="text-sm font-extrabold text-slate-900">
                    {pt?.name} <span className="font-mono text-xs text-teal-800">({pt?.id})</span>
                  </p>
                  <p className="text-xs text-slate-600">{inChair.notes}</p>
                  {(pt?.drugAllergies?.length > 0 || pt?.medicalConditions?.length > 0) && (
                    <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-[11px] font-bold text-red-800 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {[...(pt.drugAllergies || []).map((a) => `Allergy: ${a}`), ...(pt.medicalConditions || [])].join(' • ')}
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <p className="text-xs text-slate-400 italic py-2">Dental chair is currently free.</p>
          )}

          <div className="divide-y divide-slate-100">
            {waitingQueue.map((q) => {
              const pt = (db.patients || []).find((p) => p.id === q.patientId);
              return (
                <div key={q.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono font-extrabold text-teal-700 mr-2">{q.token}</span>
                    <button
                      type="button"
                      onClick={() => pt && onOpenPatient(pt.id)}
                      className="font-bold text-slate-900 hover:text-teal-700 cursor-pointer"
                    >
                      {pt?.name}
                    </button>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                    Waiting
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Today&apos;s Appointments ({todayAppts.length})</h3>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-bold text-teal-700 hover:underline cursor-pointer"
            >
              Manage Slots →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {todayAppts.map((a) => {
              const pt = (db.patients || []).find((p) => p.id === a.patientId);
              return (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-extrabold text-teal-800 w-16">
                      {formatSlotLabel(a.time)}
                    </span>
                    <div>
                      <button
                        type="button"
                        onClick={() => pt && onOpenPatient(pt.id)}
                        className="font-extrabold text-slate-900 hover:text-teal-700 cursor-pointer"
                      >
                        {pt?.name} ({a.patientId})
                      </button>
                      <p className="text-[11px] text-slate-500">{a.reason}</p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      a.status === 'Completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : a.status === 'Arrived'
                        ? 'bg-teal-100 text-teal-800'
                        : a.status === 'Cancelled'
                        ? 'bg-slate-100 text-slate-500'
                        : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    {a.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PATIENTS DIRECTORY & FULL PATIENT FILE (WITH RED MEDICAL ALERT BANNER)
// ============================================================================

function PatientsView({
  patients,
  visits,
  appointments,
  invoices,
  payments,
  selectedPatientId,
  isOwner,
  settings,
  onSelectPatient,
  onNewPatient,
  onEditPatient,
  onBookAppt,
  onWalkIn,
  onRecordVisit,
  onCreateInvoice,
  onRecordPayment,
  onPrintRx,
  onPrintInvoice
}) {
  const [filter, setFilter] = useState('');
  const [fileTab, setFileTab] = useState('visits');

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) || null;

  if (selectedPatient) {
    const family = patients.filter(
      (p) => p.id !== selectedPatient.id && normalizePhone(p.phone) === normalizePhone(selectedPatient.phone)
    );
    const ptVisits = visits.filter((v) => v.patientId === selectedPatient.id);
    const ptInvoices = invoices.filter((i) => i.patientId === selectedPatient.id);
    const ptAppts = appointments.filter((a) => a.patientId === selectedPatient.id);
    const totalUnpaid = ptInvoices.reduce(
      (s, inv) => s + computeInvoiceSummary(inv, payments).balanceDue,
      0
    );
    const canSeeBalance = isOwner || settings.staffCanViewPatientBalance;
    const hasAlerts =
      (selectedPatient.drugAllergies?.length || 0) > 0 ||
      (selectedPatient.medicalConditions?.length || 0) > 0;

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onSelectPatient(null)}
          className="text-xs font-bold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Patient Directory
        </button>

        {/* High-Visibility Red Medical Alert Banner */}
        {hasAlerts && (
          <div className="p-4 rounded-2xl bg-red-600 text-white shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-red-100">
                  Critical Clinical Alert — Check Before Anesthesia / Prescription
                </p>
                <p className="text-sm font-extrabold mt-0.5">
                  {[
                    ...(selectedPatient.drugAllergies || []).map((a) => `DRUG ALLERGY: ${a}`),
                    ...(selectedPatient.medicalConditions || [])
                  ].join('  •  ')}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Patient Identity Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-teal-100 text-teal-900 font-mono text-xs font-extrabold">
                {selectedPatient.id}
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">{selectedPatient.name}</h2>
              {selectedPatient.dpdpConsent && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                  DPDP Consent
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              <span className="font-mono font-bold text-slate-900">+91 {selectedPatient.phone}</span> •{' '}
              {selectedPatient.age ? `${selectedPatient.age} yrs` : 'Age —'} • {selectedPatient.gender}{' '}
              {selectedPatient.bloodGroup ? `• Blood: ${selectedPatient.bloodGroup}` : ''}
            </p>
            {selectedPatient.address && (
              <p className="text-xs text-slate-500">{selectedPatient.address}</p>
            )}
            {family.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-bold text-slate-500">Shared Family Phone:</span>
                {family.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onSelectPatient(f.id)}
                    className="px-2 py-0.5 rounded-lg bg-teal-50 text-teal-800 font-bold hover:bg-teal-100 cursor-pointer"
                  >
                    {f.name} ({f.id})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canSeeBalance && totalUnpaid > 0 && (
              <span className="px-3 py-2 rounded-xl bg-amber-100 text-amber-950 font-mono text-xs font-extrabold">
                Balance Due: {formatINR(totalUnpaid)}
              </span>
            )}
            <button
              type="button"
              onClick={() => onEditPatient(selectedPatient)}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={() => onWalkIn(selectedPatient.id)}
              className="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-bold cursor-pointer"
            >
              + Queue
            </button>
            <button
              type="button"
              onClick={() => onBookAppt(selectedPatient.id)}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            >
              + Book Slot
            </button>
            <button
              type="button"
              onClick={() => onRecordVisit(selectedPatient.id)}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
            >
              + Record Visit &amp; Rx
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex gap-2">
          {[
            { id: 'visits', label: `Visits & Rx (${ptVisits.length})` },
            { id: 'billing', label: `Billing (${ptInvoices.length})` },
            { id: 'appts', label: `Appointments (${ptAppts.length})` }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFileTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                fileTab === t.id ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {fileTab === 'visits' && (
          <div className="space-y-3">
            {ptVisits.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
                No visits recorded yet for {selectedPatient.name}.
              </div>
            ) : (
              ptVisits.map((v) => (
                <div key={v.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-teal-800">{v.id}</span>
                      <span className="text-slate-500">{formatISODateLabel(v.visitDate)}</span>
                      {v.sittingPlan && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                          {v.sittingPlan.label} • Sitting {v.sittingPlan.current}/{v.sittingPlan.total}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPrintRx(v.id)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-700 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" /> Print Rx
                      </button>
                      <button
                        type="button"
                        onClick={() => onCreateInvoice(selectedPatient.id, v.id)}
                        className="px-2.5 py-1 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                      >
                        + Bill Visit
                      </button>
                    </div>
                  </div>
                  <p className="font-bold text-slate-900">Complaint: {v.chiefComplaint}</p>
                  <p className="text-slate-600">Diagnosis: {v.diagnosis || '—'}</p>
                  {v.toothNumbers?.length > 0 && (
                    <p className="text-teal-800 font-bold">Teeth (FDI): {v.toothNumbers.join(', ')}</p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {fileTab === 'billing' && (
          <div className="space-y-3">
            {ptInvoices.length === 0 ? (
              <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
                No invoices generated yet.
              </div>
            ) : (
              ptInvoices.map((inv) => {
                const s = computeInvoiceSummary(inv, payments);
                return (
                  <div key={inv.id} className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-mono font-extrabold text-slate-900 mr-2">{inv.id}</span>
                      <span className="text-slate-500">{formatISODateLabel(inv.invoiceDate)}</span>
                      <p className="text-slate-600 mt-0.5">
                        {(inv.items || []).map((it) => it.description).join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-slate-900">{formatINR(s.netTotal)}</span>
                      {canSeeBalance && s.balanceDue > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-mono font-bold">
                          Due: {formatINR(s.balanceDue)}
                        </span>
                      )}
                      {s.balanceDue > 0 && (isOwner || settings.staffCanRecordPayments) && (
                        <button
                          type="button"
                          onClick={() => onRecordPayment(inv.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-teal-600 text-white font-bold cursor-pointer"
                        >
                          Record Payment
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPrintInvoice(inv.id)}
                        className="p-1.5 rounded-xl bg-slate-100 text-slate-700 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {fileTab === 'appts' && (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs">
            {ptAppts.length === 0 ? (
              <div className="p-8 text-center text-slate-400">No appointments booked yet.</div>
            ) : (
              ptAppts.map((a) => (
                <div key={a.id} className="p-3.5 flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-teal-800 mr-2">
                      {formatISODateLabel(a.date)} • {formatSlotLabel(a.time)}
                    </span>
                    <span className="text-slate-700">{a.reason}</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px]">
                    {a.status}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  const filtered = patients.filter((p) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      p.id.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      normalizePhone(p.phone).includes(normalizePhone(q))
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Patient Directory ({patients.length})</h2>
          <p className="text-xs text-slate-500">
            Permanent sequential IDs (PAT0001+), shared family phone support, and critical red medical alerts.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewPatient}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          + Register Patient
        </button>
      </div>

      <input
        type="text"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Filter patients by name, phone number, or PAT0001..."
        className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs focus:border-teal-600 focus:outline-none"
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((pt) => {
          const hasAlert = (pt.drugAllergies?.length || 0) > 0 || (pt.medicalConditions?.length || 0) > 0;
          return (
            <div
              key={pt.id}
              onClick={() => onSelectPatient(pt.id)}
              className="bg-white rounded-2xl border border-slate-200 hover:border-teal-400 p-4 shadow-xs cursor-pointer space-y-2 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-extrabold text-teal-700">{pt.id}</span>
                  <h3 className="text-sm font-extrabold text-slate-900">{pt.name}</h3>
                  <p className="text-xs font-mono text-slate-500">
                    +91 {pt.phone} • {pt.age ? `${pt.age}y` : ''} {pt.gender}
                  </p>
                </div>
                {hasAlert && (
                  <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-extrabold flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Alert
                  </span>
                )}
              </div>
              {hasAlert && (
                <p className="text-[11px] font-bold text-red-700 bg-red-50 px-2.5 py-1 rounded-lg">
                  {[...(pt.drugAllergies || []).map((a) => `Allergy: ${a}`), ...(pt.medicalConditions || [])].join(' • ')}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// APPOINTMENTS VIEW (30-MIN SINGLE-DOCTOR SLOTS + DOUBLE-BOOK GUARD)
// ============================================================================

function AppointmentsView({
  date,
  onChangeDate,
  appointments,
  patients,
  onOpenBook,
  onUpdateStatus,
  onOpenPatient
}) {
  const dayAppts = appointments.filter((a) => a.date === date);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Appointments &amp; 30-Min Slot Grid</h2>
          <p className="text-xs text-slate-500">
            Single-doctor calendar for Dr. Rituraj Barman. Marking Arrived automatically issues a Live Queue token.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && onChangeDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
          />
          <button
            type="button"
            onClick={() => onOpenBook('10:00')}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
          >
            + Book Slot
          </button>
        </div>
      </div>

      {/* Visual Slot Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <p className="text-xs font-bold text-slate-700">
          Click any open slot on {formatISODateLabel(date)} to book immediately:
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {TIME_SLOTS.map((slot) => {
            const booked = dayAppts.find(
              (a) => a.time === slot.time && ['Scheduled', 'Arrived'].includes(a.status)
            );
            const pt = booked ? patients.find((p) => p.id === booked.patientId) : null;
            return (
              <button
                key={slot.time}
                type="button"
                disabled={Boolean(booked)}
                onClick={() => onOpenBook(slot.time)}
                className={`p-2 rounded-xl border text-left transition ${
                  booked
                    ? 'bg-teal-50 border-teal-300 cursor-not-allowed'
                    : 'bg-slate-50 hover:bg-teal-600 hover:text-white border-slate-200 cursor-pointer'
                }`}
              >
                <p className="font-mono text-[11px] font-extrabold">{slot.label}</p>
                <p className="text-[10px] truncate opacity-80">
                  {booked ? pt?.name || booked.patientId : 'Open'}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Appointment List */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs">
        {dayAppts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No appointments scheduled for {formatISODateLabel(date)}.
          </div>
        ) : (
          dayAppts
            .sort((a, b) => a.time.localeCompare(b.time))
            .map((a) => {
              const pt = patients.find((p) => p.id === a.patientId);
              return (
                <div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-xl bg-teal-50 text-teal-900 font-mono font-extrabold">
                      {formatSlotLabel(a.time)}
                    </span>
                    <div>
                      <button
                        type="button"
                        onClick={() => pt && onOpenPatient(pt.id)}
                        className="font-extrabold text-slate-900 hover:text-teal-700 cursor-pointer"
                      >
                        {pt?.name} ({a.patientId})
                      </button>
                      <p className="text-slate-500">{a.reason}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-extrabold text-[10px]">
                      {a.status}
                    </span>
                    {a.status === 'Scheduled' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(a.id, 'Arrived')}
                          className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
                        >
                          Mark Arrived → Queue
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(a.id, 'Missed')}
                          className="px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 font-bold cursor-pointer"
                        >
                          Missed
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(a.id, 'Cancelled')}
                          className="px-2.5 py-1.5 rounded-xl bg-red-50 text-red-700 font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {a.status === 'Arrived' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(a.id, 'Completed')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              );
            })
        )}
      </div>
    </div>
  );
}

// ============================================================================
// LIVE QUEUE VIEW
// ============================================================================

function LiveQueueView({ queue, patients, onAddWalkIn, onUpdateStatus, onOpenPatient, onRecordVisit }) {
  const inChair = queue.find((q) => q.status === 'In Consultation');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Today&apos;s Live Waiting Queue</h2>
          <p className="text-xs text-slate-500">
            Track walk-ins and arrived appointments across Waiting, In Consultation, Completed, and Cancelled.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddWalkIn}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
        >
          + Walk-In Token
        </button>
      </div>

      {/* Active Dental Chair Spotlight */}
      {inChair &&
        (() => {
          const pt = patients.find((p) => p.id === inChair.patientId);
          return (
            <div className="p-5 rounded-2xl bg-teal-700 text-white shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold uppercase">
                  Currently on Dental Chair • {inChair.token}
                </span>
                <h3 className="text-lg font-extrabold">
                  {pt?.name} <span className="font-mono text-sm text-teal-200">({pt?.id})</span>
                </h3>
                <p className="text-xs text-teal-100">{inChair.notes}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onRecordVisit(inChair.patientId)}
                  className="px-3.5 py-2 rounded-xl bg-white text-teal-900 text-xs font-extrabold cursor-pointer"
                >
                  + Record Visit &amp; Rx
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStatus(inChair.id, 'Completed')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Complete Consultation
                </button>
              </div>
            </div>
          );
        })()}

      {/* Queue Board */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs">
        {queue.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">No tokens issued today yet.</div>
        ) : (
          queue.map((q) => {
            const pt = patients.find((p) => p.id === q.patientId);
            return (
              <div key={q.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="w-12 h-10 rounded-xl bg-teal-50 text-teal-900 font-mono font-extrabold flex items-center justify-center">
                    {q.token}
                  </span>
                  <div>
                    <button
                      type="button"
                      onClick={() => pt && onOpenPatient(pt.id)}
                      className="font-extrabold text-slate-900 hover:text-teal-700 cursor-pointer"
                    >
                      {pt?.name} ({q.patientId})
                    </button>
                    <p className="text-slate-500">
                      {q.source} • {q.notes}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                      q.status === 'In Consultation'
                        ? 'bg-teal-600 text-white'
                        : q.status === 'Waiting'
                        ? 'bg-amber-100 text-amber-900'
                        : q.status === 'Completed'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {q.status}
                  </span>
                  {q.status === 'Waiting' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(q.id, 'In Consultation')}
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
                      >
                        Call Inside
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(q.id, 'Cancelled')}
                        className="px-2.5 py-1.5 rounded-xl bg-red-50 text-red-700 font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ============================================================================
// VISITS, MULTI-SITTING TREATMENTS, REVISIONS & PRINTABLE RX
// ============================================================================

function VisitsView({
  visits,
  patients,
  invoices,
  isOwner,
  onNewVisit,
  onNewSitting,
  onEditVisit,
  onAddStaffNote,
  onPrintRx,
  onGenerateBill,
  onOpenPatient
}) {
  const [noteInputs, setNoteInputs] = useState({});

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Clinical Visits, Multi-Sitting Plans &amp; Rx</h2>
          <p className="text-xs text-slate-500">
            Append-only clinical records with FDI tooth tagging, allergy safety guards, and printable prescriptions.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewVisit}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
        >
          + Record Visit &amp; Rx
        </button>
      </div>

      <div className="space-y-3.5">
        {visits.map((v) => {
          const pt = patients.find((p) => p.id === v.patientId);
          const linkedInv = invoices.find((i) => i.visitId === v.id);
          return (
            <div key={v.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-teal-800">{v.id}</span>
                    <button
                      type="button"
                      onClick={() => pt && onOpenPatient(pt.id)}
                      className="text-sm font-extrabold text-slate-900 hover:text-teal-700 cursor-pointer"
                    >
                      {pt?.name} ({v.patientId})
                    </button>
                    <span className="text-slate-400">{formatISODateLabel(v.visitDate)}</span>
                    {v.sittingPlan && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                        {v.sittingPlan.label} • Sitting {v.sittingPlan.current}/{v.sittingPlan.total}
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-slate-800 mt-1">Complaint: {v.chiefComplaint}</p>
                  <p className="text-slate-600">Diagnosis: {v.diagnosis || '—'}</p>
                  {v.toothNumbers?.length > 0 && (
                    <p className="text-teal-800 font-bold mt-0.5">FDI Teeth: {v.toothNumbers.join(', ')}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onPrintRx(v.id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-800 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print Rx
                  </button>
                  {v.sittingPlan && v.sittingPlan.current < v.sittingPlan.total && (
                    <button
                      type="button"
                      onClick={() => onNewSitting(v)}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold cursor-pointer"
                    >
                      + Next Sitting
                    </button>
                  )}
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => onEditVisit(v)}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold cursor-pointer"
                    >
                      Edit Visit
                    </button>
                  )}
                  {linkedInv ? (
                    <span className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold">
                      Billed ({linkedInv.id})
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onGenerateBill(v.patientId, v.id)}
                      className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
                    >
                      + Generate Bill
                    </button>
                  )}
                </div>
              </div>

              {v.prescriptions?.length > 0 && (
                <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-100 space-y-1">
                  <p className="text-[10px] font-extrabold uppercase text-teal-800">Prescription (Rx)</p>
                  {v.prescriptions.map((rx, idx) => (
                    <p key={idx} className="text-slate-700">
                      <strong>{rx.medicine}</strong> — {rx.dosage} • {rx.duration}{' '}
                      <span className="text-slate-500">({rx.instruction})</span>
                    </p>
                  ))}
                </div>
              )}

              {/* Revision Snapshots */}
              {v.revisions?.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950">
                  <strong>Revision History ({v.revisions.length}):</strong> Latest by {v.revisions[0].editedBy} — &ldquo;{v.revisions[0].reason}&rdquo;
                </div>
              )}

              {/* Append-Only Staff Notes */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                {(v.staffNotes || []).map((n, i) => (
                  <p key={i} className="text-[11px] text-slate-600">
                    <strong className="text-slate-800">{n.addedBy}:</strong> {n.text}{' '}
                    <span className="text-slate-400">({n.addedAt})</span>
                  </p>
                ))}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInputs[v.id] || ''}
                    onChange={(e) => setNoteInputs({ ...noteInputs, [v.id]: e.target.value })}
                    placeholder="Append follow-up or desk note without altering diagnosis..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!noteInputs[v.id]?.trim()) return;
                      onAddStaffNote(v.id, noteInputs[v.id]);
                      setNoteInputs({ ...noteInputs, [v.id]: '' });
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-bold cursor-pointer"
                  >
                    + Add Note
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// BILLING, PARTIAL PAYMENTS, VOID PAYMENT & PRINTABLE RECEIPTS
// ============================================================================

function BillingView({
  invoices,
  payments,
  patients,
  isOwner,
  settings,
  onCreateInvoice,
  onRecordPayment,
  onVoidPayment,
  onPrintInvoice,
  onOpenPatient
}) {
  const canRecord = isOwner || settings.staffCanRecordPayments;
  const canSeeBalance = isOwner || settings.staffCanViewPatientBalance;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Billing, Partial Payments &amp; Receipts</h2>
          <p className="text-xs text-slate-500">
            {isOwner
              ? 'Revenue equals recorded valid payments. Wrong payments are voided with a reason, never deleted.'
              : 'Issue patient bills, collect permitted payments, and print receipts. Clinic totals are hidden.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateInvoice}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
        >
          + Create Invoice
        </button>
      </div>

      <div className="space-y-3.5">
        {invoices.map((inv) => {
          const pt = patients.find((p) => p.id === inv.patientId);
          const s = computeInvoiceSummary(inv, payments);
          return (
            <div key={inv.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-slate-900">{inv.id}</span>
                    <button
                      type="button"
                      onClick={() => pt && onOpenPatient(pt.id)}
                      className="text-sm font-extrabold text-teal-800 hover:underline cursor-pointer"
                    >
                      {pt?.name} ({inv.patientId})
                    </button>
                    <span className="text-slate-400">{formatISODateLabel(inv.invoiceDate)}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        s.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : s.status === 'Partial'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1">
                    {(inv.items || []).map((i) => `${i.description} (${formatINR(i.unitPrice)})`).join(' • ')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-right mr-2">
                    <p className="font-mono text-sm font-extrabold text-slate-900">
                      Net: {formatINR(s.netTotal)}
                    </p>
                    {canSeeBalance && (
                      <p className="font-mono text-[11px] font-bold text-amber-800">
                        Paid: {formatINR(s.paidAmount)} • Due: {formatINR(s.balanceDue)}
                      </p>
                    )}
                  </div>
                  {s.balanceDue > 0 && canRecord && (
                    <button
                      type="button"
                      onClick={() => onRecordPayment(inv.id)}
                      className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer"
                    >
                      Record Payment
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onPrintInvoice(inv.id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Receipt
                  </button>
                </div>
              </div>

              {/* Payment Ledger Rows */}
              {s.relatedPayments.length > 0 && (
                <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
                  {s.relatedPayments.map((pay) => (
                    <div
                      key={pay.id}
                      className={`p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2 ${
                        pay.voided
                          ? 'bg-red-50/70 border border-red-200 text-red-800'
                          : 'bg-slate-50 border border-slate-200'
                      }`}
                    >
                      <div className={pay.voided ? 'line-through opacity-80' : ''}>
                        <span className="font-mono font-extrabold mr-2">{pay.id}</span>
                        <span className="font-mono font-extrabold">{formatINR(pay.amount)}</span>
                        <span className="mx-1.5">via {pay.mode}</span>
                        {pay.reference && <span className="text-slate-500">({pay.reference})</span>}
                        <span className="text-slate-400 ml-2">• {pay.recordedAt}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {pay.voided ? (
                          <span className="text-[11px] font-bold text-red-700">
                            VOIDED by {pay.voidedBy}: {pay.voidReason}
                          </span>
                        ) : (
                          isOwner && (
                            <button
                              type="button"
                              onClick={() => onVoidPayment(pay)}
                              className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold cursor-pointer"
                            >
                              Void Payment
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// OWNER REVENUE & REPORTS VIEW (RECHARTS + PENDING DUES + CSV)
// ============================================================================

function RevenueReportsView({ invoices, payments, patients, visits, onRecordPayment, onPrintInvoice, onOpenPatient }) {
  const today = getTodayISO();
  const [range, setRange] = useState('7D');
  const [customStart, setCustomStart] = useState(getOffsetISO(-6));
  const [customEnd, setCustomEnd] = useState(today);

  const bounds = useMemo(() => {
    if (range === 'TODAY') return { start: today, end: today };
    if (range === '7D') return { start: getOffsetISO(-6), end: today };
    if (range === '30D') return { start: getOffsetISO(-29), end: today };
    if (range === 'CUSTOM') return { start: customStart, end: customEnd };
    return { start: '2000-01-01', end: '2099-12-31' };
  }, [range, customStart, customEnd, today]);

  const validPayments = useMemo(
    () =>
      payments.filter(
        (p) => !p.voided && p.paymentDate >= bounds.start && p.paymentDate <= bounds.end
      ),
    [payments, bounds]
  );

  const collected = validPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

  const pendingRows = useMemo(
    () =>
      invoices
        .map((inv) => ({
          inv,
          pt: patients.find((p) => p.id === inv.patientId),
          summary: computeInvoiceSummary(inv, payments)
        }))
        .filter((r) => r.summary.balanceDue > 0),
    [invoices, payments, patients]
  );
  const totalPending = pendingRows.reduce((s, r) => s + r.summary.balanceDue, 0);

  const barData = useMemo(() => {
    const map = {};
    validPayments.forEach((p) => {
      map[p.paymentDate] = (map[p.paymentDate] || 0) + Number(p.amount || 0);
    });
    const days = range === 'TODAY' ? 1 : 7;
    const arr = [];
    for (let i = days - 1; i >= 0; i--) {
      const iso = getOffsetISO(-i);
      arr.push({
        label: formatISODateLabel(iso).slice(0, 6),
        revenue: map[iso] || 0
      });
    }
    return arr;
  }, [validPayments, range]);

  const pieData = useMemo(() => {
    return PAYMENT_MODES.map((m) => ({
      name: m,
      value: validPayments
        .filter((p) => p.mode === m)
        .reduce((s, p) => s + Number(p.amount || 0), 0),
      color: MODE_COLORS[m]
    })).filter((x) => x.value > 0);
  }, [validPayments]);

  const exportCSV = () => {
    const header = 'PaymentID,Date,InvoiceID,PatientID,Mode,Amount,Status,VoidReason';
    const rows = payments.map((p) =>
      [p.id, p.paymentDate, p.invoiceId, p.patientId, p.mode, p.voided ? 0 : p.amount, p.voided ? 'VOIDED' : 'VALID', `"${p.voidReason || ''}"`].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinic-revenue-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Owner Revenue &amp; Financial Reports</h2>
          <p className="text-xs text-slate-500">
            Strictly computed from valid (non-voided) payments. Never visible to clinic staff.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCSV}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-teal-400" /> Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {['TODAY', '7D', '30D', 'ALL', 'CUSTOM'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
                range === r ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        {range === 'CUSTOM' && (
          <div className="flex items-center gap-2">
            <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
            <span>to</span>
            <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-teal-200 shadow-xs">
          <p className="text-xs font-bold text-slate-500">Collected Revenue</p>
          <p className="text-2xl font-extrabold text-teal-800 mt-1">{formatINR(collected)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-xs">
          <p className="text-xs font-bold text-slate-500">Total Pending Dues</p>
          <p className="text-2xl font-extrabold text-amber-800 mt-1">{formatINR(totalPending)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <p className="text-xs font-bold text-slate-500">Total Visits Logged</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{visits.length}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Daily Collection Trend</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v}`} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="revenue" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Payment Mode Split</h3>
          {pieData.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-16 text-center">No valid payments in range.</p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={72}>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatINR(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Pending Dues Table */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Pending Patient Dues ({pendingRows.length})</h3>
        {pendingRows.length === 0 ? (
          <p className="text-xs text-emerald-700 font-bold">All bills settled in full.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {pendingRows.map(({ inv, pt, summary }) => (
              <div key={inv.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-extrabold text-slate-800 mr-2">{inv.id}</span>
                  <button
                    type="button"
                    onClick={() => pt && onOpenPatient(pt.id)}
                    className="font-extrabold text-teal-800 hover:underline cursor-pointer"
                  >
                    {pt?.name} ({inv.patientId})
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-extrabold text-amber-800">
                    Due: {formatINR(summary.balanceDue)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRecordPayment(inv.id)}
                    className="px-3 py-1 rounded-xl bg-teal-600 text-white font-bold cursor-pointer"
                  >
                    Collect
                  </button>
                  <button
                    type="button"
                    onClick={() => onPrintInvoice(inv.id)}
                    className="p-1.5 rounded-xl bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// OWNER EMPLOYEES MANAGER
// ============================================================================

function EmployeesView({ users, currentUser, onSaveEmployee, onToggleActive, onResetPassword }) {
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('Front-Desk Receptionist');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [resetTarget, setResetTarget] = useState(null);
  const [newPass, setNewPass] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    setError('');
    const res = onSaveEmployee('create', { name, designation, phone, email, password });
    if (!res.ok) setError(res.error);
    else {
      setName('');
      setPhone('');
      setEmail('');
      setPassword('');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Clinic Employees &amp; Access Control</h2>
        <p className="text-xs text-slate-500">
          Add staff logins, deactivate departing employees immediately, or reset forgotten passwords.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
        <form onSubmit={handleAdd} className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3 h-fit">
          <h3 className="text-sm font-bold text-slate-900">+ Add Clinic Staff Login</h3>
          {error && <p className="p-2.5 rounded-xl bg-red-50 text-red-700 font-bold">{error}</p>}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name *" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          <input value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="Designation" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-Digit Mobile *" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono" />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Initial Password (min 6 chars) *" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          <button type="submit" className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold cursor-pointer">
            Create Staff Account
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {users.map((u) => (
            <div key={u.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-extrabold text-slate-900">
                  {u.name} <span className="font-mono text-slate-400">({u.id})</span>
                </p>
                <p className="text-slate-500">{u.designation}</p>
                <p className="font-mono text-[11px] text-teal-800">+91 {u.phone} • {u.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                  {u.active ? 'Active' : 'Deactivated'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(u);
                    setNewPass('');
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Reset Password
                </button>
                {u.role !== 'OWNER' && u.id !== currentUser.id && (
                  <button
                    type="button"
                    onClick={() => onToggleActive(u.id)}
                    className={`px-2.5 py-1.5 rounded-xl font-bold cursor-pointer ${
                      u.active ? 'bg-red-50 text-red-700' : 'bg-emerald-600 text-white'
                    }`}
                  >
                    {u.active ? 'Deactivate' : 'Reactivate'}
                  </button>
                )}
              </div>
            </div>
          ))}

          {resetTarget && (
            <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200 space-y-2">
              <p className="font-extrabold text-teal-950">Reset Password for {resetTarget.name}</p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Enter new password (min 6 chars)"
                  className="flex-1 px-3 py-2 rounded-xl bg-white border border-teal-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    const res = onResetPassword(resetTarget.id, newPass);
                    if (res.ok) setResetTarget(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-3 py-2 rounded-xl bg-white text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// OWNER ACTIVITY LOGS VIEW
// ============================================================================

function ActivityLogsView({ logs }) {
  const [query, setQuery] = useState('');
  const filtered = logs.filter((l) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      l.description.toLowerCase().includes(q) ||
      l.actorName.toLowerCase().includes(q) ||
      l.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Immutable Activity &amp; Audit Logs</h2>
          <p className="text-xs text-slate-500">Append-only record of who did what and when. Cannot be deleted.</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-bold">
          {logs.length} Entries
        </span>
      </div>

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search logs by employee, PAT0001, INV-2001, Void, Auth..."
        className="w-full px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs"
      />

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 text-xs">
        {filtered.map((l) => (
          <div key={l.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 text-[10px] font-extrabold uppercase mr-2">
                {l.category}
              </span>
              <strong className="text-slate-900 mr-2">{l.actorName}</strong>
              <span className="text-slate-700">{l.description}</span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">{l.timestamp}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// OWNER CLINIC SETTINGS, CATALOG & BACKUPS
// ============================================================================

function ClinicSettingsView({
  settings,
  treatmentCatalog,
  dbStats,
  onSaveSettings,
  onSaveCatalogItem,
  onDeleteCatalogItem,
  onExportBackup,
  onRestoreBackup,
  onResetDemo
}) {
  const [form, setForm] = useState(settings);
  const [catName, setCatName] = useState('');
  const [catFee, setCatFee] = useState('');
  const [restoreObj, setRestoreObj] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        setRestoreObj(JSON.parse(String(ev.target?.result || '')));
      } catch {
        setRestoreObj(null);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 text-xs">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Clinic Settings, Price Catalog &amp; Backups</h2>
        <p className="text-xs text-slate-500">Manage letterhead details, staff permissions, standard dental prices, and daily JSON backups.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Letterhead & Staff Permissions */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveSettings(form);
          }}
          className="lg:col-span-6 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900">Clinic Letterhead &amp; Staff Permissions</h3>
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-1 shrink-0">
              <ClinicLogo logoDataUrl={form.logoDataUrl} className="w-10 h-10" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-slate-800">Clinic Logo</p>
              <p className="text-[11px] text-slate-500">Shown on login, sidebar, prescriptions &amp; receipts.</p>
            </div>
            <label className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:border-teal-500 font-bold text-slate-700 cursor-pointer">
              Upload PNG
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = (ev) => setForm((prev) => ({ ...prev, logoDataUrl: String(ev.target?.result || '') }));
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>
          <input value={form.clinicName} onChange={(e) => setForm({ ...form, clinicName: e.target.value })} placeholder="Clinic Name" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold" />
          <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Clinic Address" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          <div className="grid grid-cols-2 gap-2">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Clinic Phone" className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono" />
            <input value={form.regNumber} onChange={(e) => setForm({ ...form, regNumber: e.target.value })} placeholder="Reg. Number" className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono" />
          </div>
          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <span className="font-bold">Allow Staff to Record Payments</span>
            <input type="checkbox" checked={form.staffCanRecordPayments} onChange={(e) => setForm({ ...form, staffCanRecordPayments: e.target.checked })} className="accent-teal-600" />
          </label>
          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
            <span className="font-bold">Allow Staff to View Single Patient Balance</span>
            <input type="checkbox" checked={form.staffCanViewPatientBalance} onChange={(e) => setForm({ ...form, staffCanViewPatientBalance: e.target.checked })} className="accent-teal-600" />
          </label>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold cursor-pointer">
            Save Clinic Settings
          </button>
        </form>

        {/* Daily Backup & Restore */}
        <div className="lg:col-span-6 bg-white p-5 rounded-2xl border border-teal-200 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Daily Off-Machine JSON Backup</h3>
          <p className="text-slate-500">
            Current records: <strong>{dbStats.patients}</strong> patients • <strong>{dbStats.visits}</strong> visits • <strong>{dbStats.invoices}</strong> bills • <strong>{dbStats.payments}</strong> payments.
          </p>
          <button
            type="button"
            onClick={onExportBackup}
            className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download Today&apos;s Clinic Backup (.json)
          </button>
          <label className="block p-3.5 rounded-xl border-2 border-dashed border-slate-300 text-center cursor-pointer hover:border-teal-500">
            <span className="font-bold text-slate-700">Upload Backup File to Restore (.json)</span>
            <input type="file" accept=".json" onChange={handleFile} className="hidden" />
          </label>
          {restoreObj && (
            <button
              type="button"
              onClick={() => {
                onRestoreBackup(restoreObj);
                setRestoreObj(null);
              }}
              className="w-full py-2 rounded-xl bg-amber-600 text-white font-extrabold cursor-pointer"
            >
              Confirm Restore ({restoreObj.patients?.length || 0} patients)
            </button>
          )}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-slate-400">Reset workspace to sample records?</span>
            {!confirmReset ? (
              <button type="button" onClick={() => setConfirmReset(true)} className="px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer">
                Reset Demo Data
              </button>
            ) : (
              <div className="flex gap-1.5">
                <button type="button" onClick={() => { onResetDemo(); setConfirmReset(false); }} className="px-3 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer">
                  Confirm
                </button>
                <button type="button" onClick={() => setConfirmReset(false)} className="px-2 py-1 rounded-lg bg-slate-100 font-bold cursor-pointer">
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Treatment Price Catalog */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Standard Treatment Price List ({treatmentCatalog.length})</h3>
        <div className="flex flex-wrap gap-2">
          <input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="New procedure name..." className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          <input type="number" value={catFee} onChange={(e) => setCatFee(e.target.value)} placeholder="Fee (₹)" className="w-32 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono" />
          <button
            type="button"
            onClick={() => {
              const res = onSaveCatalogItem('create', { name: catName, defaultFee: Number(catFee || 0) });
              if (res.ok) {
                setCatName('');
                setCatFee('');
              }
            }}
            className="px-4 py-2 rounded-xl bg-teal-600 text-white font-bold cursor-pointer"
          >
            + Add Procedure
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2">
          {treatmentCatalog.map((c) => (
            <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-800">{c.name}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-extrabold text-teal-800">{formatINR(c.defaultFee)}</span>
                <button type="button" onClick={() => onDeleteCatalogItem(c.id)} className="text-slate-400 hover:text-red-600 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MODALS (PATIENT, WALK-IN, APPOINTMENT, VISIT/RX, INVOICE, PAYMENT, VOID, PRINT)
// ============================================================================

function PatientFormModal({ mode, patient, prefillPhone, existingPatients, onClose, onSave }) {
  const [name, setName] = useState(patient?.name || '');
  const [phone, setPhone] = useState(patient?.phone || prefillPhone || '');
  const [age, setAge] = useState(patient?.age || '');
  const [gender, setGender] = useState(patient?.gender || 'Male');
  const [bloodGroup, setBloodGroup] = useState(patient?.bloodGroup || '');
  const [address, setAddress] = useState(patient?.address || '');
  const [conditions, setConditions] = useState((patient?.medicalConditions || []).join(', '));
  const [allergies, setAllergies] = useState((patient?.drugAllergies || []).join(', '));
  const [dpdpConsent, setDpdpConsent] = useState(patient?.dpdpConsent ?? true);
  const [error, setError] = useState('');

  const cleanPhone = normalizePhone(phone);
  const familyMatches =
    cleanPhone.length === 10
      ? existingPatients.filter((p) => p.id !== patient?.id && normalizePhone(p.phone) === cleanPhone)
      : [];

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const res = onSave(mode, {
      id: patient?.id,
      name,
      phone,
      age,
      gender,
      bloodGroup,
      address,
      medicalConditions: conditions.split(',').map((s) => s.trim()).filter(Boolean),
      drugAllergies: allergies.split(',').map((s) => s.trim()).filter(Boolean),
      dpdpConsent
    });
    if (res.ok) onClose();
    else setError(res.error);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-teal-50/60">
          <h3 className="text-sm font-extrabold text-slate-900">
            {mode === 'create' ? 'Register New Patient' : `Edit ${patient?.name}`}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-3 text-xs">
          {error && <p className="p-3 rounded-xl bg-red-50 text-red-700 font-bold">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-Digit Mobile Number *" className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono font-bold" />
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Patient Full Name *" className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold" />
          </div>
          {familyMatches.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold">
              Shared Family Phone Detected: {familyMatches.map((f) => `${f.name} (${f.id})`).join(', ')}. You can add another family member with a different name.
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <input type="number" value={age} onChange={(e) => setAge(e.target.value)} placeholder="Age" className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
            <select value={gender} onChange={(e) => setGender(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
              <option>Male</option>
              <option>Female</option>
              <option>Other</option>
            </select>
            <input value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="Blood (B+)" className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          </div>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          <input value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Drug Allergies (comma separated, e.g. Penicillin, NSAIDs)" className="w-full px-3 py-2 rounded-xl bg-red-50/50 border border-red-200" />
          <input value={conditions} onChange={(e) => setConditions(e.target.value)} placeholder="Medical Conditions (e.g. Diabetes, BP, Blood Thinners)" className="w-full px-3 py-2 rounded-xl bg-red-50/50 border border-red-200" />
          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input type="checkbox" checked={dpdpConsent} onChange={(e) => setDpdpConsent(e.target.checked)} className="accent-teal-600" />
            <span className="text-slate-600 font-semibold">Patient consented to digital clinic record storage (DPDP Act)</span>
          </label>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white font-extrabold cursor-pointer">Save Patient</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function WalkInModal({ patients, initialPatientId, onClose, onSubmit }) {
  const [patientId, setPatientId] = useState(initialPatientId || patients[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3 text-xs shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">Issue Walk-In Queue Token</h3>
          <button type="button" onClick={onClose} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {error && <p className="p-2.5 rounded-xl bg-red-50 text-red-700 font-bold">{error}</p>}
        <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold">
          {patients.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.id} • +91 {p.phone})</option>
          ))}
        </select>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Chief reason (e.g. Toothache / Checkup)" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200" />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
          <button
            type="button"
            onClick={() => {
              const res = onSubmit(patientId, notes);
              if (res.ok) onClose();
              else setError(res.error);
            }}
            className="px-4 py-2 rounded-xl bg-teal-600 text-white font-extrabold cursor-pointer"
          >
            Issue Token
          </button>
        </div>
      </div>
    </div>
  );
}

function BookAppointmentModal({ patients, initialPatientId, initialDate, initialTime, onClose, onBook }) {
  const [patientId, setPatientId] = useState(initialPatientId || patients[0]?.id || '');
  const [date, setDate] = useState(initialDate || getTodayISO());
  const [time, setTime] = useState(initialTime || '10:00');
  const [reason, setReason] = useState('Dental Consultation');
  const [error, setError] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3 text-xs shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">Book 30-Min Appointment</h3>
          <button type="button" onClick={onClose} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {error && <p className="p-2.5 rounded-xl bg-red-50 text-red-700 font-bold">{error}</p>}
        <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold">
          {patients.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.id})</option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold" />
          <select value={time} onChange={(e) => setTime(e.target.value)} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold">
            {TIME_SLOTS.map((s) => (
              <option key={s.time} value={s.time}>{s.label}</option>
            ))}
          </select>
        </div>
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for visit" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
          <button
            type="button"
            onClick={() => {
              const res = onBook({ patientId, date, time, reason });
              if (res.ok) onClose();
              else setError(res.error);
            }}
            className="px-4 py-2 rounded-xl bg-teal-600 text-white font-extrabold cursor-pointer"
          >
            Confirm Booking
          </button>
        </div>
      </div>
    </div>
  );
}

function VisitFormModal({ mode, patients, catalog, initialPatientId, initialVisit, onClose, onSave }) {
  const [patientId, setPatientId] = useState(initialPatientId || initialVisit?.patientId || patients[0]?.id || '');
  const [chiefComplaint, setChiefComplaint] = useState(initialVisit?.chiefComplaint || '');
  const [diagnosis, setDiagnosis] = useState(initialVisit?.diagnosis || '');
  const [toothNumbers, setToothNumbers] = useState(initialVisit?.toothNumbers || []);
  const [chartType, setChartType] = useState('adult');
  const [procedures, setProcedures] = useState(initialVisit?.procedures || []);
  const [prescriptions, setPrescriptions] = useState(initialVisit?.prescriptions || []);
  const [useMultiSitting, setUseMultiSitting] = useState(Boolean(initialVisit?.sittingPlan));
  const [sittingLabel, setSittingLabel] = useState(initialVisit?.sittingPlan?.label || 'Molar RCT');
  const [sittingCurrent, setSittingCurrent] = useState(initialVisit?.sittingPlan?.current || 1);
  const [sittingTotal, setSittingTotal] = useState(initialVisit?.sittingPlan?.total || 3);
  const [clinicalNotes, setClinicalNotes] = useState(initialVisit?.clinicalNotes || '');
  const [revisionReason, setRevisionReason] = useState('');
  const [error, setError] = useState('');

  const selectedPatient = patients.find((p) => p.id === patientId);

  const toggleTooth = (t) => {
    setToothNumbers((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const addProcedure = (catId) => {
    const item = catalog.find((c) => c.id === catId);
    if (!item) return;
    setProcedures((prev) => [
      ...prev,
      { catalogId: item.id, name: item.name, tooth: toothNumbers.join(',') || 'General', fee: item.defaultFee }
    ]);
  };

  const addRxTemplate = (tpl) => {
    setPrescriptions((prev) => [...prev, { ...tpl }]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const res = onSave(mode, {
      id: initialVisit?.id,
      patientId,
      chiefComplaint,
      diagnosis,
      toothNumbers,
      procedures,
      prescriptions,
      clinicalNotes,
      revisionReason,
      sittingPlan: useMultiSitting
        ? { label: sittingLabel, current: Number(sittingCurrent), total: Number(sittingTotal), status: 'In Progress' }
        : null
    });
    if (res.ok) onClose();
    else setError(res.error);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-100 bg-teal-50/60 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            {mode === 'create' ? 'Record Clinical Visit & Prescription (Rx)' : `Revise ${initialVisit?.id}`}
          </h3>
          <button type="button" onClick={onClose} className="cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {error && <p className="p-3 rounded-xl bg-red-50 text-red-700 font-bold">{error}</p>}

          <select
            disabled={mode === 'edit'}
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.id} • +91 {p.phone})</option>
            ))}
          </select>

          {selectedPatient && (selectedPatient.drugAllergies?.length > 0 || selectedPatient.medicalConditions?.length > 0) && (
            <div className="p-3 rounded-xl bg-red-600 text-white font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              ALERT: {[...(selectedPatient.drugAllergies || []).map((a) => `Allergy: ${a}`), ...(selectedPatient.medicalConditions || [])].join(' • ')}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} placeholder="Chief Complaint *" className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold" />
            <input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} placeholder="Clinical Diagnosis" className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          </div>

          {/* Interactive FDI Tooth Selector */}
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-700">FDI Tooth Selector ({toothNumbers.join(', ') || 'None'})</span>
              <div className="flex gap-1">
                <button type="button" onClick={() => setChartType('adult')} className={`px-2 py-0.5 rounded font-bold cursor-pointer ${chartType === 'adult' ? 'bg-teal-600 text-white' : 'bg-white'}`}>Adult</button>
                <button type="button" onClick={() => setChartType('child')} className={`px-2 py-0.5 rounded font-bold cursor-pointer ${chartType === 'child' ? 'bg-teal-600 text-white' : 'bg-white'}`}>Child</button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {(chartType === 'adult' ? [...ADULT_UPPER_TEETH, ...ADULT_LOWER_TEETH] : [...CHILD_UPPER_TEETH, ...CHILD_LOWER_TEETH]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTooth(t)}
                  className={`w-7 h-7 rounded-lg font-mono text-[11px] font-bold cursor-pointer ${
                    toothNumbers.includes(t) ? 'bg-teal-600 text-white' : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Procedures & Multi-Sitting */}
          <div className="space-y-2">
            <select onChange={(e) => { addProcedure(e.target.value); e.target.value = ''; }} defaultValue="" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold">
              <option value="" disabled>+ Add Dental Procedure from Price Catalog...</option>
              {catalog.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({formatINR(c.defaultFee)})</option>
              ))}
            </select>
            {procedures.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {procedures.map((p, idx) => (
                  <span key={idx} className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-teal-900 font-bold flex items-center gap-1.5">
                    {p.name}
                    <button type="button" onClick={() => setProcedures(procedures.filter((_, i) => i !== idx))} className="cursor-pointer"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 font-bold cursor-pointer">
            <input type="checkbox" checked={useMultiSitting} onChange={(e) => setUseMultiSitting(e.target.checked)} className="accent-teal-600" />
            Track Multi-Sitting Treatment Plan (e.g. RCT / Crown)
          </label>
          {useMultiSitting && (
            <div className="grid grid-cols-3 gap-2">
              <input value={sittingLabel} onChange={(e) => setSittingLabel(e.target.value)} placeholder="Plan Label" className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 font-bold" />
              <input type="number" min="1" value={sittingCurrent} onChange={(e) => setSittingCurrent(e.target.value)} placeholder="Sitting #" className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200" />
              <input type="number" min="1" value={sittingTotal} onChange={(e) => setSittingTotal(e.target.value)} placeholder="Total Sittings" className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200" />
            </div>
          )}

          {/* Rx Templates with Real-Time Drug Allergy Guard */}
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="font-extrabold text-slate-700">Quick Dental Prescriptions (Allergy Guard Active)</p>
            <div className="flex flex-wrap gap-1.5">
              {RX_TEMPLATES.map((tpl) => {
                const conflict = checkAllergyConflict(selectedPatient, tpl.medicine);
                return (
                  <button
                    key={tpl.medicine}
                    type="button"
                    onClick={() => addRxTemplate(tpl)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      conflict
                        ? 'bg-red-50 border-red-300 text-red-800'
                        : 'bg-white border-slate-200 hover:border-teal-500 text-slate-700'
                    }`}
                  >
                    + {tpl.medicine} {conflict ? `⚠ (${conflict} Allergy!)` : ''}
                  </button>
                );
              })}
            </div>
            {prescriptions.map((rx, idx) => {
              const conflict = checkAllergyConflict(selectedPatient, rx.medicine);
              return (
                <div key={idx} className={`p-2 rounded-xl flex items-center justify-between ${conflict ? 'bg-red-100 text-red-900 font-bold' : 'bg-white border border-slate-200'}`}>
                  <span>
                    {rx.medicine} — {rx.dosage} ({rx.duration}) {conflict && `⚠ ALLERGY CONFLICT: ${conflict}`}
                  </span>
                  <button type="button" onClick={() => setPrescriptions(prescriptions.filter((_, i) => i !== idx))} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                </div>
              );
            })}
          </div>

          <textarea value={clinicalNotes} onChange={(e) => setClinicalNotes(e.target.value)} rows={2} placeholder="Clinical notes..." className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />

          {mode === 'edit' && (
            <input value={revisionReason} onChange={(e) => setRevisionReason(e.target.value)} placeholder="Mandatory Reason for Visit Revision *" className="w-full px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 font-bold" />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-teal-600 text-white font-extrabold cursor-pointer">Save Clinical Visit</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateInvoiceModal({ patients, visits, catalog, settings, initialPatientId, initialVisitId, onClose, onCreate }) {
  const linkedVisit = visits.find((v) => v.id === initialVisitId) || null;
  const [patientId, setPatientId] = useState(initialPatientId || linkedVisit?.patientId || patients[0]?.id || '');
  const [items, setItems] = useState(
    linkedVisit?.procedures?.length
      ? linkedVisit.procedures.map((p, i) => ({
          id: `ITM-${i}`,
          catalogId: p.catalogId,
          description: p.name,
          tooth: p.tooth || '',
          qty: 1,
          unitPrice: p.fee || 0
        }))
      : [{ id: 'ITM-0', catalogId: 'TRT-01', description: 'Dental Consultation & Checkup', tooth: '', qty: 1, unitPrice: 300 }]
  );
  const [discount, setDiscount] = useState(0);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const subtotal = items.reduce((s, i) => s + Number(i.qty || 1) * Number(i.unitPrice || 0), 0);
  const netTotal = Math.max(0, subtotal - Number(discount || 0));

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-3 text-xs shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">Create Patient Invoice</h3>
          <button type="button" onClick={onClose} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {error && <p className="p-2.5 rounded-xl bg-red-50 text-red-700 font-bold">{error}</p>}
        <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold">
          {patients.map((p) => (
            <option key={p.id} value={p.id}>{p.name} ({p.id})</option>
          ))}
        </select>

        <select
          defaultValue=""
          onChange={(e) => {
            const c = catalog.find((x) => x.id === e.target.value);
            if (c) {
              setItems([...items, { id: `ITM-${Date.now()}`, catalogId: c.id, description: c.name, tooth: '', qty: 1, unitPrice: c.defaultFee }]);
            }
            e.target.value = '';
          }}
          className="w-full px-3 py-2 rounded-xl bg-teal-50 border border-teal-200 font-bold text-teal-900"
        >
          <option value="" disabled>+ Add Procedure from Clinic Price List...</option>
          {catalog.map((c) => (
            <option key={c.id} value={c.id}>{c.name} — {formatINR(c.defaultFee)}</option>
          ))}
        </select>

        <div className="space-y-1.5 max-h-48 overflow-y-auto">
          {items.map((it, idx) => (
            <div key={it.id} className="flex items-center gap-2">
              <input value={it.description} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))} className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200" />
              <input type="number" value={it.unitPrice} onChange={(e) => setItems(items.map((x, i) => (i === idx ? { ...x, unitPrice: Number(e.target.value) } : x)))} className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono font-bold" />
              <button type="button" onClick={() => setItems(items.filter((_, i) => i !== idx))} className="text-red-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <span className="font-bold">Discount (₹):</span>
            <input type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-24 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 font-mono" />
          </div>
          <span className="font-mono text-sm font-extrabold text-teal-800">Net: {formatINR(netTotal)}</span>
        </div>

        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Invoice notes (optional)" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
          <button
            type="button"
            onClick={() => {
              const res = onCreate({ patientId, visitId: initialVisitId, items, discount, notes });
              if (res.ok) onClose();
              else setError(res.error);
            }}
            className="px-5 py-2 rounded-xl bg-teal-600 text-white font-extrabold cursor-pointer"
          >
            Generate Invoice
          </button>
        </div>
      </div>
    </div>
  );
}

function RecordPaymentModal({ invoice, payments, patients, onClose, onSubmit }) {
  if (!invoice) return null;
  const summary = computeInvoiceSummary(invoice, payments);
  const pt = patients.find((p) => p.id === invoice.patientId);
  const [amount, setAmount] = useState(String(summary.balanceDue));
  const [mode, setMode] = useState('UPI');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3 text-xs shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Record Payment — {invoice.id}</h3>
            <p className="text-slate-500">{pt?.name} • Remaining Due: {formatINR(summary.balanceDue)}</p>
          </div>
          <button type="button" onClick={onClose} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        {error && <p className="p-2.5 rounded-xl bg-red-50 text-red-700 font-bold">{error}</p>}
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm font-extrabold" />
        <div className="grid grid-cols-4 gap-1.5">
          {PAYMENT_MODES.map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={`py-2 rounded-xl font-bold cursor-pointer ${mode === m ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
              {m}
            </button>
          ))}
        </div>
        <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UPI UTR / Card Ref (optional)" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Payment note (e.g. Sitting 2 advance)" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
          <button
            type="button"
            onClick={() => {
              const res = onSubmit(invoice.id, amount, mode, reference, note);
              if (res.ok) onClose();
              else setError(res.error);
            }}
            className="px-5 py-2 rounded-xl bg-teal-600 text-white font-extrabold cursor-pointer"
          >
            Save Payment
          </button>
        </div>
      </div>
    </div>
  );
}

function VoidPaymentModal({ payment, onClose, onConfirm }) {
  if (!payment) return null;
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3 text-xs shadow-2xl">
        <h3 className="text-sm font-extrabold text-red-700">Void Payment {payment.id} ({formatINR(payment.amount)})</h3>
        <p className="text-slate-600">
          Wrong payments are never deleted—they stay struck-through in the ledger with your written reason and are immediately excluded from clinic revenue.
        </p>
        {error && <p className="p-2.5 rounded-xl bg-red-50 text-red-700 font-bold">{error}</p>}
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Mandatory reason for voiding this payment..." className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-red-200" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
          <button
            type="button"
            onClick={() => {
              const res = onConfirm(payment.id, reason);
              if (res.ok) onClose();
              else setError(res.error);
            }}
            className="px-4 py-2 rounded-xl bg-red-600 text-white font-extrabold cursor-pointer"
          >
            Confirm Void
          </button>
        </div>
      </div>
    </div>
  );
}

function PrintRxModal({ visit, patients, settings, onClose }) {
  if (!visit) return null;
  const pt = patients.find((p) => p.id === visit.patientId);
  const docTitle = `Rx_${visit.id}_${pt?.name || 'Patient'}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="no-print px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <span className="text-xs font-extrabold text-slate-700">Printable Dental Prescription (Rx)</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => triggerClinicPrint('clinic-print-sheet', docTitle)}
              className="px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Rx
            </button>
            <button
              type="button"
              onClick={() => downloadPrintableSheet('clinic-print-sheet', `${docTitle}.html`, docTitle)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-teal-400" /> Save Printable File
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-slate-200 cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        </div>
        <div id="clinic-print-sheet" className="p-8 space-y-5 text-xs">
          <div className="header-row border-b-2 border-teal-700 pb-4 flex items-start justify-between">
            <div className="flex items-start gap-3">
              <ClinicLogo logoDataUrl={settings.logoDataUrl} className="w-14 h-14 shrink-0" />
              <div>
                <h1 className="clinic-title text-lg font-extrabold text-teal-900">{settings.clinicName}</h1>
                <p className="sub-line font-bold text-slate-800">{settings.doctorName} • {settings.qualification}</p>
                <p className="sub-line text-slate-500">Reg. No: {settings.regNumber} • Phone: +91 {settings.phone}</p>
                <p className="sub-line text-slate-500">{settings.address}</p>
              </div>
            </div>
            <div className="doc-meta text-right">
              <p className="doc-id font-mono font-extrabold text-teal-800">{visit.id}</p>
              <p className="sub-line text-slate-500">Date: {formatISODateLabel(visit.visitDate)}</p>
            </div>
          </div>

          <div className="patient-box p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between">
            <div>
              <p className="font-extrabold text-slate-900">{pt?.name} ({pt?.id})</p>
              <p className="sub-line text-slate-600">{pt?.age ? `${pt.age} yrs` : ''} {pt?.gender} • +91 {pt?.phone}</p>
            </div>
            {pt?.drugAllergies?.length > 0 && (
              <span className="allergy-tag text-red-700 font-extrabold">Allergies: {pt.drugAllergies.join(', ')}</span>
            )}
          </div>

          <div className="space-y-1">
            <p><strong>Chief Complaint:</strong> {visit.chiefComplaint}</p>
            <p><strong>Diagnosis:</strong> {visit.diagnosis || '—'}</p>
            {visit.toothNumbers?.length > 0 && <p><strong>Tooth # (FDI):</strong> {visit.toothNumbers.join(', ')}</p>}
          </div>

          <div className="space-y-2 pt-2">
            <p className="rx-symbol text-base font-serif font-extrabold text-teal-900">Rx</p>
            {(visit.prescriptions || []).map((rx, idx) => (
              <div key={idx} className="rx-item pl-3 border-l-2 border-teal-600 py-1">
                <p className="font-extrabold text-slate-900">{idx + 1}. {rx.medicine}</p>
                <p className="sub-line text-slate-600">{rx.dosage} • {rx.duration} — {rx.instruction}</p>
              </div>
            ))}
          </div>

          <div className="footer-row pt-10 flex items-end justify-between border-t border-slate-200">
            <p className="sub-line text-[11px] text-slate-500">
              {visit.followUpDate ? `Next Follow-Up: ${formatISODateLabel(visit.followUpDate)}` : settings.tagline}
            </p>
            <div className="text-right">
              <div className="sig-line w-40 border-b border-slate-400 mb-1" />
              <p className="font-extrabold text-slate-900">{settings.doctorName}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PrintInvoiceModal({ invoice, payments, patients, settings, onClose }) {
  if (!invoice) return null;
  const pt = patients.find((p) => p.id === invoice.patientId);
  const s = computeInvoiceSummary(invoice, payments);
  const validPayments = s.relatedPayments.filter((p) => !p.voided);
  const docTitle = `Receipt_${invoice.id}_${pt?.name || 'Patient'}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="no-print px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <span className="text-xs font-extrabold text-slate-700">Printable Invoice &amp; Receipt</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => triggerClinicPrint('clinic-print-sheet', docTitle)}
              className="px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Receipt
            </button>
            <button
              type="button"
              onClick={() => downloadPrintableSheet('clinic-print-sheet', `${docTitle}.html`, docTitle)}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-teal-400" /> Save Printable File
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-slate-200 cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        </div>
        <div id="clinic-print-sheet" className="p-8 space-y-5 text-xs">
          <div className="header-row border-b-2 border-teal-700 pb-4 flex items-start justify-between">
            <div className="flex items-start gap-3">
              <ClinicLogo logoDataUrl={settings.logoDataUrl} className="w-14 h-14 shrink-0" />
              <div>
                <h1 className="clinic-title text-lg font-extrabold text-teal-900">{settings.clinicName}</h1>
                <p className="sub-line font-bold text-slate-800">{settings.doctorName} • {settings.qualification}</p>
                <p className="sub-line text-slate-500">Phone: +91 {settings.phone} • {settings.address}</p>
              </div>
            </div>
            <div className="doc-meta text-right">
              <p className="doc-id font-mono text-sm font-extrabold text-slate-900">RECEIPT #{invoice.id}</p>
              <p className="sub-line text-slate-500">Date: {formatISODateLabel(invoice.invoiceDate)}</p>
              <p className="sub-line font-bold text-teal-800">Status: {s.status}</p>
            </div>
          </div>

          <div className="patient-box p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between">
            <div>
              <p><strong>Patient:</strong> {pt?.name} ({pt?.id})</p>
              <p className="sub-line">Mobile: +91 {pt?.phone}</p>
            </div>
            {invoice.visitId && (
              <p className="mono sub-line">Linked Visit: <strong>{invoice.visitId}</strong></p>
            )}
          </div>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-[10px] uppercase text-slate-500">
                <th className="py-2">Procedure</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Rate</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(invoice.items || []).map((it) => (
                <tr key={it.id}>
                  <td className="py-2 font-bold text-slate-800">
                    {it.description}{it.tooth ? ` (Tooth #${it.tooth})` : ''}
                  </td>
                  <td className="py-2 text-right mono font-mono">{it.qty}</td>
                  <td className="py-2 text-right mono font-mono">{formatINR(it.unitPrice)}</td>
                  <td className="py-2 text-right mono font-mono font-bold">{formatINR(it.qty * it.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="totals-box border-t border-slate-300 pt-3 space-y-1 text-right font-mono mono">
            <p>Subtotal: <strong>{formatINR(s.subtotal)}</strong></p>
            {s.discount > 0 && <p>Discount: <strong>-{formatINR(s.discount)}</strong></p>}
            {s.gstAmount > 0 && <p>GST ({s.gstRate}%): <strong>{formatINR(s.gstAmount)}</strong></p>}
            <p className="net-total text-sm font-extrabold text-slate-900">Net Total: {formatINR(s.netTotal)}</p>
            <p className="paid-text text-emerald-700 font-bold">Total Paid: {formatINR(s.paidAmount)}</p>
            <p className="due-text text-amber-800 font-extrabold">Balance Due: {formatINR(s.balanceDue)}</p>
          </div>

          {validPayments.length > 0 && (
            <div className="pt-2">
              <p className="font-bold text-slate-700 mb-1">Payments Received:</p>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-500">
                    <th className="py-1.5">Receipt Ref</th>
                    <th className="py-1.5">Date</th>
                    <th className="py-1.5">Mode / UTR</th>
                    <th className="py-1.5 text-right">Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {validPayments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="py-1.5 mono font-mono font-bold">{pay.id}</td>
                      <td className="py-1.5">{formatISODateLabel(pay.paymentDate)}</td>
                      <td className="py-1.5">{pay.mode}{pay.reference ? ` (${pay.reference})` : ''}</td>
                      <td className="py-1.5 text-right mono font-mono font-bold">{formatINR(pay.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="footer-row pt-8 flex items-end justify-between border-t border-slate-200">
            <p className="sub-line text-[10px] text-slate-500">{settings.invoiceFooterNote}</p>
            <div className="text-right">
              <div className="sig-line w-40 border-b border-slate-400 mb-1" />
              <p className="font-bold text-slate-800">Authorized Signatory</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
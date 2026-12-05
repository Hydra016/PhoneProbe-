/**
 * PDF report generator using pdfmake.
 * Generates professional inspection reports.
 */

import type { TDocumentDefinitions, Content, TableCell } from 'pdfmake/interfaces'
import type { InspectionReport } from '../../shared/types/report'
import type { MarketValuation } from '../../shared/types/valuation'

/** Mask sensitive data - show only last 4 characters */
function maskSensitive(value: string | null | undefined): string {
  if (!value) return 'N/A'
  if (value.length <= 4) return value
  return '•'.repeat(value.length - 4) + value.slice(-4)
}

/** Generate unique report ID for display */
function formatReportId(id: string): string {
  return id.toUpperCase().slice(0, 16)
}

/** Format timestamp for display */
function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

/** Get recommendation color */
function getRecommendationColor(recommendation: string): string {
  switch (recommendation) {
    case 'BUY':
    case 'STRONG_BUY':
      return '#16a34a' // green
    case 'CONDITIONAL_BUY':
    case 'NEGOTIATE':
      return '#ca8a04' // yellow
    case 'DONT_BUY':
    case 'WALK_AWAY':
      return '#dc2626' // red
    default:
      return '#6b7280' // gray
  }
}

/** Get status color */
function getStatusColor(status: string): string {
  switch (status) {
    case 'PASS':
      return '#16a34a'
    case 'WARNING':
      return '#ca8a04'
    case 'FAIL':
      return '#dc2626'
    default:
      return '#6b7280'
  }
}

/** Create battery health gauge visualization as text */
function batteryGauge(health: number | null): string {
  if (health === null) return 'Unknown'
  const filled = Math.round(health / 10)
  const empty = 10 - filled
  return '█'.repeat(filled) + '░'.repeat(empty) + ` ${health}%`
}

export interface PDFGeneratorOptions {
  /** Include detailed diagnostics table */
  includeDetailedDiagnostics?: boolean
  /** Include market valuation section */
  includeValuation?: boolean
  /** Market valuation data */
  valuation?: MarketValuation | null
  /** Report theme */
  theme?: 'light' | 'dark'
}

/**
 * Generate PDF document definition for pdfmake.
 */
export function generatePDFDefinition(
  report: InspectionReport,
  options: PDFGeneratorOptions = {}
): TDocumentDefinitions {
  const {
    includeDetailedDiagnostics = true,
    includeValuation = true,
    valuation = null,
    theme = 'light'
  } = options

  const colors = theme === 'dark' 
    ? { bg: '#1f2937', text: '#f9fafb', muted: '#9ca3af', border: '#374151' }
    : { bg: '#ffffff', text: '#111827', muted: '#6b7280', border: '#e5e7eb' }

  const content: Content[] = []

  // ==================== HEADER ====================
  content.push({
    columns: [
      {
        stack: [
          { text: 'PhoneCheck AI', style: 'brand', color: '#2563eb' },
          { text: 'Device Inspection Report', style: 'subtitle', color: colors.muted }
        ],
        width: '*'
      },
      {
        stack: [
          { text: `Report ID: ${formatReportId(report.id)}`, style: 'small', alignment: 'right', color: colors.muted },
          { text: formatDate(report.createdAt), style: 'small', alignment: 'right', color: colors.muted }
        ],
        width: 'auto'
      }
    ],
    margin: [0, 0, 0, 20] as [number, number, number, number]
  })

  // ==================== EXECUTIVE SUMMARY ====================
  const recommendation = report.purchaseDecision.recommendation
  const recommendationText = recommendation.replace(/_/g, ' ')
  
  content.push({
    table: {
      widths: ['*'],
      body: [[{
        stack: [
          { text: 'PURCHASE RECOMMENDATION', style: 'sectionLabel', color: colors.muted },
          { 
            text: recommendationText, 
            style: 'recommendation',
            color: getRecommendationColor(recommendation)
          },
          { text: report.purchaseDecision.reasoning, style: 'body', margin: [0, 10, 0, 0] as [number, number, number, number] }
        ],
        margin: [15, 15, 15, 15] as [number, number, number, number]
      }]]
    },
    layout: {
      hLineWidth: () => 2,
      vLineWidth: () => 2,
      hLineColor: () => getRecommendationColor(recommendation),
      vLineColor: () => getRecommendationColor(recommendation)
    },
    margin: [0, 0, 0, 20] as [number, number, number, number]
  })

  // Scores summary
  const scores = report.purchaseDecision
  content.push({
    columns: [
      {
        stack: [
          { text: 'Device Score', style: 'small', color: colors.muted },
          { text: `${scores.deviceConditionScore}/100`, style: 'score' }
        ],
        width: '*'
      },
      {
        stack: [
          { text: 'Battery Score', style: 'small', color: colors.muted },
          { text: `${scores.batteryConditionScore}/100`, style: 'score' }
        ],
        width: '*'
      },
      {
        stack: [
          { text: 'Hardware Score', style: 'small', color: colors.muted },
          { text: `${scores.hardwareConditionScore}/100`, style: 'score' }
        ],
        width: '*'
      },
      {
        stack: [
          { text: 'Inspection Complete', style: 'small', color: colors.muted },
          { text: `${scores.inspectionCompleteness}%`, style: 'score' }
        ],
        width: '*'
      }
    ],
    margin: [0, 0, 0, 25] as [number, number, number, number]
  })

  // ==================== DEVICE IDENTIFICATION ====================
  content.push({ text: 'Device Identification', style: 'sectionHeader' })
  
  const deviceInfo = report.deviceInfo
  const deviceTable: TableCell[][] = [
    [{ text: 'Model', style: 'tableLabel' }, { text: deviceInfo.marketingName || deviceInfo.model || 'Unknown', style: 'tableValue' }],
    [{ text: 'OS Version', style: 'tableLabel' }, { text: deviceInfo.osVersion ?? 'Unknown', style: 'tableValue' }]
  ]
  
  // Find serial and IMEI from diagnostics
  const serialDiag = report.diagnosticResults.find(d => d.id === 'serial_number' || d.id === 'serial-number')
  const imeiDiag = report.diagnosticResults.find(d => d.id === 'imei')
  
  if (serialDiag?.value) {
    deviceTable.push([
      { text: 'Serial Number', style: 'tableLabel' }, 
      { text: maskSensitive(String(serialDiag.value)), style: 'tableValue' }
    ])
  }
  if (imeiDiag?.value) {
    deviceTable.push([
      { text: 'IMEI', style: 'tableLabel' }, 
      { text: maskSensitive(String(imeiDiag.value)), style: 'tableValue' }
    ])
  }

  content.push({
    table: {
      widths: [120, '*'],
      body: deviceTable
    },
    layout: 'lightHorizontalLines',
    margin: [0, 0, 0, 20] as [number, number, number, number]
  })

  // ==================== DIAGNOSTIC RESULTS ====================
  if (includeDetailedDiagnostics && report.diagnosticResults.length > 0) {
    content.push({ text: 'Diagnostic Results', style: 'sectionHeader' })
    
    // Summary counts
    const passed = report.diagnosticResults.filter(d => d.status === 'PASS').length
    const warnings = report.diagnosticResults.filter(d => d.status === 'WARNING').length
    const failed = report.diagnosticResults.filter(d => d.status === 'FAIL').length
    
    content.push({
      columns: [
        { text: `✓ ${passed} Passed`, color: '#16a34a', style: 'small' },
        { text: `⚠ ${warnings} Warnings`, color: '#ca8a04', style: 'small' },
        { text: `✗ ${failed} Failed`, color: '#dc2626', style: 'small' }
      ],
      margin: [0, 0, 0, 10] as [number, number, number, number]
    })

    // Diagnostics table
    const diagRows: TableCell[][] = [
      [
        { text: 'Check', style: 'tableHeader', fillColor: colors.border },
        { text: 'Value', style: 'tableHeader', fillColor: colors.border },
        { text: 'Status', style: 'tableHeader', fillColor: colors.border }
      ]
    ]

    for (const diag of report.diagnosticResults) {
      const statusSymbol = diag.status === 'PASS' ? '✓' : diag.status === 'FAIL' ? '✗' : '⚠'
      diagRows.push([
        { text: diag.name, style: 'tableValue' },
        { text: diag.value !== null ? String(diag.value) : '—', style: 'tableValue' },
        { text: `${statusSymbol} ${diag.status}`, color: getStatusColor(diag.status), style: 'tableValue' }
      ])
    }

    content.push({
      table: {
        headerRows: 1,
        widths: ['*', '*', 80],
        body: diagRows
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 20] as [number, number, number, number]
    })
  }

  // ==================== BATTERY HEALTH ====================
  if (report.batteryDiagnostics) {
    content.push({ text: 'Battery Health', style: 'sectionHeader' })
    
    const battery = report.batteryDiagnostics
    
    content.push({
      columns: [
        {
          stack: [
            { text: 'Maximum Capacity', style: 'small', color: colors.muted },
            { text: batteryGauge(battery.maximumCapacity ?? null), style: 'mono', fontSize: 12 }
          ],
          width: '*'
        },
        {
          stack: [
            { text: 'Cycle Count', style: 'small', color: colors.muted },
            { text: battery.cycleCount !== null ? String(battery.cycleCount) : 'Unknown', style: 'score' }
          ],
          width: 'auto'
        }
      ],
      margin: [0, 0, 0, 20] as [number, number, number, number]
    })
  }

  // ==================== SECURITY & OWNERSHIP ====================
  if (report.securityVerification) {
    content.push({ text: 'Security & Ownership', style: 'sectionHeader' })
    
    const sec = report.securityVerification
    const securityTable: TableCell[][] = [
      [{ text: 'Activation Lock', style: 'tableLabel' }, { text: sec.activationLockStatus, style: 'tableValue' }],
      [{ text: 'Find My iPhone', style: 'tableLabel' }, { text: sec.findMyStatus, style: 'tableValue' }],
      [{ text: 'Carrier Lock', style: 'tableLabel' }, { text: sec.carrierLockStatus, style: 'tableValue' }],
      [{ text: 'MDM Enrolled', style: 'tableLabel' }, { text: sec.mdmEnrolled ? 'Yes' : 'No', style: 'tableValue' }],
      [{ text: 'IMEI Status', style: 'tableLabel' }, { text: sec.imeiBlacklistStatus, style: 'tableValue' }]
    ]

    content.push({
      table: {
        widths: [120, '*'],
        body: securityTable
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 20] as [number, number, number, number]
    })
  }

  // ==================== MARKET VALUATION ====================
  if (includeValuation && valuation) {
    content.push({ text: 'Market Valuation', style: 'sectionHeader' })
    
    const val = valuation.estimatedValue
    
    if (val.fairValue !== null) {
      content.push({
        columns: [
          {
            stack: [
              { text: 'Fair Market Value', style: 'small', color: colors.muted },
              { text: `€${val.fairValue}`, style: 'price', color: '#2563eb' }
            ],
            width: '*'
          },
          {
            stack: [
              { text: 'Suggested Offer', style: 'small', color: colors.muted },
              { text: val.suggestedOffer ? `€${val.suggestedOffer}` : '—', style: 'price', color: '#16a34a' }
            ],
            width: '*'
          },
          {
            stack: [
              { text: 'Max Price', style: 'small', color: colors.muted },
              { text: val.maxRecommendedPrice ? `€${val.maxRecommendedPrice}` : '—', style: 'price', color: '#dc2626' }
            ],
            width: '*'
          }
        ],
        margin: [0, 0, 0, 10] as [number, number, number, number]
      })

      // Confidence indicator
      content.push({
        text: `Confidence: ${valuation.confidence.toUpperCase()} — ${valuation.confidenceReason}`,
        style: 'small',
        color: colors.muted,
        margin: [0, 0, 0, 20] as [number, number, number, number]
      })
    } else {
      content.push({
        text: 'Unable to determine market value. Check manual sources.',
        style: 'body',
        color: colors.muted,
        margin: [0, 0, 0, 20] as [number, number, number, number]
      })
    }
  }

  // ==================== ISSUES & WARNINGS ====================
  const { criticalIssues, warnings: decisionWarnings } = report.purchaseDecision
  
  if (criticalIssues.length > 0 || decisionWarnings.length > 0) {
    content.push({ text: 'Issues & Warnings', style: 'sectionHeader' })
    
    if (criticalIssues.length > 0) {
      content.push({ text: 'Critical Issues:', style: 'subsectionHeader', color: '#dc2626' })
      content.push({
        ul: criticalIssues.map(issue => ({ text: issue, style: 'listItem' })),
        margin: [0, 0, 0, 10] as [number, number, number, number]
      })
    }
    
    if (decisionWarnings.length > 0) {
      content.push({ text: 'Warnings:', style: 'subsectionHeader', color: '#ca8a04' })
      content.push({
        ul: decisionWarnings.map(warning => ({ text: warning, style: 'listItem' })),
        margin: [0, 0, 0, 10] as [number, number, number, number]
      })
    }
  }

  // ==================== DISCLAIMER ====================
  content.push({
    text: [
      { text: 'Disclaimer: ', bold: true },
      'This report contains both measured facts and AI-generated interpretations. ',
      'Fields marked with evidenceSource indicate the data origin. ',
      'AI interpretations should be verified through hands-on inspection. ',
      'PhoneCheck AI makes no guarantees about device condition or value. ',
      'Always verify security status before purchase.'
    ],
    style: 'disclaimer',
    margin: [0, 30, 0, 0] as [number, number, number, number]
  })

  return {
    content,
    defaultStyle: {
      font: 'Helvetica',
      fontSize: 10,
      color: colors.text
    },
    styles: {
      brand: {
        fontSize: 24,
        bold: true
      },
      subtitle: {
        fontSize: 12
      },
      sectionHeader: {
        fontSize: 14,
        bold: true,
        margin: [0, 15, 0, 10] as [number, number, number, number]
      },
      subsectionHeader: {
        fontSize: 11,
        bold: true,
        margin: [0, 5, 0, 5] as [number, number, number, number]
      },
      sectionLabel: {
        fontSize: 9,
        bold: true,
        margin: [0, 0, 0, 5] as [number, number, number, number]
      },
      recommendation: {
        fontSize: 28,
        bold: true
      },
      score: {
        fontSize: 20,
        bold: true
      },
      price: {
        fontSize: 18,
        bold: true
      },
      body: {
        fontSize: 10,
        lineHeight: 1.4
      },
      small: {
        fontSize: 9
      },
      mono: {
        font: 'Courier'
      },
      tableHeader: {
        fontSize: 9,
        bold: true
      },
      tableLabel: {
        fontSize: 9,
        color: colors.muted
      },
      tableValue: {
        fontSize: 10
      },
      listItem: {
        fontSize: 10,
        margin: [0, 2, 0, 2] as [number, number, number, number]
      },
      disclaimer: {
        fontSize: 8,
        color: colors.muted,
        lineHeight: 1.3
      }
    },
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 40] as [number, number, number, number],
    info: {
      title: `PhoneCheck AI Report - ${report.deviceInfo.marketingName || 'Device'}`,
      author: 'PhoneCheck AI',
      subject: 'Device Inspection Report',
      creator: 'PhoneCheck AI v1.0.0'
    }
  }
}

/**
 * Generate PDF buffer from report.
 * Uses pdfmake with virtual filesystem fonts for Electron main process.
 */
export async function generatePDFBuffer(
  report: InspectionReport,
  options: PDFGeneratorOptions = {}
): Promise<Buffer> {
  // Dynamic import for pdfmake
  const pdfMakePrinter = await import('pdfmake')
  
  // pdfmake with built-in standard fonts
  const fonts = {
    Helvetica: {
      normal: 'Helvetica',
      bold: 'Helvetica-Bold',
      italics: 'Helvetica-Oblique',
      bolditalics: 'Helvetica-BoldOblique'
    },
    Courier: {
      normal: 'Courier',
      bold: 'Courier-Bold',
      italics: 'Courier-Oblique',
      bolditalics: 'Courier-BoldOblique'
    }
  }
  
  const docDefinition = generatePDFDefinition(report, options)
  
  // Use the default export which is the PdfPrinter constructor
  const PdfPrinter = pdfMakePrinter.default || pdfMakePrinter
  const printer = new PdfPrinter(fonts)
  
  return new Promise((resolve, reject) => {
    try {
      const pdfDoc = printer.createPdfKitDocument(docDefinition)
      const chunks: Buffer[] = []
      
      pdfDoc.on('data', (chunk: Buffer) => chunks.push(chunk))
      pdfDoc.on('end', () => resolve(Buffer.concat(chunks)))
      pdfDoc.on('error', reject)
      
      pdfDoc.end()
    } catch (error) {
      reject(error)
    }
  })
}

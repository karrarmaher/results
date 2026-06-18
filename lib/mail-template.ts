import { Student } from '@/types';

export interface MailTemplateOptions {
  student: Student;
  systemName?: string;
  collegeName?: string;
  resultUrl?: string;
  academicYear?: string;
}

const COLLEGE = 'كلية الإمام الكاظم (عليه السلام)';
const SYSTEM  = 'نظام النتائج الإلكتروني';

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


export function buildResultEmailHtml(opts: MailTemplateOptions): string {
  const { student } = opts;
  const collegeName  = opts.collegeName || COLLEGE;
  const systemName   = opts.systemName  || SYSTEM;
  const isBlocked    = !!student.blocked;

  const stage  = student.stage  && student.stage  !== '—'        ? student.stage  : '—';
  const dept   = student.dept   && student.dept   !== 'غير محدد' ? student.dept   : '—';
  const branch = student.branch || '—';
  const study  = student.study  || 'صباحي';
  const year   = new Date().getFullYear();
  const academicYear = opts.academicYear || `${year - 1} – ${year}`;

  const verdictBlock = isBlocked
    ? `<table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px;">
        <tr>
          <td align="center" style="padding:22px 20px; background-color:#FFF7ED; border:1px solid #FED7AA; border-radius:12px; text-align:center;">
            <p style="margin:0 0 6px 0; font-size:13px; color:#92400E; font-weight:600;">⚠ نتيجتك محجوبة حالياً</p>
            <p style="margin:0; font-size:13px; color:#78350F; line-height:1.7;">
              يرجى مراجعة <strong>${escapeHtml(dept)}</strong> لاستكمال المتطلبات الإدارية وتفعيل نتيجتك.
            </p>
          </td>
        </tr>
      </table>`
    : '';

  const clipboardSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:inline-block;vertical-align:middle;">
    <rect x="9" y="2" width="11" height="14" rx="2" stroke="#1E3A8A" stroke-width="1.8" fill="none"/>
    <rect x="4" y="6" width="11" height="14" rx="2" stroke="#1E3A8A" stroke-width="1.8" fill="white"/>
  </svg>`;

  const codeCard = !isBlocked ? `
    <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px;">
      <tr>
        <td align="center" style="padding:22px 24px; background-color:#F8FAFC; border:1px solid #CBD5E1; border-radius:12px; text-align:center;">
          <p style="margin:0 0 14px 0; font-size:12px; color:#1E3A8A; font-weight:700; letter-spacing:1px;">كود الاستعلام الخاص بك</p>
          <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 auto; background-color:#FFFFFF; border:1.5px solid #94A3B8; border-radius:8px; padding:0;">
            <tr>
              <td style="padding:12px 20px; font-family:'Courier New',Courier,monospace; font-size:22px; font-weight:900; color:#0F172A; letter-spacing:5px; vertical-align:middle;">
                ${escapeHtml(student.code)}
              </td>
              <td style="padding:12px 14px 12px 0; border-right:1px solid #94A3B8; vertical-align:middle; text-align:center;">
                ${clipboardSvg}
              </td>
            </tr>
          </table>
          <p style="margin:14px 0 0 0; font-size:13px; color:#475569; font-weight:600;">ملاحظة: انسخ الكود واذهب إلى موقع النتائج للعرض</p>
        </td>
      </tr>
    </table>` : '';

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <title>${escapeHtml(systemName)}</title>
  <!--[if mso]><style>body,table,td,a{font-family:Arial,Helvetica,sans-serif!important;}</style><![endif]-->
  <style>
    @media screen and (max-width:600px){
      .wrap{width:100%!important;padding:10px!important;}
      .cell{padding:24px 16px!important;}
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;font-family:Arial,Helvetica,sans-serif;">

<table dir="rtl" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#F1F5F9;">
  <tr>
    <td align="center" style="padding:32px 16px;">

      <!-- Card -->
      <table class="wrap" width="580" border="0" cellpadding="0" cellspacing="0" role="presentation"
             style="width:580px;background-color:#FFFFFF;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);border:1px solid #E2E8F0;">

        <!-- Navy top bar -->
        <tr>
          <td style="height:6px;background:linear-gradient(90deg,#1E3A8A,#3B82F6,#1E3A8A);font-size:0;line-height:0;">&nbsp;</td>
        </tr>

        <!-- Header -->
        <tr>
          <td align="center" style="padding:36px 32px 28px; background-color:#FFFFFF; border-bottom:1px solid #F1F5F9;">
            <table border="0" cellpadding="0" cellspacing="0" role="presentation">
              <tr>
                <td align="center" style="padding-bottom:18px;">
                  <img src="cid:ikc-logo" alt="${escapeHtml(collegeName)}" width="72" style="display:block;width:72px;height:auto;" />
                </td>
              </tr>
              <tr>
                <td align="center">
                  <h1 style="margin:0 0 6px 0;font-size:18px;font-weight:800;color:#0F172A;text-align:center;line-height:1.4;">${escapeHtml(collegeName)}</h1>
                  <p style="margin:0;font-size:13px;color:#1E3A8A;font-weight:700;text-align:center;letter-spacing:0.5px;">${escapeHtml(systemName)}</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Divider ornament -->
        <tr>
          <td align="center" style="padding:18px 32px 0; background-color:#FFFFFF;">
            <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="width:100%;">
              <tr>
                <td style="height:1px;background-color:#E2E8F0;font-size:0;">&nbsp;</td>
                <td width="24" align="center" style="padding:0 8px;">
                  <span style="color:#1E3A8A;font-size:16px;">✦</span>
                </td>
                <td style="height:1px;background-color:#E2E8F0;font-size:0;">&nbsp;</td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td class="cell" style="padding:28px 36px 36px;">

            <!-- Greeting -->
            <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px;">
              <tr>
                <td style="text-align:right; border-right:4px solid #1E3A8A; padding-right:14px;">
                  <p style="margin:0 0 3px 0; font-size:13px; color:#64748B;">مرحباً بك،</p>
                  <h2 style="margin:0; font-size:22px; font-weight:900; color:#0F172A;">الطالب ${escapeHtml(student.name)}</h2>
                  <p style="margin:4px 0 0 0; font-size:12px; color:#94A3B8;">العام الدراسي ${escapeHtml(academicYear)}</p>
                </td>
              </tr>
            </table>

            <!-- Blocked notice -->
            ${verdictBlock}

            <!-- Student info table -->
            <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation"
                   style="margin-bottom:28px; border:1px solid #CBD5E1; border-radius:12px; overflow:hidden; border-collapse:separate;">
              ${infoRow('القسم العلمي', dept)}
              ${infoRow('المرحلة الدراسية', stage)}
              ${infoRow('نوع الدراسة', study)}
              ${infoRow('الفرع', branch, false, true)}
            </table>

            <!-- Code card -->
            ${codeCard}

            <!-- Quote -->
            <table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation">
              <tr>
                <td align="center" style="padding-top:8px; border-top:1px dashed #CBD5E1; text-align:center;">
                  <p style="margin:16px 0 0 0; font-size:12px; color:#64748B; line-height:1.8; font-style:italic;">
                    نبارك لطلبتنا جهودهم العلمية متمنين لهم مسيرة أكاديمية حافلة بالنجاح
                  </p>
                </td>
              </tr>
            </table>

          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td align="center" style="padding:20px 32px 24px; background-color:#F8FAFC; border-top:1px solid #E2E8F0; text-align:center;">
            <p style="margin:0 0 6px 0; font-size:12px; color:#334155; font-weight:700;">${escapeHtml(collegeName)}</p>
            <p style="margin:0 0 8px 0; font-size:11px; color:#64748B;">قسم تكنولوجيا المعلومات · اللجنة الامتحانية المركزية</p>
            <p style="margin:0; font-size:10px; color:#D4C9B0;">هذه الرسالة تحتوي على معلومات سرية — يُرجى عدم مشاركتها</p>
          </td>
        </tr>

        <!-- Gold bottom bar -->
        <tr>
          <td style="height:4px;background:linear-gradient(90deg,#C9A84C,#E8C96A,#C9A84C);font-size:0;line-height:0;">&nbsp;</td>
        </tr>

      </table>
    </td>
  </tr>
</table>

</body>
</html>`;
}

function infoRow(label: string, value: string, monospace = false, isLast = false): string {
  const border = isLast ? '' : 'border-bottom:1px solid #E2E8F0;';
  return `
  <tr>
    <td align="right" style="padding:13px 18px; ${border} background-color:#F8FAFC; color:#64748B; font-size:12px; width:35%; text-align:right; vertical-align:middle; white-space:nowrap;">
      ${escapeHtml(label)}
    </td>
    <td align="right" style="padding:13px 18px; ${border} color:#0F172A; font-size:13px; font-weight:700; text-align:right; vertical-align:middle; ${monospace ? "font-family:'Courier New',Courier,monospace; color:#1E3A8A;" : ''}">
      ${escapeHtml(value)}
    </td>
  </tr>`;
}

export function buildResultEmailText(opts: MailTemplateOptions): string {
  const { student } = opts;
  const collegeName = opts.collegeName || COLLEGE;
  const year = new Date().getFullYear();
  const academicYear = opts.academicYear || `${year - 1} – ${year}`;
  const lines: string[] = [];
  lines.push(`مرحباً الطالب ${student.name}،`);
  lines.push('');
  if (student.blocked) {
    lines.push('إشعار: نتيجتك محجوبة حالياً.');
    lines.push(`يرجى مراجعة القسم العلمي${student.dept && student.dept !== 'غير محدد' ? ` (${student.dept})` : ''} لاستكمال الإجراءات.`);
  } else {
    lines.push(`كود الاستعلام: ${student.code}`);
    lines.push('');
    if (opts.resultUrl) lines.push(`رابط النتيجة: ${opts.resultUrl}`);
  }
  lines.push('');
  lines.push('──────────────────────────────');
  lines.push(`الاسم: ${student.name}`);
  lines.push(`القسم: ${student.dept || '—'}`);
  lines.push(`المرحلة: ${student.stage || '—'}`);
  lines.push(`نوع الدراسة: ${student.study || 'صباحي'}`);
  lines.push(`الفرع: ${student.branch || '—'}`);
  lines.push(`العام الدراسي: ${academicYear}`);
  lines.push('──────────────────────────────');
  lines.push('');
  lines.push(`🏛️ ${collegeName}`);
  return lines.join('\n');
}

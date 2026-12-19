"""Reference-styled PDF report for an inspection record and QA decision."""

import io
import json
import os
from pathlib import Path
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from PIL import Image as PILImage, ImageOps
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, KeepTogether, LongTable, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

REPORT_LAYOUT = 'v4'
NAVY = colors.HexColor('#142C4E')
BLUE = colors.HexColor('#1E3A5F')
INK = colors.HexColor('#1E293B')
MUTED = colors.HexColor('#475569')
PALE = colors.HexColor('#F1F5F9')
STRIPE = colors.HexColor('#F8FAFC')
WHITE = colors.white
LINE = colors.HexColor('#CBD5E1')
AMBER_BG = colors.HexColor('#FEF3C7')
AMBER_INK = colors.HexColor('#B45309')
RED_BG = colors.HexColor('#FEE2E2')
RED_INK = colors.HexColor('#B91C1C')
GREEN_BG = colors.HexColor('#DCFCE7')
GREEN_INK = colors.HexColor('#15803D')

_FONT_DIR = Path(os.getenv('ROTORLOG_FONT_DIR', r'C:\Windows\Fonts'))
_FONT_FILES = {
    'RotorCalibri': _FONT_DIR / 'calibri.ttf',
    'RotorCalibri-Bold': _FONT_DIR / 'calibrib.ttf',
}
for _font_name, _font_path in _FONT_FILES.items():
    if _font_path.is_file():
        pdfmetrics.registerFont(TTFont(_font_name, str(_font_path)))
FONT = 'RotorCalibri' if 'RotorCalibri' in pdfmetrics.getRegisteredFontNames() else 'Helvetica'
FONT_BOLD = 'RotorCalibri-Bold' if 'RotorCalibri-Bold' in pdfmetrics.getRegisteredFontNames() else 'Helvetica-Bold'
pdfmetrics.registerFontFamily(FONT, normal=FONT, bold=FONT_BOLD, italic=FONT, boldItalic=FONT_BOLD)

STATUS = {
    'Approved': 'FINAL REPORT / QA APPROVED',
    'Rejected': 'FINAL REPORT / QA REJECTED',
    'Submitted for QA': 'SUBMITTED REPORT / QA DECISION PENDING',
    'Submitted to Administrator': 'RETURNED TO SHOP INCHARGE / QA ASSIGNMENT PENDING',
    'Assigned to technician': 'INSPECTION ASSIGNED / TECHNICIAN ACTION PENDING',
    'Needs Reinspection': 'REINSPECTION REQUIRED',
}


def _text(value):
    return escape(str(value if value not in (None, '') else '—')).replace('\n', '<br/>')


def _format_datetime(value):
    if not value:
        return '—'
    try:
        moment = datetime.fromisoformat(str(value).replace('Z', '+00:00'))
        if moment.tzinfo is None:
            moment = moment.replace(tzinfo=timezone.utc)
        return moment.astimezone(timezone.utc).strftime('%d %b %Y, %H:%M UTC')
    except (TypeError, ValueError):
        return str(value)


def _assessment(photos):
    labels = list(dict.fromkeys(
        photo.get('analysis', {}).get('visual_assessment', 'Unable to determine')
        for photo in photos
    ))
    return '; '.join(labels) if labels else 'No photo submitted'


def _mode(task):
    if task.get('photo_required') and task.get('measurement_required'):
        return 'Photo + measurement'
    if task.get('measurement_required'):
        return 'Measurement'
    if task.get('photo_required'):
        return 'Photo'
    return 'Physical check'


def render_inspection_report(detail, verification, storage, users, generated_at):
    output = io.BytesIO()
    report_id = f"INS-{detail['id']:04d}"
    document = SimpleDocTemplate(
        output,
        pagesize=letter,
        leftMargin=47,
        rightMargin=47,
        topMargin=57,
        bottomMargin=48,
        title='Helicopter Post-Flight and Scheduled Servicing Inspection Report',
        author='Flight Desk',
    )
    width = document.width

    body = ParagraphStyle('Body', fontName=FONT, fontSize=9.5, leading=13,
                          textColor=INK, spaceAfter=5)
    small = ParagraphStyle('Small', parent=body, fontSize=8.2, leading=10.5,
                           textColor=MUTED, spaceAfter=3)
    micro = ParagraphStyle('Micro', parent=small, fontSize=7.5, leading=9.3, spaceAfter=2)
    label = ParagraphStyle('CellLabel', parent=small, fontName=FONT_BOLD,
                           textColor=NAVY, spaceAfter=0)
    section = ParagraphStyle('Section', parent=body, fontName=FONT_BOLD,
                             fontSize=11, leading=14, textColor=NAVY,
                             spaceBefore=13, spaceAfter=6, keepWithNext=True)
    subhead = ParagraphStyle('Subhead', parent=body, fontName=FONT_BOLD,
                             fontSize=10, leading=12, textColor=NAVY,
                             spaceBefore=7, spaceAfter=4, keepWithNext=True)
    white_title = ParagraphStyle('WhiteTitle', parent=body, fontName=FONT_BOLD,
                                 fontSize=14, leading=16, textColor=WHITE, spaceAfter=4)
    white_subtitle = ParagraphStyle('WhiteSubtitle', parent=small, fontSize=9.5,
                                    leading=12, textColor=colors.HexColor('#CBD5E1'), spaceAfter=0)
    white_meta = ParagraphStyle('WhiteMeta', parent=small, fontSize=8.2, leading=11,
                                textColor=colors.HexColor('#F1F5F9'), alignment=TA_RIGHT, spaceAfter=0)
    table_head = ParagraphStyle('TableHead', parent=small, fontName=FONT_BOLD,
                                fontSize=8.2, leading=10, textColor=WHITE, spaceAfter=0)
    severity_style = ParagraphStyle('Severity', parent=small, fontName=FONT_BOLD,
                                    fontSize=9, leading=11, textColor=NAVY, spaceAfter=0)

    story = []
    aircraft, schedule, checklist = detail['aircraft'], detail['schedule'], detail['checklist']
    results = {result['task_key']: result for result in detail['results']}
    photos_by_task = {}
    for photo in detail['evidence']:
        photos_by_task.setdefault(photo['task_key'], []).append(photo)
    all_analyses = [photo.get('analysis', {}) for photo in detail['evidence']]
    models = list(dict.fromkeys(a.get('model_version', '') for a in all_analyses if a.get('model_version')))
    model_name = ', '.join(models) if models else 'No photo analysis recorded'
    status = STATUS.get(detail['status'], 'DRAFT / TECHNICIAN REVIEW PENDING')

    # Two-column dark navy title block mirrors the supplied sample report.
    title_cell = [
        Paragraph('HELICOPTER POST-FLIGHT &amp; SCHEDULED<br/>SERVICING INSPECTION REPORT', white_title),
        Paragraph('AI-Assisted Visual Compliance &amp; Maintenance Verification Record', white_subtitle),
    ]
    meta_cell = [
        Paragraph(f'<b>REPORT ID:</b> {_text(report_id)}', white_meta),
        Paragraph(f'<b>DATE:</b> {_text(_format_datetime(generated_at))}', white_meta),
        Paragraph(f'<b>CHECKLIST:</b> {_text(checklist.get("source", "Inspection checklist"))}', white_meta),
        Paragraph(f'<b>AI MODEL:</b> {_text(model_name)}', white_meta),
    ]
    banner = Table([[title_cell, meta_cell]], colWidths=[width * .61, width * .39], hAlign='LEFT')
    banner.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), NAVY),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ('TOPPADDING', (0, 0), (-1, -1), 12),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
    ]))
    story.extend([banner, Spacer(1, 8)])

    status_style = small
    status_color = RED_INK if detail['status'] in ('Rejected', 'Needs Reinspection') else GREEN_INK if detail['status'] == 'Approved' else AMBER_INK
    status_bg = RED_BG if detail['status'] in ('Rejected', 'Needs Reinspection') else GREEN_BG if detail['status'] == 'Approved' else AMBER_BG
    status_style = ParagraphStyle('Status', parent=small, fontName=FONT_BOLD, textColor=status_color, spaceAfter=0)
    status_table = Table([[Paragraph(_text(status), status_style)]], hAlign='LEFT')
    status_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), status_bg), ('BOX', (0, 0), (-1, -1), .4, status_bg),
        ('LEFTPADDING', (0, 0), (-1, -1), 7), ('RIGHTPADDING', (0, 0), (-1, -1), 7),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    story.extend([status_table, Spacer(1, 4), Paragraph('Demonstration inspection record. AI observations support human review.', small)])

    def section_heading(text):
        story.append(Paragraph(_text(text.upper()), section))

    def grid(rows, widths, header=False, repeat=1):
        data = []
        for ri, row in enumerate(rows):
            cells = []
            for ci, value in enumerate(row):
                if header and ri == 0:
                    sty = table_head
                elif len(row) == 2 and ri == 0:
                    sty = label
                elif len(row) == 4 and ci in (0, 2):
                    sty = label
                else:
                    sty = small
                cells.append(Paragraph(_text(value), sty))
            data.append(cells)
        tbl = LongTable(data, colWidths=[width * x for x in widths], repeatRows=repeat if header else 0,
                        splitByRow=1, hAlign='LEFT')
        rules = [
            ('GRID', (0, 0), (-1, -1), .35, LINE),
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ]
        if header:
            rules += [('BACKGROUND', (0, 0), (-1, 0), BLUE),
                      ('ROWBACKGROUNDS', (0, 1), (-1, -1), [WHITE, STRIPE])]
        elif len(rows[0]) == 4:
            for row_index in range(len(rows)):
                rules.append(('BACKGROUND', (0, row_index), (0, row_index), PALE))
                rules.append(('BACKGROUND', (2, row_index), (2, row_index), PALE))
        tbl.setStyle(TableStyle(rules))
        story.append(tbl)

    # 1. Aircraft and servicing metadata
    section_heading('1. Aircraft & Servicing Metadata')
    metadata = [
        ('Aircraft Registration:', aircraft.get('registration'), 'Total Airframe Hours:', f"{aircraft.get('hours', '—')} Hrs"),
        ('Servicing Schedule:', schedule.get('name'), 'Hours at Inspection:', f"{detail.get('hours_at_open', '—')} Hrs"),
        ('Inspected By (Tech):', users.get(detail.get('technician_id'), 'Unassigned'), 'Overall Status:', status),
        ('Checklist Revision:', f"Version {checklist.get('version', '—')}", 'Aircraft / Serial:', f"{aircraft.get('manufacturer', '')} {aircraft.get('model', '')} / {aircraft.get('serial', '—')}"),
    ]
    grid(metadata, (.19, .31, .19, .31))

    # 2. Checklist results, with one row for every applicable checklist item.
    section_heading('2. Checklist Evaluation Summary')
    rows = [('Check', 'Inspection Requirement', 'Mode', 'AI Evaluation', 'Tech Check', 'Status')]
    for index, task in enumerate(checklist['tasks'], 1):
        key = task['key']
        photos = photos_by_task.get(key, [])
        result = results.get(key, {})
        assessment = _assessment(photos)
        defects = []
        for photo in photos:
            for finding in photo.get('analysis', {}).get('possible_defects', []):
                if isinstance(finding, dict):
                    defects.append(finding.get('defect') or finding.get('description') or 'Possible finding')
                elif finding:
                    defects.append(str(finding))
        ai_text = '; '.join(dict.fromkeys(defects)) if defects else assessment
        technician = result.get('outcome') or ('Reviewed for QA' if detail['status'] in ('Submitted to Administrator', 'Submitted for QA', 'Needs Reinspection', 'Approved', 'Rejected') else 'Awaiting technician')
        if result.get('comments'):
            technician += f"; Technician comment: {result['comments']}"
        if task.get('measurement_required') and result.get('measurement_value'):
            technician += f"; {result['measurement_value']} {result.get('measurement_unit') or ''}".strip()
        if not task.get('photo_required') and not photos:
            ai_text = 'No photo analysis required'
        if result.get('outcome') in ('Fail', 'Requires Further Inspection') or any(p.get('analysis', {}).get('visual_assessment') == 'Possible defect detected' for p in photos):
            row_status = 'OBSERVATION'
        elif photos and all(p.get('analysis', {}).get('visual_assessment') == 'No visible issue identified' for p in photos):
            row_status = 'PASS'
        elif result.get('outcome') == 'Pass':
            row_status = 'PASS'
        elif not photos and not result:
            row_status = 'PENDING'
        else:
            row_status = 'REVIEW'
        rows.append((str(index), task.get('description') or task.get('component'), _mode(task), ai_text, technician, row_status))
    grid(rows, (.075, .275, .105, .225, .18, .14), header=True)
    if verification.get('missing'):
        story.append(Spacer(1, 5))
        story.append(Paragraph(f"<b>STILL REQUIRED:</b> {_text('; '.join(verification['missing']))}", small))
    if verification.get('flags'):
        story.append(Paragraph(f"<b>OPEN REVIEW ITEMS:</b> {_text('; '.join(verification['flags']))}", small))

    # 3. Photo-backed findings and evidence per checklist component.
    section_intro = [Paragraph(_text('3. Detailed Observations & Photographic Evidence'.upper()), section)]
    first_detail_group = True
    image_number = 0
    for task in checklist['tasks']:
        photos = photos_by_task.get(task['key'], [])
        result = results.get(task['key'], {})
        task_intro = [Paragraph(_text(f"{task.get('component', 'Inspection item')} — {task.get('description', '')}"), subhead)]
        if task.get('reference'):
            task_intro.append(Paragraph(f"<b>Inspection reference:</b> {_text(task['reference'])}", small))
        if result.get('measurement_value'):
            measurement = f"{result.get('measurement_value')} {result.get('measurement_unit') or ''}".strip()
            task_intro.append(Paragraph(f"<b>Recorded measurement:</b> {_text(measurement)}  <b>Tool ID:</b> {_text(result.get('instrument_id'))}  <b>Calibration:</b> {_text(result.get('calibration_status'))}", body))
        if result.get('outcome') or result.get('comments'):
            task_intro.append(Paragraph(f"<b>Technician check:</b> {_text(result.get('outcome') or 'Recorded')}", body))
        if result.get('comments'):
            task_intro.append(Paragraph(f"<b>Technician comment:</b> {_text(result.get('comments'))}", body))
        if not photos:
            task_intro.append(Paragraph('No photographic evidence attached to this checklist item.', small))
            story.extend(section_intro + task_intro)
            section_intro = []
            first_detail_group = False
        for photo in photos:
            image_number += 1
            analysis = photo.get('analysis', {})
            assessment = analysis.get('visual_assessment', 'Unable to determine')
            defects = analysis.get('possible_defects', [])
            severity = next((d.get('severity') for d in defects if isinstance(d, dict) and d.get('severity')), '')
            task_name = task.get('component') or task.get('description') or 'CHECKLIST ITEM'
            finding_title = f"{task_name.upper()} — {assessment.upper()}" + (f" — {severity.upper()}" if severity else '')
            bg, fg = (RED_BG, RED_INK) if assessment == 'Possible defect detected' else (GREEN_BG, GREEN_INK) if assessment == 'No visible issue identified' else (AMBER_BG, AMBER_INK)
            head = Table([[Paragraph(_text(finding_title), ParagraphStyle(f'Finding{image_number}', parent=severity_style, textColor=fg))]], hAlign='LEFT')
            head.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), bg), ('BOX', (0, 0), (-1, -1), .4, bg),
                ('LEFTPADDING', (0, 0), (-1, -1), 7), ('RIGHTPADDING', (0, 0), (-1, -1), 7),
                ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
            ]))
            card = [head, Spacer(1, 4)]
            card.append(Paragraph(f"<b>Component / Zone:</b> {_text(task.get('component'))}", body))
            card.append(Paragraph(f"<b>AI Vision Finding:</b> {_text(assessment)}", body))
            if defects:
                for finding in defects:
                    if isinstance(finding, dict):
                        description = finding.get('description') or finding.get('defect') or 'Finding details not supplied.'
                        confidence = finding.get('confidence')
                        confidence_text = f" (model confidence: {confidence})" if confidence not in (None, '') else ''
                        card.append(Paragraph(f"<b>{_text(finding.get('defect') or 'Observation')}:</b> {_text(description)}{_text(confidence_text)}", body))
                        if finding.get('recommended_action'):
                            card.append(Paragraph(f"<b>Document-based suggested next step:</b> {_text(finding['recommended_action'])}", body))
                            if finding.get('recommendation_source'):
                                card.append(Paragraph(f"<b>Reference:</b> {_text(finding['recommendation_source'])}", small))
                    else:
                        card.append(Paragraph(_text(finding), body))
            if result.get('comments'):
                card.append(Paragraph(f"<b>Technician Remark:</b> {_text(result['comments'])}", body))
            timestamp = _format_datetime(photo.get('uploaded_at'))
            card.append(Paragraph(f"<b>Evidence record:</b> {_text(timestamp)}  |  { 'QA review recorded' if photo.get('reviewed') else 'QA review pending'}", small))
            card.append(Paragraph(f"<b>AI model:</b> {_text(analysis.get('model_version', 'Unknown'))}  <b>Image quality:</b> {_text(analysis.get('image_quality', 'Unknown'))}", small))
            limitation = analysis.get('limitations') or 'Photo-based observation; physical verification may be required.'
            card.append(Paragraph(f"<b>Limitations:</b> {_text(limitation)}", small))
            try:
                with PILImage.open(Path(storage) / photo['filename']) as original:
                    image = ImageOps.exif_transpose(original).convert('RGB')
                    image.thumbnail((1100, 820))
                    jpeg = io.BytesIO()
                    image.save(jpeg, format='JPEG', quality=88)
                    jpeg.seek(0)
                    scale = min((width - 12) / image.width, 260 / image.height)
                    card.extend([Spacer(1, 3), Image(jpeg, width=image.width * scale, height=image.height * scale, hAlign='LEFT')])
            except (OSError, ValueError):
                card.append(Paragraph('Original photo unavailable.', small))
            lead = section_intro + task_intro if first_detail_group else task_intro
            story.append(KeepTogether(lead + card + [Spacer(1, 8)]))
            section_intro = []
            task_intro = []
            first_detail_group = False

    # 4. Accurate workflow and audit events, without claiming unimplemented stages.
    section_heading('4. Visual Inspection Pipeline & Audit Traceability')
    pipeline = (
        '1. Scheduled inspection opened from the aircraft programme.  '
        '2. Technician captured and uploaded checklist evidence.  '
        '3. AI generated photo-based observations.  '
        '4. Technician returned the completed package to the Shop Incharge, who assigned a QA reviewer.  '
        '5. If QA requests reinspection, the reviewer assigns a technician and records comments; the technician '
        'updates the checklist and returns it directly to that QA reviewer.  '
        '6. QA records the final decision. Evidence, comments, report generation, and workflow actions are recorded in the audit trail.'
    )
    story.append(Paragraph(_text(pipeline), small))
    events = []
    for event in sorted(detail.get('audit', []), key=lambda event: event.get('id', 0)):
        action = event.get('action') or '—'
        if action == 'submitted to administrator':
            action = 'Returned to Shop Incharge'
        raw_detail = event.get('detail') or '—'
        if action == 'report generated':
            event_detail = 'Inspection PDF generated'
        elif action in ('evidence uploaded', 'AI finding reviewed') and str(raw_detail).isdigit():
            event_detail = f"Photo {raw_detail} {'uploaded' if action == 'evidence uploaded' else 'reviewed'}"
        elif action == 'assigned' and str(raw_detail).isdigit():
            event_detail = f"Assigned to {users.get(int(raw_detail), f'User {raw_detail}')}"
        elif action == 'assigned to QA' and str(raw_detail).isdigit():
            event_detail = f"Assigned to QA reviewer {users.get(int(raw_detail), f'User {raw_detail}')}"
        elif action == 'task saved':
            try:
                saved = json.loads(raw_detail)
                task = next((item for item in checklist.get('tasks', []) if item.get('key') == saved.get('task')), {})
                task_name = task.get('component') or task.get('description') or saved.get('task') or 'Checklist item'
                task_result = saved.get('result') or {}
                event_detail = f"{task_name}: {task_result.get('outcome') or 'updated'}"
                if task_result.get('comments'):
                    event_detail += f". Technician comment: {task_result['comments']}"
                if task_result.get('measurement_value'):
                    event_detail += f". Measurement: {task_result['measurement_value']} {task_result.get('measurement_unit') or ''}".rstrip()
            except (TypeError, ValueError):
                event_detail = raw_detail
        else:
            event_detail = raw_detail
        events.append((_format_datetime(event.get('created_at')), action,
                       users.get(event.get('user_id'), f"User {event.get('user_id')}"), event_detail))
    if events:
        grid([('Timestamp', 'Recorded action', 'Account', 'Details'), *events], (.25, .21, .19, .35), header=True)
    else:
        story.append(Paragraph('No audit events recorded.', small))

    # 5. Workflow decision, not a return-to-service certificate.
    section_heading('5. Rectification & Airworthiness Sign-Off')
    if detail.get('reviews'):
        review_rows = [('Decision', 'QA Inspector', 'Date / UTC', 'QA Comments')]
        for review in detail['reviews']:
            review_rows.append((review.get('decision'), users.get(review.get('user_id'), 'QA reviewer'), _format_datetime(review.get('created_at')), review.get('comments') or 'No comments recorded.'))
        grid(review_rows, (.20, .22, .23, .35), header=True)
    else:
        story.append(Paragraph('QA decision pending. The technician submission is not a final QA decision.', body))
    technician = users.get(detail.get('technician_id'), 'Unassigned')
    story.append(Spacer(1, 7))
    grid([
        ('Inspecting Technician', 'QA Reviewer / Decision'),
        (technician, 'Recorded above' if detail.get('reviews') else 'Pending'),
    ], (.5, .5))
    notice_style = ParagraphStyle('Notice', parent=small, fontSize=8, leading=10.5, textColor=MUTED)
    notice = Table([[Paragraph('<b>IMPORTANT:</b> AI visual findings are decision-support observations. This demonstration PDF records inspection evidence and the application QA workflow; it is not an aircraft maintenance release or airworthiness certification.', notice_style)]], hAlign='LEFT')
    notice.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), STRIPE), ('BOX', (0, 0), (-1, -1), .4, LINE),
        ('LEFTPADDING', (0, 0), (-1, -1), 8), ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 7), ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
    ]))
    story.append(notice)

    def decorate(page, doc):
        page_width, page_height = letter
        page.setFillColor(NAVY)
        page.setFont(FONT_BOLD, 9)
        page.drawString(47, page_height - 30, 'Flight Desk')
        page.setFont(FONT, 8)
        page.drawRightString(page_width - 47, page_height - 30, report_id)
        page.setStrokeColor(LINE)
        page.setLineWidth(.5)
        page.line(47, page_height - 38, page_width - 47, page_height - 38)
        page.line(47, 38, page_width - 47, 38)
        page.setFillColor(MUTED)
        page.setFont(FONT, 7.5)
        page.drawString(47, 25, 'Demonstration inspection record')
        page.drawRightString(page_width - 47, 25, f'Page {doc.page}')

    document.build(story, onFirstPage=decorate, onLaterPages=decorate)
    return output.getvalue()

"""Client-ready PDF scope document built from the current (edited) brief."""

import io
import re
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from models.export import ExportBrief

router = APIRouter()

FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
FONT, FONT_BOLD, FONT_MONO = "Helvetica", "Helvetica-Bold", "Courier"
try:  # DejaVu covers quotes, dashes, ☐/☑ and non-Latin text
    pdfmetrics.registerFont(TTFont("DejaVu", str(FONT_DIR / "DejaVuSans.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVu-Bold", str(FONT_DIR / "DejaVuSans-Bold.ttf")))
    pdfmetrics.registerFont(TTFont("DejaVuMono", str(FONT_DIR / "DejaVuSansMono.ttf")))
    FONT, FONT_BOLD, FONT_MONO = "DejaVu", "DejaVu-Bold", "DejaVuMono"
except Exception:  # pragma: no cover - fall back to core fonts
    pass

GREEN = colors.HexColor("#15803D")
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#6B7280")
LINE = colors.HexColor("#E5E7EB")
LABELS = {
    "confirmed": ("Confirmed requirements", colors.HexColor("#15803D"), colors.HexColor("#F0FDF4")),
    "unclear": ("Unclear wording: to be defined by the client", colors.HexColor("#A16207"), colors.HexColor("#FEFCE8")),
    "missing": ("Missing decisions", colors.HexColor("#BE123C"), colors.HexColor("#FFF1F2")),
    "excluded": ("Out of scope", colors.HexColor("#52525B"), colors.HexColor("#F4F4F5")),
}

S = {
    "title": ParagraphStyle("title", fontName=FONT_BOLD, fontSize=20, leading=25, textColor=INK, spaceAfter=2),
    "meta": ParagraphStyle("meta", fontName=FONT, fontSize=8.5, leading=12, textColor=MUTED),
    "h2": ParagraphStyle("h2", fontName=FONT_BOLD, fontSize=12.5, leading=16, textColor=INK, spaceBefore=12, spaceAfter=6),
    "body": ParagraphStyle("body", fontName=FONT, fontSize=9.5, leading=13.5, textColor=INK, alignment=TA_LEFT),
    "small": ParagraphStyle("small", fontName=FONT, fontSize=8, leading=11, textColor=MUTED),
    "quote": ParagraphStyle("quote", fontName=FONT_MONO, fontSize=9, leading=13.5, textColor=INK),
    "cell": ParagraphStyle("cell", fontName=FONT, fontSize=9, leading=12, textColor=INK),
    "cellb": ParagraphStyle("cellb", fontName=FONT_BOLD, fontSize=9, leading=12, textColor=INK),
}


def p(text: str, style: str = "body") -> Paragraph:
    return Paragraph(escape(text).replace("\n", "<br/>"), S[style])


def section_table(rows: list[list], tint: colors.Color, accent: colors.Color, widths: list[float]) -> Table:
    t = Table(rows, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), tint),
        ("TEXTCOLOR", (0, 0), (-1, 0), accent),
        ("LINEBELOW", (0, 0), (-1, 0), 1, accent),
        ("LINEBELOW", (0, 1), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def build_pdf(b: ExportBrief) -> bytes:
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                            topMargin=16 * mm, bottomMargin=16 * mm, title=b.title, author="BriefReady")
    width = A4[0] - 36 * mm
    story: list = []

    story.append(Paragraph('<font color="#15803D">■</font> BRIEFREADY · PROJECT SCOPE DRAFT', S["meta"]))
    story.append(Spacer(1, 4))
    story.append(p(b.title, "title"))
    story.append(p(
        f"Prepared {datetime.now(timezone.utc):%d %B %Y}. Confirmed points quote the client's exact words; "
        "anything not stated is marked 'To be confirmed'. Nothing has been assumed.", "meta"))

    story.append(p("Original request", "h2"))
    q = Table([[p(f"“{b.request}”", "quote")]], colWidths=[width])
    q.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F9FAFB")),
        ("LINEBEFORE", (0, 0), (0, -1), 3, GREEN),
        ("LEFTPADDING", (0, 0), (-1, -1), 9), ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    story.append(q)

    for label, (title, accent, tint) in LABELS.items():
        pts = [x for x in b.points if x.label == label]
        if not pts:
            continue
        rows = [[p("Topic", "cellb"), p("Detail", "cellb"), p("Client wording", "cellb")]]
        for x in pts:
            detail = x.value + (f"\n{x.note}" if label == "unclear" and x.note else "")
            rows.append([p(x.topic, "cellb"), p(detail, "cell"),
                         p(f"“{x.quote}”" if x.quote else "Not stated", "small" if not x.quote else "cell")])
        story.append(KeepTogether([p(f"{title} ({len(pts)})", "h2"),
                                   section_table(rows, tint, accent, [0.22 * width, 0.43 * width, 0.35 * width])]))

    if b.checklist:
        story.append(p("Deliverables checklist", "h2"))
        for c in b.checklist:
            story.append(p(f"{'☑' if c.done else '☐'}  {c.text}"))
            story.append(Spacer(1, 2))

    if b.questions:
        story.append(p("Questions for the client", "h2"))
        for i, qn in enumerate(b.questions, 1):
            tag = " (answered)" if qn.answered else f" [{qn.priority.capitalize()}]"
            story.append(p(f"{i}. {qn.text}{tag}"))
            story.append(Spacer(1, 3))

    if b.replies:
        story.append(p("Client replies received", "h2"))
        for r in b.replies:
            story.append(p(f"“{r}”", "quote"))
            story.append(Spacer(1, 4))

    story.append(Spacer(1, 14))
    story.append(p("Client sign-off: ______________________    Date: ____________", "body"))

    def footer(canvas, _doc):
        canvas.saveState()
        canvas.setFont(FONT, 7.5)
        canvas.setFillColor(MUTED)
        canvas.drawString(18 * mm, 9 * mm, "Draft brief generated with BriefReady")
        canvas.drawRightString(A4[0] - 18 * mm, 9 * mm, f"Page {_doc.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    return buf.getvalue()


@router.post("/export/pdf")
async def export_pdf(brief: ExportBrief):
    data = build_pdf(brief)
    slug = re.sub(r"[^a-z0-9]+", "-", brief.title.lower()).strip("-")[:60] or "brief"
    return StreamingResponse(
        io.BytesIO(data),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{slug}.pdf"'},
    )

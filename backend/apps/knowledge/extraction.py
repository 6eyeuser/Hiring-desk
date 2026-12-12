"""Extract plain text with page and heading metadata from supported files."""

import io
import re
from dataclasses import dataclass, field
from pathlib import Path

from docx import Document as DocxDocument
from pypdf import PdfReader


class ExtractionError(Exception):
    pass


@dataclass
class ExtractedSection:
    text: str
    page: int | None = None
    heading: str = ""


@dataclass
class ExtractedDocument:
    sections: list[ExtractedSection] = field(default_factory=list)
    page_count: int | None = None

    @property
    def text(self) -> str:
        return "\n\n".join(section.text for section in self.sections)


def extract_pdf(content: bytes) -> ExtractedDocument:
    reader = PdfReader(io.BytesIO(content))
    sections = []
    for number, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        if text:
            sections.append(ExtractedSection(text=text, page=number))
    if not sections:
        raise ExtractionError("This PDF has no extractable text. Scanned PDFs are not supported.")
    return ExtractedDocument(sections=sections, page_count=len(reader.pages))


def extract_docx(content: bytes) -> ExtractedDocument:
    document = DocxDocument(io.BytesIO(content))
    sections = []
    heading = ""
    buffer: list[str] = []
    for paragraph in document.paragraphs:
        text = paragraph.text.strip()
        if not text:
            continue
        style = (paragraph.style.name or "").lower()
        if style.startswith("heading"):
            if buffer:
                sections.append(ExtractedSection(text="\n".join(buffer), heading=heading))
                buffer = []
            heading = text
        else:
            buffer.append(text)
    if buffer:
        sections.append(ExtractedSection(text="\n".join(buffer), heading=heading))
    if not sections:
        raise ExtractionError("This document has no readable paragraphs.")
    return ExtractedDocument(sections=sections)


def extract_text(content: bytes) -> ExtractedDocument:
    text = content.decode("utf-8", errors="replace")
    sections = []
    heading = ""
    buffer: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("#"):
            if buffer:
                sections.append(ExtractedSection(text="\n".join(buffer), heading=heading))
                buffer = []
            heading = stripped.lstrip("#").strip()
        elif not stripped:
            if buffer:
                sections.append(ExtractedSection(text="\n".join(buffer), heading=heading))
                buffer = []
        else:
            buffer.append(stripped)
    if buffer:
        sections.append(ExtractedSection(text="\n".join(buffer), heading=heading))
    if not sections:
        raise ExtractionError("This file has no readable text.")
    return ExtractedDocument(sections=sections)


def extract(filename: str, content: bytes) -> ExtractedDocument:
    suffix = Path(filename).suffix.lower()
    if suffix == ".pdf":
        return extract_pdf(content)
    if suffix == ".docx":
        return extract_docx(content)
    if suffix in {".txt", ".md"}:
        return extract_text(content)
    raise ExtractionError("Only PDF, DOCX, TXT and MD files are supported.")


def split_sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text.replace("\n", " "))
    return [part.strip() for part in parts if part.strip()]

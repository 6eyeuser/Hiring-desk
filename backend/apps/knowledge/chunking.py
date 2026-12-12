"""Split extracted sections into overlapping, sentence-aligned chunks."""

from dataclasses import dataclass

from apps.knowledge.extraction import ExtractedDocument, split_sentences

TARGET_TOKENS = 210
OVERLAP_TOKENS = 30


def estimate_tokens(text: str) -> int:
    return max(1, int(len(text.split()) * 1.3))


@dataclass
class Chunk:
    ordinal: int
    text: str
    page: int | None
    heading: str
    token_count: int


def chunk_document(document: ExtractedDocument) -> list[Chunk]:
    chunks: list[Chunk] = []
    ordinal = 0
    for section in document.sections:
        sentences = split_sentences(section.text)
        current: list[str] = []
        current_tokens = 0
        for sentence in sentences:
            sentence_tokens = estimate_tokens(sentence)
            if current and current_tokens + sentence_tokens > TARGET_TOKENS:
                text = " ".join(current)
                chunks.append(
                    Chunk(
                        ordinal=ordinal,
                        text=text,
                        page=section.page,
                        heading=section.heading,
                        token_count=estimate_tokens(text),
                    )
                )
                ordinal += 1
                overlap: list[str] = []
                overlap_tokens = 0
                for previous in reversed(current):
                    previous_tokens = estimate_tokens(previous)
                    if overlap_tokens + previous_tokens > OVERLAP_TOKENS:
                        break
                    overlap.insert(0, previous)
                    overlap_tokens += previous_tokens
                current = overlap
                current_tokens = overlap_tokens
            current.append(sentence)
            current_tokens += sentence_tokens
        if current:
            text = " ".join(current)
            chunks.append(
                Chunk(
                    ordinal=ordinal,
                    text=text,
                    page=section.page,
                    heading=section.heading,
                    token_count=estimate_tokens(text),
                )
            )
            ordinal += 1
    return chunks

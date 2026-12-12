"""BM25 retrieval over document chunks.

The index is rebuilt lazily whenever the chunk table changes. A version
counter would need signals; comparing count and max id is simpler and just
as reliable for this small corpus.
"""

import re
from dataclasses import dataclass

from django.conf import settings
from django.db.models import Count
from rank_bm25 import BM25Okapi

from apps.knowledge.models import DocumentChunk

STOPWORDS = {
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "has",
    "have",
    "how",
    "i",
    "in",
    "is",
    "it",
    "its",
    "of",
    "on",
    "or",
    "that",
    "the",
    "their",
    "this",
    "to",
    "was",
    "were",
    "what",
    "when",
    "where",
    "which",
    "who",
    "will",
    "with",
    "you",
    "your",
    "we",
    "our",
    "can",
    "do",
    "does",
    "if",
    "not",
    "but",
}


def stem(word: str) -> str:
    for suffix in ("ing", "ity", "ed", "es", "s"):
        if len(word) > len(suffix) + 3 and word.endswith(suffix):
            return word[: -len(suffix)]
    return word


def tokenize(text: str) -> list[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return [stem(word) for word in words if word not in STOPWORDS and len(word) > 1]


@dataclass
class Hit:
    chunk_id: int
    document_id: int
    title: str
    page: int | None
    heading: str
    text: str
    score: float

    @property
    def source_id(self) -> str:
        return f"doc:{self.document_id}#chunk:{self.chunk_id}"


_index = None
_index_signature = None


def _signature():
    aggregate = DocumentChunk.objects.aggregate(count=Count("id"))
    newest = DocumentChunk.objects.order_by("-id").values_list("id", flat=True).first()
    return (aggregate["count"], newest)


def _build_index():
    global _index, _index_signature
    chunks = list(DocumentChunk.objects.select_related("document").order_by("id"))
    corpus = [tokenize(chunk.text) for chunk in chunks]
    _index = (BM25Okapi(corpus) if corpus else None, chunks)
    _index_signature = _signature()
    return _index


def _get_index():
    global _index
    if _index is None or _index_signature != _signature():
        return _build_index()
    return _index


def search(query: str, k: int = 5) -> list[Hit]:
    tokens = tokenize(query)
    if not tokens:
        return []
    bm25, chunks = _get_index()
    if bm25 is None:
        return []
    scores = bm25.get_scores(tokens)
    ranked = sorted(zip(chunks, scores, strict=False), key=lambda pair: pair[1], reverse=True)[:k]
    hits = []
    for chunk, raw_score in ranked:
        normalized = raw_score / (raw_score + 3) if raw_score > 0 else 0.0
        if normalized < settings.RETRIEVAL_MIN_SCORE:
            continue
        hits.append(
            Hit(
                chunk_id=chunk.id,
                document_id=chunk.document_id,
                title=chunk.document.title,
                page=chunk.page,
                heading=chunk.heading,
                text=chunk.text,
                score=round(normalized, 4),
            )
        )
    return hits

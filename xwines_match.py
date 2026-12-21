"""Load an X-Wines wine CSV and find the best matches for a name or a label reading.

Works with any X-Wines version (Test 100, Slim 1K, Full 100K): they share the
same columns. Matching is plain fuzzy text search, no ML:

1. Candidates: rapidfuzz token-set search over "winery + wine name", plus every
   wine that has a word starting with one of the query's words (so an
   unfinished word such as "tillu" still finds "Tilleuls").
2. Rerank: for every query word, how well it matches the wine's best word
   (exact, prefix, or fuzzy), and how much of the wine's name the query covers.
"""

from __future__ import annotations

import ast
import math
import re
import unicodedata
from collections import defaultdict
from dataclasses import dataclass, field

import pandas as pd
from rapidfuzz import fuzz, process

# Short connecting words that appear in many names and say nothing about which wine it is.
STOPWORDS = {
    "de", "des", "du", "la", "le", "les", "l", "d", "di", "del", "della", "dei", "da", "do", "dos",
    "das", "y", "e", "et", "and", "the", "of", "von", "vom", "der", "den", "st", "san", "santa",
}


# Grape aliases that are also everyday label words.
GRAPE_EXCLUDE = {("blanc",), ("noir",), ("rose",), ("tinto",), ("branco",), ("bianco",), ("rosso",)}

# Words that tell sibling wines apart. If the query has one word of a group and the wine has a
# different one (Branco vs Tinto, Spätlese vs Kabinett), they are different wines.
CONFLICT_GROUPS = [
    {"red", "rouge", "rosso", "tinto", "white", "blanc", "blanche", "bianco", "branco", "blanco", "weiss",
     "rose", "rosado", "rosato", "orange"},
    {"brut", "extra", "nature", "zero", "demi", "sec", "dry", "trocken", "halbtrocken", "feinherb", "dulce",
     "doux", "sweet", "amabile", "dolce", "lieblich"},
    {"kabinett", "spatlese", "auslese", "beerenauslese", "trockenbeerenauslese", "eiswein"},
    {"crianza", "reserva", "riserva", "reserve", "gran", "superiore", "classico"},
    {"ruby", "tawny", "vintage", "lbv", "colheita"},
]
_CONFLICT_OF = {w: i for i, g in enumerate(CONFLICT_GROUPS) for w in g}

# Colour groups that cannot be confused with each other.
COLOURS = {"red", "white", "rose", "sparkling"}


def norm(text: str) -> str:
    """Lowercase, strip accents, niqqud and punctuation: 'Château d'Yquem' -> 'chateau d yquem'."""
    text = unicodedata.normalize("NFKD", str(text or ""))
    text = "".join(c for c in text if not unicodedata.combining(c))
    # Keep Latin letters, digits and Hebrew letters (some X-Wines Israeli entries carry Hebrew names).
    text = re.sub(r"[^0-9a-z\u05d0-\u05ea]+", " ", text.lower())
    return " ".join(text.split())


def tokens(text: str) -> list[str]:
    return [t for t in norm(text).split() if t not in STOPWORDS]


def parse_list(value) -> list:
    if isinstance(value, list):
        return value
    try:
        out = ast.literal_eval(str(value))
        return list(out) if isinstance(out, (list, tuple)) else []
    except (ValueError, SyntaxError):
        return []


@dataclass
class Wine:
    wine_id: int
    name: str
    winery: str
    country: str
    region: str
    wine_type: str
    grapes: list[str]
    vintages: list
    full_tokens: list[str] = field(default_factory=list)
    full_norm: str = ""

    @property
    def label(self) -> str:
        return f"{self.winery} | {self.name}"


@dataclass
class Match:
    wine: Wine
    score: float
    recall: float = 0.0  # how fully the query's words are found in this wine (0-100)


class XWines:
    def __init__(self, csv_path: str):
        df = pd.read_csv(csv_path)
        missing = {"WineID", "WineName", "WineryName"} - set(df.columns)
        if missing:
            raise SystemExit(f"{csv_path} is not an X-Wines wine file: missing columns {missing}")
        self.wines: list[Wine] = []
        for r in df.itertuples(index=False):
            w = Wine(
                wine_id=int(r.WineID),
                name=str(r.WineName),
                winery=str(r.WineryName),
                country=str(getattr(r, "Country", "") or ""),
                region=str(getattr(r, "RegionName", "") or ""),
                wine_type=str(getattr(r, "Type", "") or ""),
                grapes=[str(g) for g in parse_list(getattr(r, "Grapes", "[]"))],
                vintages=parse_list(getattr(r, "Vintages", "[]")),
            )
            w.full_tokens = tokens(f"{w.winery} {w.name}")
            w.full_norm = " ".join(w.full_tokens)
            self.wines.append(w)
        self.by_id = {w.wine_id: w for w in self.wines}
        self._choices = [w.full_norm for w in self.wines]
        # word -> wines containing it; used for prefix lookup and word rarity
        self._word_index: dict[str, set[int]] = defaultdict(set)
        for i, w in enumerate(self.wines):
            for t in set(w.full_tokens):
                self._word_index[t].add(i)
        self._sorted_words = sorted(self._word_index)
        # Grape names that appear in the Grapes column, as word tuples ("pinot", "noir"),
        # indexed by first word. Used to spot conflicts such as Merlot vs Carmenere.
        self._grapes: dict[str, set[tuple[str, ...]]] = defaultdict(set)
        for w in self.wines:
            for g in w.grapes:
                for alias in str(g).split("/"):
                    t = tuple(tokens(alias))
                    if t and len(" ".join(t)) > 4 and t not in GRAPE_EXCLUDE:
                        self._grapes[t[0]].add(t)
        self._name_grapes: dict[int, frozenset] = {}

    def __len__(self) -> int:
        return len(self.wines)

    def word_rarity(self, word: str) -> float:
        """Inverse document frequency of a normalized word in this dataset."""
        n = len(self._word_index.get(word, ()))
        return math.log((len(self.wines) + 1) / (n + 1))

    # -- candidate generation -------------------------------------------------

    def _prefix_candidates(self, word: str) -> set[int]:
        import bisect

        out: set[int] = set()
        if len(word) < 3:
            return out
        i = bisect.bisect_left(self._sorted_words, word)
        while i < len(self._sorted_words) and self._sorted_words[i].startswith(word):
            out |= self._word_index[self._sorted_words[i]]
            i += 1
            if len(out) > 5000:  # very common prefix: the fuzzy pass will cover it
                break
        return out

    def _candidates(self, q_tokens: list[str], pool: int) -> set[int]:
        query = " ".join(q_tokens)
        found = process.extract(query, self._choices, scorer=fuzz.token_set_ratio, limit=pool)
        cands = {idx for _, _, idx in found}
        for t in q_tokens:
            pc = self._prefix_candidates(t)
            if len(pc) <= 2000:
                cands |= pc
            # Misspelled word ("trote" for "trotte"): add wines containing the closest real words.
            if len(t) >= 3 and t not in self._word_index:
                for word, _, _ in process.extract(t, self._sorted_words, scorer=fuzz.ratio,
                                                  score_cutoff=75, limit=8):
                    if len(self._word_index[word]) <= 2000:
                        cands |= self._word_index[word]
        return cands

    # -- scoring --------------------------------------------------------------

    @staticmethod
    def _word_sim(q: str, c: str) -> float:
        if q == c:
            return 100.0
        if len(q) >= 3 and c.startswith(q):
            return 95.0
        if len(c) >= 5 and q.startswith(c) and len(q) - len(c) <= 1:  # plural / stray letter: "tilleulss"
            return 90.0
        r = fuzz.ratio(q, c)
        return r if r >= 75 else 0.0

    def _score(self, q_tokens: list[str], w: Wine, coverage_weight: float) -> tuple[float, float]:
        if not q_tokens or not w.full_tokens:
            return 0.0, 0.0
        # How well each query word is found in the wine, weighted by how rare the word is.
        num = den = 0.0
        for q in q_tokens:
            # A word that is in no wine at all is the strongest evidence there is: weight it as the rarest.
            weight = 1.0 + self.word_rarity(q)
            best = max(self._word_sim(q, c) for c in w.full_tokens)
            num += weight * best
            den += weight
        recall = num / den
        # How much of the wine's own name the query accounts for.
        matched = sum(1 for c in w.full_tokens if max(self._word_sim(q, c) for q in q_tokens) >= 80)
        precision = 100.0 * matched / len(w.full_tokens)
        return coverage_weight * recall + (1 - coverage_weight) * precision, recall

    @staticmethod
    def conflicts(q_tokens: list[str], w_tokens: list[str]) -> float:
        """Penalty for groups where query and wine disagree.

        1 per group with different words on each side (Blanc vs Rouge) or different small
        numbers (10 vs 20 years); 0.4 when the query has a word of the group and the wine has
        none (query "Brut Rosé", wine "Brut").
        """
        q_set, w_set = set(q_tokens), set(w_tokens)
        n = 0.0
        for i, g in enumerate(CONFLICT_GROUPS):
            qg, wg = q_set & g, w_set & g
            if qg and wg and not (qg & wg):
                n += 1
            elif qg and not wg:  # only this direction: people leave words out, they rarely add wrong ones
                n += 0.4
        q_num = {t for t in q_set if t.isdigit() and len(t) <= 3}  # 10 / 20 / 30 years, not vintages
        w_num = {t for t in w_set if t.isdigit() and len(t) <= 3}
        if q_num and w_num and not (q_num & w_num):
            n += 1
        return n

    def grapes_in(self, toks: list[str]) -> frozenset:
        """Grape names found in a list of normalized words."""
        found = set()
        for i, t in enumerate(toks):
            for g in self._grapes.get(t, ()):
                if tuple(toks[i:i + len(g)]) == g:
                    found.add(" ".join(g))
        return frozenset(found)

    def _wine_grapes(self, w: Wine) -> frozenset:
        if w.wine_id not in self._name_grapes:
            self._name_grapes[w.wine_id] = self.grapes_in(tokens(w.name))
        return self._name_grapes[w.wine_id]

    def recall_of(self, query: str, wine_id: int) -> float:
        """How fully `query` is found in one given wine (0-100), whether or not search() returns it."""
        q_tokens = tokens(query)
        w = self.by_id.get(wine_id)
        return round(self._score(q_tokens, w, 1.0)[1], 1) if w and q_tokens else 0.0

    def search(
        self,
        query: str,
        limit: int = 5,
        coverage_weight: float = 0.85,
        country: str | None = None,
        wine_type: str | None = None,
        exclude_ids: set[int] | None = None,
        pool: int = 60,
        grapes: list[str] | None = None,
    ) -> list[Match]:
        """Return the best `limit` wines for `query`, best first.

        coverage_weight: share of the score that rewards finding every query word
        in the wine (high for typed partial names; lower for label readings, which
        often carry extra words such as the appellation).
        country / wine_type: small tie-breaking bonus when they agree.
        grapes: grapes known from elsewhere (e.g. read on the label).
        Conflicts cost points: the wine's name names a different grape than the query
        (Origem Merlot vs Origem Carmenere), or its colour differs (red vs white).
        """
        q_tokens = tokens(query)
        if not q_tokens:
            return []
        exclude_ids = exclude_ids or set()
        q_grapes = set(self.grapes_in(q_tokens))
        for g in grapes or []:
            for alias in str(g).split("/"):
                q_grapes |= self.grapes_in(tokens(alias))
        q_colour = norm(wine_type).split()[0] if wine_type and norm(wine_type) else ""
        out: list[Match] = []
        for idx in self._candidates(q_tokens, pool):
            w = self.wines[idx]
            if w.wine_id in exclude_ids:
                continue
            s, recall = self._score(q_tokens, w, coverage_weight)
            if country and w.country and norm(country) == norm(w.country):
                s += 2.0
            w_colour = norm(w.wine_type).split()[0] if norm(w.wine_type) else ""
            if q_colour and q_colour == w_colour:
                s += 1.0
            elif q_colour in COLOURS and w_colour in COLOURS:
                s -= 8.0
            s -= 15.0 * self.conflicts(q_tokens, w.full_tokens)
            if q_grapes:
                wg = self._wine_grapes(w)
                if wg and not (wg & q_grapes):
                    s -= 12.0
            out.append(Match(w, round(min(s, 100.0), 1), round(recall, 1)))
        out.sort(key=lambda m: (-m.score, len(m.wine.full_tokens)))
        return out[:limit]

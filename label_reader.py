"""Read a wine label photo with a Claude vision model and return structured fields.

Results are cached on disk by image hash and model, so re-running the test
(for example after changing the matching rules) does not call the API again.
"""

from __future__ import annotations

import base64
import hashlib
import io
import json
from pathlib import Path
from typing import Literal, Optional

import anthropic
from PIL import Image, ImageOps
from pydantic import BaseModel, Field

DEFAULT_MODEL = "claude-opus-5-5"
NO_CREDENTIALS = "No working Claude API credentials. Run `ant auth login`, or set ANTHROPIC_API_KEY."
MAX_SIDE = 1568  # longest side sent to the model; larger images are scaled down first

PROMPT = """This is a photo of a wine bottle or wine label. Read it and fill in the fields.

- producer: the winery, estate, domaine, château or brand that makes the wine, as printed.
- wine_name: the wine's own name (cuvée / line / product name), without the producer's name.
  If the label has no separate name, use what identifies the wine, e.g. the grape or appellation
  ("Merlot", "Sancerre Rosé").
- vintage: the harvest year only if it is printed and readable on this label. Never guess;
  use null when you cannot read it.
- Fill country, region (appellation), wine_type and grapes only from what the label shows or
  makes certain (an appellation name implies its country). Otherwise leave them empty / unknown.
- If the label is in Hebrew or another non-Latin script, give producer and wine_name in Latin
  letters as printed elsewhere on the label; if there are none, transliterate them. Keep the
  original-script text in visible_text.
- visible_text: the main text lines you can read, top to bottom.
- confidence: how sure you are about producer and wine_name together."""


class LabelReading(BaseModel):
    producer: str = Field(description="Winery / estate / brand as printed")
    wine_name: str = Field(description="Wine name without the producer")
    vintage: Optional[int] = Field(description="Harvest year if printed and readable, else null")
    country: str = Field(description="Country, or empty")
    region: str = Field(description="Region or appellation, or empty")
    wine_type: Literal["Red", "White", "Rosé", "Sparkling", "Dessert", "Fortified", "Orange", "unknown"]
    grapes: list[str]
    visible_text: list[str]
    confidence: Literal["high", "medium", "low"]


def _image_payload(path: Path) -> tuple[str, str]:
    img = Image.open(path)
    img = ImageOps.exif_transpose(img).convert("RGB")
    if max(img.size) > MAX_SIDE:
        img.thumbnail((MAX_SIDE, MAX_SIDE))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return "image/jpeg", base64.standard_b64encode(buf.getvalue()).decode()


class LabelReader:
    def __init__(self, model: str = DEFAULT_MODEL, cache_dir: Path = Path("cache"), effort: str = "medium"):
        self.client = anthropic.Anthropic()  # ANTHROPIC_API_KEY or an `ant auth login` profile
        self.model = model
        self.effort = effort
        self.cache_dir = cache_dir / "readings"
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    def _cache_path(self, path: Path) -> Path:
        h = hashlib.sha1(path.read_bytes()).hexdigest()[:16]
        return self.cache_dir / f"{h}-{self.model}.json"

    def read(self, path: Path) -> dict:
        """Return {"reading": {...} | None, "error": str | None, "cached": bool, "usage": {...}}."""
        cache = self._cache_path(path)
        if cache.exists():
            data = json.loads(cache.read_text())
            data["cached"] = True
            return data

        media_type, b64 = _image_payload(path)
        try:
            resp = self.client.beta.messages.parse(
                model=self.model,
                max_tokens=16000,
                output_config={"effort": self.effort},
                # If a safety classifier declines, the API retries on a suitable model in the same call.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
                messages=[{
                    "role": "user",
                    "content": [
                        {"type": "image", "source": {"type": "base64", "media_type": media_type, "data": b64}},
                        {"type": "text", "text": PROMPT},
                    ],
                }],
                output_format=LabelReading,
            )
        except TypeError as e:
            if "authentication" not in str(e):
                raise
            raise SystemExit(NO_CREDENTIALS)
        except anthropic.AuthenticationError as e:
            raise SystemExit(NO_CREDENTIALS + "\n" + str(e))
        except anthropic.APIStatusError as e:
            return {"reading": None, "error": f"API error {e.status_code}: {e.message}", "cached": False, "usage": {}}
        except anthropic.APIConnectionError as e:
            return {"reading": None, "error": f"Connection error: {e}", "cached": False, "usage": {}}

        usage = {"input_tokens": resp.usage.input_tokens, "output_tokens": resp.usage.output_tokens}
        if resp.stop_reason == "refusal":
            data = {"reading": None, "error": "model declined to read this image", "usage": usage}
        elif resp.parsed_output is None:
            data = {"reading": None, "error": f"no structured output (stop_reason={resp.stop_reason})", "usage": usage}
        else:
            data = {"reading": resp.parsed_output.model_dump(), "error": None, "usage": usage}
            cache.write_text(json.dumps(data, ensure_ascii=False, indent=1))
        data["cached"] = False
        return data

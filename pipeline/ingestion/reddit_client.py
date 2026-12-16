"""Permitted Reddit OAuth API client across multiple tech categories."""

import hashlib
import os
from typing import Any

import httpx

REDDIT_TOKEN_URL = "https://www.reddit.com/api/v1/access_token"
REDDIT_OAUTH_BASE = "https://oauth.reddit.com"

CATEGORY_SUBREDDITS: dict[str, tuple[str, ...]] = {
    "earbuds": ("IndiaTech", "GadgetsIndia", "headphones"),
    "headphones": ("IndiaTech", "GadgetsIndia", "headphones"),
    "smartphones": ("IndiaTech", "GadgetsIndia", "PickAnAndroidForMe", "Android"),
    "laptops": ("IndianGaming", "LaptopDealsIndia", "IndiaTech", "laptops"),
    "smartwatches": ("IndiaTech", "GadgetsIndia", "smartwatch"),
    "tablets": ("IndiaTech", "GadgetsIndia", "androidtablets"),
}
DEFAULT_SUBREDDITS: tuple[str, ...] = ("IndiaTech", "GadgetsIndia", "IndianGaming", "headphones")


def _hash_author(raw_author: str) -> str:
    return hashlib.sha256(f"rd:{raw_author}".encode("utf-8")).hexdigest()[:16]


def fetch_reddit_product_evidence(
    product_id: str,
    query: str,
    category: str | None = None,
    subreddits: tuple[str, ...] | None = None,
    limit_per_subreddit: int = 10,
) -> list[dict[str, Any]]:
    """Fetch permitted community discussions via authorized Reddit OAuth credentials."""
    client_id = os.getenv("REDDIT_CLIENT_ID", "").strip()
    client_secret = os.getenv("REDDIT_CLIENT_SECRET", "").strip()
    user_agent = os.getenv("REDDIT_USER_AGENT", "beyondhype-research/0.1").strip()

    if not client_id or not client_secret:
        raise RuntimeError(
            "REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET are required for permitted Reddit ingestion."
        )

    target_subs = subreddits or CATEGORY_SUBREDDITS.get(category or "", DEFAULT_SUBREDDITS)
    headers = {"User-Agent": user_agent}
    with httpx.Client(timeout=15.0, headers=headers) as client:
        token_resp = client.post(
            REDDIT_TOKEN_URL,
            auth=(client_id, client_secret),
            data={"grant_type": "client_credentials"},
        )
        token_resp.raise_for_status()
        access_token = token_resp.json()["access_token"]

        auth_headers = {
            "Authorization": f"Bearer {access_token}",
            "User-Agent": user_agent,
        }
        records: list[dict[str, Any]] = []
        for sub in target_subs:
            resp = client.get(
                f"{REDDIT_OAUTH_BASE}/r/{sub}/search",
                headers=auth_headers,
                params={
                    "q": query,
                    "restrict_sr": "true",
                    "sort": "relevance",
                    "limit": limit_per_subreddit,
                },
            )
            resp.raise_for_status()
            for child in resp.json().get("data", {}).get("children", []):
                post = child.get("data", {})
                post_id = post.get("id")
                body = f"{post.get('title', '')}. {post.get('selftext', '')}".strip()
                if not post_id or len(body) < 20:
                    continue
                author = post.get("author") or post_id
                records.append(
                    {
                        "id": f"rd-post-{post_id}",
                        "product_id": product_id,
                        "platform": "reddit",
                        "external_id": post_id,
                        "author_hash": _hash_author(author),
                        "url": f"https://www.reddit.com{post.get('permalink', '')}",
                        "published_at": str(post.get("created_utc", "")),
                        "raw_text": body[:2000],
                        "description": "",
                    }
                )
        return records

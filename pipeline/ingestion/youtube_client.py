"""Permitted YouTube Data API v3 client for BeyondHype."""

import hashlib
import os
from typing import Any

import httpx

YOUTUBE_SEARCH_URL = "https://www.googleapis.com/youtube/v3/search"
YOUTUBE_VIDEOS_URL = "https://www.googleapis.com/youtube/v3/videos"
YOUTUBE_COMMENTS_URL = "https://www.googleapis.com/youtube/v3/commentThreads"


def _hash_author(raw_author: str) -> str:
    return hashlib.sha256(f"yt:{raw_author}".encode("utf-8")).hexdigest()[:16]


def fetch_youtube_product_evidence(
    product_id: str,
    query: str,
    max_videos: int = 8,
    include_comments: bool = True,
    max_comments_per_video: int = 10,
    api_key: str | None = None,
) -> list[dict[str, Any]]:
    """Fetch permitted video descriptions and top comments via YouTube Data API v3."""
    key = (api_key or os.getenv("YOUTUBE_API_KEY", "")).strip()
    if not key:
        raise RuntimeError(
            "YOUTUBE_API_KEY is missing. Set it in .env before running live YouTube ingestion."
        )

    with httpx.Client(timeout=15.0) as client:
        search_resp = client.get(
            YOUTUBE_SEARCH_URL,
            params={
                "part": "snippet",
                "q": f"{query} review india",
                "type": "video",
                "maxResults": max_videos,
                "relevanceLanguage": "en",
                "key": key,
            },
        )
        search_resp.raise_for_status()
        video_ids = [
            item["id"]["videoId"]
            for item in search_resp.json().get("items", [])
            if item.get("id", {}).get("videoId")
        ]
        if not video_ids:
            return []

        videos_resp = client.get(
            YOUTUBE_VIDEOS_URL,
            params={
                "part": "snippet",
                "id": ",".join(video_ids),
                "key": key,
            },
        )
        videos_resp.raise_for_status()

        records: list[dict[str, Any]] = []
        for vid in videos_resp.json().get("items", []):
            vid_id = vid["id"]
            snippet = vid["snippet"]
            channel_id = snippet.get("channelId", vid_id)
            title = snippet.get("title", "")
            description = snippet.get("description", "")
            records.append(
                {
                    "id": f"yt-vid-{vid_id}",
                    "product_id": product_id,
                    "platform": "youtube",
                    "external_id": vid_id,
                    "author_hash": _hash_author(channel_id),
                    "url": f"https://www.youtube.com/watch?v={vid_id}",
                    "published_at": snippet.get("publishedAt"),
                    "raw_text": f"{title}. {description[:1200]}",
                    "description": description,
                }
            )

            if include_comments:
                try:
                    c_resp = client.get(
                        YOUTUBE_COMMENTS_URL,
                        params={
                            "part": "snippet",
                            "videoId": vid_id,
                            "maxResults": max_comments_per_video,
                            "order": "relevance",
                            "textFormat": "plainText",
                            "key": key,
                        },
                    )
                    if c_resp.status_code == 200:
                        for thread in c_resp.json().get("items", []):
                            top = thread.get("snippet", {}).get("topLevelComment", {})
                            c_id = top.get("id")
                            c_snip = top.get("snippet", {})
                            c_text = (c_snip.get("textDisplay") or "").strip()
                            if not c_id or len(c_text) < 25:
                                continue
                            c_author = c_snip.get("authorDisplayName") or c_id
                            records.append(
                                {
                                    "id": f"yt-cmt-{c_id}",
                                    "product_id": product_id,
                                    "platform": "youtube_comment",
                                    "external_id": c_id,
                                    "author_hash": _hash_author(c_author),
                                    "url": f"https://www.youtube.com/watch?v={vid_id}",
                                    "published_at": c_snip.get("publishedAt"),
                                    "raw_text": c_text[:1000],
                                    "description": "",
                                }
                            )
                except httpx.HTTPError:
                    continue
        return records

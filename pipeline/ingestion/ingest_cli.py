"""CLI entrypoint for permitted product evidence ingestion."""

import argparse
from dotenv import load_dotenv

from backend.app.db.database import get_product, init_db, upsert_sources
from pipeline.ingestion.reddit_client import fetch_reddit_product_evidence
from pipeline.ingestion.youtube_client import fetch_youtube_product_evidence


def main() -> None:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Ingest permitted evidence for a product.")
    parser.add_argument("--product", required=True, help="Product ID from curated_products.json")
    parser.add_argument("--source", choices=["youtube", "reddit", "all"], default="all")
    args = parser.parse_args()

    init_db(seed=True)
    product = get_product(args.product)
    if not product:
        raise SystemExit(f"Unknown product ID: {args.product}")

    collected = []
    if args.source in ("youtube", "all"):
        collected.extend(fetch_youtube_product_evidence(product["id"], product["name"]))
    if args.source in ("reddit", "all"):
        collected.extend(fetch_reddit_product_evidence(product["id"], product["name"]))

    inserted = upsert_sources(collected)
    print(f"Upserted {inserted} permitted source records for {product['name']}.")


if __name__ == "__main__":
    main()

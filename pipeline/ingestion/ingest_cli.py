"""CLI entrypoint for permitted product evidence ingestion."""

import argparse
from dotenv import load_dotenv

from backend.app.db.database import get_product, init_db, list_products, upsert_sources
from pipeline.ingestion.reddit_client import fetch_reddit_product_evidence
from pipeline.ingestion.youtube_client import fetch_youtube_product_evidence


def ingest_one(product: dict, source: str) -> int:
    collected = []
    if source in ("youtube", "all"):
        collected.extend(fetch_youtube_product_evidence(product["id"], product["name"]))
    if source in ("reddit", "all"):
        collected.extend(
            fetch_reddit_product_evidence(
                product["id"],
                product["name"],
                category=product.get("category"),
            )
        )
    return upsert_sources(collected)


def main() -> None:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Ingest permitted evidence for curated products.")
    parser.add_argument("--product", help="Product ID from curated_products.json")
    parser.add_argument("--all", action="store_true", help="Ingest all curated products")
    parser.add_argument("--source", choices=["youtube", "reddit", "all"], default="all")
    args = parser.parse_args()

    init_db(seed=True)
    targets = list_products() if args.all else []
    if args.product:
        p = get_product(args.product)
        if not p:
            raise SystemExit(f"Unknown product ID: {args.product}")
        targets = [p]

    if not targets:
        raise SystemExit("Pass --product <id> or --all.")

    for product in targets:
        inserted = ingest_one(product, args.source)
        print(f"Upserted {inserted} permitted source records for {product['name']}.")


if __name__ == "__main__":
    main()

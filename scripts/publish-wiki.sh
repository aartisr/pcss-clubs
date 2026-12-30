#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
wiki_checkout="$(mktemp -d "${TMPDIR:-/tmp}/pcss-clubs-wiki.XXXXXX")"
trap 'rm -rf "$wiki_checkout"' EXIT

if ! git clone --quiet https://github.com/aartisr/pcss-clubs.wiki.git "$wiki_checkout"; then
  echo 'The GitHub wiki must have an initial Home page before it can be cloned.' >&2
  exit 1
fi

cp "$repo_root"/wiki/*.md "$wiki_checkout"/
git -C "$wiki_checkout" add -- '*.md'
if git -C "$wiki_checkout" diff --cached --quiet; then
  echo 'Wiki is already up to date.'
  exit 0
fi

git -C "$wiki_checkout" commit -m 'Sync Pioneer Clubs wiki from repository source'
git -C "$wiki_checkout" push origin HEAD
echo 'Published the wiki pages.'

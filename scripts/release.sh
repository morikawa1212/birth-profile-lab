#!/bin/sh
# 本番用のビルド。公開済みのタグからのみ作り、配信物とソースの版を一致させる。
# 使い方: release.sh <タグ> <解説データ ja.json> [--deploy]  (--deploy なしは検証のみ)
set -eu
TAG=$1; CONTENT=$2; MODE=${3:-}
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "未コミットの変更があります"; exit 1; }
[ "$(git rev-parse HEAD)" = "$(git rev-parse "refs/tags/$TAG^{commit}")" ] || { echo "HEAD がタグ $TAG と一致しません"; exit 1; }
# 画面の「ソースコード(AGPL)」のリンクが切れないよう、タグを GitHub に送ってから配信する
if [ "$MODE" = "--deploy" ]; then
  git ls-remote --exit-code origin "refs/tags/$TAG" >/dev/null || { echo "タグ $TAG が GitHub にありません。先に git push origin main $TAG を実行してください"; exit 1; }
fi
VITE_BUILD_VERSION="$TAG" VITE_SOURCE_URL="https://github.com/morikawa1212/birth-profile-lab/tree/$TAG" npx vite build
cp "$CONTENT" dist/content/ja.json
rm -rf dist-mount
mkdir -p dist-mount/profile-lab
cp -R dist dist-mount/profile-lab/app
mv dist-mount/profile-lab/app/_headers dist-mount/_headers
if [ "$MODE" = "--deploy" ]; then npx wrangler deploy; else npx wrangler deploy --dry-run; fi

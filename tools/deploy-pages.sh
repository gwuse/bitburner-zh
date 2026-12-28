#!/bin/bash
# Bitburner 中文版新增文件：把 npm run build 的结果发布到 gh-pages 分支。
# 用法：npm run build && bash tools/deploy-pages.sh
set -e
cd "$(dirname "$0")/.."
remote=$(git remote get-url origin)
commit=$(git rev-parse --short HEAD)

rm -rf .pages
mkdir .pages
cp -r .app/. .pages/
# Source maps are three times as large as the game itself.
find .pages -name "*.map" -delete
cp -r autoplay .pages/autoplay
cp license.txt .pages/license.txt
cp src/Localization/locales/LICENSE.md .pages/translation-license.md
touch .pages/.nojekyll

cd .pages
git init -q -b gh-pages
git config core.autocrlf false
git config user.name "$(git -C .. config user.name)"
git config user.email "$(git -C .. config user.email)"
git add -A
git commit -q -m "Deploy $commit"
git push -q --force "$remote" gh-pages
echo "Deployed $commit"

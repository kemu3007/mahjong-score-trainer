#!/usr/bin/env bash
set -euo pipefail

# 使い方:
#   ./publish.sh                         # mahjong-score-trainer という名前で公開
#   ./publish.sh my-mahjong-app          # リポジトリ名を指定
#   ./publish.sh my-mahjong-app 12       # 既存の Issue #12 を使う

repo_name="${1:-mahjong-score-trainer}"
issue_number="${2:-}"

if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI (gh) が必要です。"
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "先に gh auth login を実行してください。"
  exit 1
fi

owner="$(gh api user --jq .login)"

if ! gh repo view "${owner}/${repo_name}" >/dev/null 2>&1; then
  gh repo create "$repo_name" --public >/dev/null
fi

if [[ -z "$issue_number" ]]; then
  issue_number="$(gh issue list \
    --repo "${owner}/${repo_name}" \
    --state open \
    --json number,title \
    --jq '.[] | select(.title == "麻雀点数計算アプリを公開") | .number' \
    | head -n 1)"
fi

if [[ -z "$issue_number" ]]; then
  issue_url="$(gh issue create \
    --repo "${owner}/${repo_name}" \
    --title "麻雀点数計算アプリを公開" \
    --body "麻雀点数計算トレーナーを GitHub Pages で公開します。")"
  issue_number="${issue_url##*/}"
fi

branch="feat/#${issue_number}"
commit_message="#${issue_number} 麻雀点数計算アプリを公開"

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git init
fi

if git show-ref --verify --quiet "refs/heads/${branch}"; then
  git switch "$branch"
else
  git switch -c "$branch"
fi

git add .
if ! git diff --cached --quiet; then
  git commit -m "$commit_message"
fi

if git remote get-url origin >/dev/null 2>&1; then
  if gh auth status 2>&1 | grep -q "Git operations protocol: ssh"; then
    git remote set-url origin "git@github.com:${owner}/${repo_name}.git"
  else
    git remote set-url origin "https://github.com/${owner}/${repo_name}.git"
  fi
else
  if gh auth status 2>&1 | grep -q "Git operations protocol: ssh"; then
    git remote add origin "git@github.com:${owner}/${repo_name}.git"
  else
    git remote add origin "https://github.com/${owner}/${repo_name}.git"
  fi
fi

git push -u origin "$branch"

if ! gh api --method POST "repos/${owner}/${repo_name}/pages" -f build_type=workflow >/dev/null 2>&1; then
  gh api --method PUT "repos/${owner}/${repo_name}/pages" -f build_type=workflow >/dev/null
fi

# 作業ブランチからでも Pages へデプロイできるようにする。
gh api --method PUT "repos/${owner}/${repo_name}/environments/github-pages" \
  -F deployment_branch_policy=null >/dev/null

# Pages 有効化前に始まったワークフローも含め、最新のデプロイを実行する。
gh workflow run deploy-pages.yml --repo "${owner}/${repo_name}" --ref "$branch" >/dev/null 2>&1 || true

echo "公開処理を開始しました: https://${owner}.github.io/${repo_name}/"
echo "デプロイ状況: https://github.com/${owner}/${repo_name}/actions"
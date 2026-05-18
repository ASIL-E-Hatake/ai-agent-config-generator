FROM node:20-bookworm-slim

# 作業に必要な基本ツールをインストール
RUN apt-get update && apt-get install -y \
    git \
    curl \
    bash \
    && rm -rf /var/lib/apt/lists/*

# pnpm をグローバルインストール（高速・省容量）
RUN npm install -g pnpm@9 vsce@latest

# ワークスペースディレクトリを作成
WORKDIR /workspace

# シェルをbashにデフォルト化
SHELL ["/bin/bash", "-c"]

# ポート公開（Vite dev server）
EXPOSE 5173

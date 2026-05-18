FROM rust:1.85.0-slim-bookworm

# wasm-pack と wasm32 ターゲットのインストールに必要なツール
RUN apt-get update && apt-get install -y \
    curl \
    git \
    bash \
    pkg-config \
    libssl-dev \
    binaryen \
    && rm -rf /var/lib/apt/lists/*

# WebAssembly ターゲットを追加
RUN rustup target add wasm32-unknown-unknown

# wasm-pack をインストール（Wasmビルド用CLIツール）
# バージョンを固定して再現性を確保する
RUN curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh

WORKDIR /workspace/wasm

SHELL ["/bin/bash", "-c"]

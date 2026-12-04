#!/usr/bin/env bash
# 合并 LoRA → 转 GGUF → 量化成 Q4_K_M，一条命令走完。
#
#   bash export_gguf.sh
#   bash export_gguf.sh /root/zhenhuan/models/Qwen/Qwen3-8B Q5_K_M
#
# 前提：已装好 transformers / peft / torch，且磁盘余量 ≥ 40 GB
# （merged 16 GB + f16.gguf 16 GB + q4km 5 GB）

set -euo pipefail

ROOT="${ROOT:-/root/zhenhuan}"
BASE="${1:-$ROOT/models/Qwen/Qwen3-8B}"
QUANT="${2:-Q4_K_M}"
LORA="$ROOT/output/qwen3-8b-lora"
MERGED="$ROOT/merged/qwen3-8b-zhenhuan"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "== 1/5 检查输入 =="
[ -d "$BASE" ]   || { echo "底座不存在: $BASE"; exit 1; }
[ -d "$LORA" ]   || { echo "adapter 不存在: $LORA"; exit 1; }
echo "底座   $BASE"
echo "adapter $LORA"
echo "量化   $QUANT"

echo "== 2/5 合并权重（CPU，约 2-3 分钟）=="
python "$SCRIPT_DIR/merge_lora.py" --base "$BASE" --lora "$LORA" --out "$MERGED"

echo "== 3/5 准备 llama.cpp =="
if [ ! -d "$ROOT/llama.cpp" ]; then
  git clone --depth 1 https://github.com/ggml-org/llama.cpp "$ROOT/llama.cpp"
fi
cd "$ROOT/llama.cpp"
pip install -q -r requirements.txt
if [ ! -x "./build/bin/llama-quantize" ] && [ ! -x "./llama-quantize" ]; then
  cmake -B build -DGGML_CUDA=OFF -DCMAKE_BUILD_TYPE=Release
  cmake --build build -j "$(nproc)" --target llama-quantize
fi
QUANTIZE_BIN="./build/bin/llama-quantize"
[ -x "$QUANTIZE_BIN" ] || QUANTIZE_BIN="./llama-quantize"
[ -x "$QUANTIZE_BIN" ] || { echo "没找到 llama-quantize"; exit 1; }

echo "== 4/5 转 f16 GGUF =="
python convert_hf_to_gguf.py "$MERGED" \
  --outfile "$ROOT/zhenhuan-f16.gguf" --outtype f16

echo "== 5/5 量化到 $QUANT =="
"$QUANTIZE_BIN" "$ROOT/zhenhuan-f16.gguf" "$ROOT/zhenhuan-${QUANT,,}.gguf" "$QUANT"

echo
echo "== 完成 =="
ls -lh "$ROOT"/*.gguf
echo
echo "下载回本地："
echo "  scp -P <端口> root@<host>:$ROOT/zhenhuan-${QUANT,,}.gguf D:\\models\\"
echo "确认 adapter 已备份后，可删除中间产物省盘："
echo "  rm -rf $MERGED $ROOT/zhenhuan-f16.gguf"

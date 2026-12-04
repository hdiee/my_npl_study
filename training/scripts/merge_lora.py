#!/usr/bin/env python3
"""把 LoRA adapter 合并进底座权重，产出可直接推理/转 GGUF 的完整模型。

    python merge_lora.py --base /root/zhenhuan/models/Qwen/Qwen3-8B \\
        --lora /root/zhenhuan/output/qwen3-8b-lora \\
        --out  /root/zhenhuan/merged/qwen3-8b-zhenhuan

默认在 CPU 上用 bf16 合并，不占显卡显存；8B 约需 20 GB 内存。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="合并 LoRA 权重")
    parser.add_argument("--base", required=True, help="底座模型路径")
    parser.add_argument("--lora", required=True, help="adapter 目录")
    parser.add_argument("--out", required=True, help="输出目录")
    parser.add_argument("--shard-size", default="4GB", help="单个权重分片上限")
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    for name in ("base", "lora"):
        path = Path(getattr(args, name))
        if not path.exists():
            print(f"路径不存在：{path}", file=sys.stderr)
            return 1

    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    print(f"加载底座 {args.base}")
    tokenizer = AutoTokenizer.from_pretrained(args.base, trust_remote_code=True)
    model = AutoModelForCausalLM.from_pretrained(
        args.base,
        torch_dtype=torch.bfloat16,
        device_map="cpu",
        trust_remote_code=True,
    )

    print(f"挂载 adapter {args.lora}")
    model = PeftModel.from_pretrained(model, args.lora)

    print("合并中（这一步较慢，8B 约 2~3 分钟）")
    model = model.merge_and_unload()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(out_dir), max_shard_size=args.shard_size)
    tokenizer.save_pretrained(str(out_dir))

    total = sum(f.stat().st_size for f in out_dir.glob("*.safetensors"))
    print(f"完成 -> {out_dir}")
    print(f"权重合计 {total / 2**30:.1f} GB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""对比底座模型与微调模型在测试集上的输出。

设计要点：
- 只加载一份底座，先跑基座输出，再挂上 adapter 跑微调输出，省一半显存；
- 两边用同一段 system prompt、同一组解码参数，保证可比；
- 额外统计长度分布与「跳出角色」关键词，这是人设微调最直接的量化信号。

    python eval_compare.py --model /root/zhenhuan/models/Qwen/Qwen3-8B \\
        --lora /root/zhenhuan/output/qwen3-8b-lora \\
        --data /root/zhenhuan/data/test.jsonl --limit 30
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

# 人设里明确禁止出现的词，命中即为「跳出角色」
OUT_OF_ROLE = ["AI", "人工智能", "模型", "电视剧", "演员", "剧本", "台词", "拍摄"]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="底座 vs 微调 输出对比")
    parser.add_argument("--model", required=True, help="底座模型路径")
    parser.add_argument("--lora", required=True, help="adapter 目录")
    parser.add_argument("--data", required=True, help="test.jsonl")
    parser.add_argument("--limit", type=int, default=30)
    parser.add_argument("--max-new-tokens", type=int, default=128)
    parser.add_argument("--temperature", type=float, default=0.7)
    parser.add_argument("--out", default="eval_compare.jsonl")
    return parser.parse_args()


def load_rows(path: str, limit: int) -> list[dict]:
    rows: list[dict] = []
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line:
                continue
            rows.append(json.loads(line))
            if len(rows) >= limit:
                break
    return rows


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, OSError):
        pass

    args = parse_args()

    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(args.model, trust_remote_code=True)
    model = AutoModelForCausalLM.from_pretrained(
        args.model,
        torch_dtype=torch.bfloat16,
        device_map="auto",
        trust_remote_code=True,
    ).eval()

    rows = load_rows(args.data, args.limit)
    if not rows:
        print("测试集为空", file=sys.stderr)
        return 1

    def generate(messages: list[dict]) -> str:
        text = tokenizer.apply_chat_template(
            messages, tokenize=False, add_generation_prompt=True, enable_thinking=False
        )
        inputs = tokenizer(text, return_tensors="pt").to(model.device)
        with torch.no_grad():
            output = model.generate(
                **inputs,
                max_new_tokens=args.max_new_tokens,
                do_sample=args.temperature > 0,
                temperature=max(args.temperature, 1e-5),
                top_p=0.8,
                pad_token_id=tokenizer.eos_token_id,
            )
        new_tokens = output[0][inputs["input_ids"].shape[1] :]
        return tokenizer.decode(new_tokens, skip_special_tokens=True).strip()

    print(f"生成底座输出（{len(rows)} 条）")
    base_outputs = [generate(row["messages"][:-1]) for row in rows]

    print("挂载 adapter")
    model = PeftModel.from_pretrained(model, args.lora).eval()
    print(f"生成微调输出（{len(rows)} 条）")
    ft_outputs = [generate(row["messages"][:-1]) for row in rows]

    records = []
    for row, base_text, ft_text in zip(rows, base_outputs, ft_outputs):
        records.append(
            {
                "prompt": row["messages"][-1]["content"],
                "gold": row["messages"][-2]["content"],
                "base": base_text,
                "ft": ft_text,
            }
        )

    out_path = Path(args.out)
    with out_path.open("w", encoding="utf-8") as handle:
        for record in records:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")

    def summarize(key: str) -> tuple[float, int]:
        texts = [record[key] for record in records]
        avg_len = sum(len(text) for text in texts) / len(texts)
        violations = sum(
            1 for text in texts if any(word in text for word in OUT_OF_ROLE)
        )
        return avg_len, violations

    base_len, base_bad = summarize("base")
    ft_len, ft_bad = summarize("ft")
    gold_len = sum(len(record["gold"]) for record in records) / len(records)

    print()
    print(f"样本数            {len(records)}")
    print(f"回答平均字数  底座 {base_len:.1f} / 微调 {ft_len:.1f} / 标准答案 {gold_len:.1f}")
    print(f"跳出角色条数  底座 {base_bad} / 微调 {ft_bad}")
    print(f"结果已写入 {out_path}")
    print()
    print("前 3 条对照：")
    for record in records[:3]:
        print(f"  问   {record['prompt']}")
        print(f"  答   {record['gold']}")
        print(f"  底座 {record['base'][:60]}")
        print(f"  微调 {record['ft'][:60]}")
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

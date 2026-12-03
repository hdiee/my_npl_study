#!/usr/bin/env python3
"""用真实 Qwen 分词器复核 process_func 的掩码结果。

本地自检用的是替身分词器，只能证明算术对；这里换成真分词器，证明
「Qwen 的 chat template 拼出来的 token 边界」也符合预期。

在云端（或任何装了 transformers 的机器）执行：

    python check_mask.py --tokenizer Qwen/Qwen3-4B --data train.jsonl
    python check_mask.py --tokenizer /root/models/Qwen3-4B --data train.jsonl --rows 50

退出码 0 表示通过；非 0 表示掩码有问题，不要开始训练。
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from process_func import (  # noqa: E402
    DEFAULT_MAX_LENGTH,
    IGNORE_INDEX,
    _make_renderer,
    build_sft_example,
)


def load_rows(path: Path, limit: int) -> list[dict]:
    rows: list[dict] = []
    with path.open(encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if not line:
                continue
            rows.append(json.loads(line))
            if len(rows) >= limit:
                break
    return rows


def main() -> int:
    parser = argparse.ArgumentParser(description="复核 Qwen 掩码")
    parser.add_argument("--tokenizer", required=True, help="模型路径或 hub id")
    parser.add_argument("--data", default="train.jsonl", help="messages 格式 JSONL")
    parser.add_argument("--rows", type=int, default=20, help="抽查条数")
    parser.add_argument("--max-length", type=int, default=DEFAULT_MAX_LENGTH)
    parser.add_argument("--trust-remote-code", action="store_true")
    args = parser.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, OSError):
        pass

    from transformers import AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(
        args.tokenizer, trust_remote_code=args.trust_remote_code
    )
    render = _make_renderer(tokenizer, enable_thinking=False)

    def encode(text: str) -> list[int]:
        return tokenizer(text, add_special_tokens=False)["input_ids"]

    rows = load_rows(Path(args.data), args.rows)
    if not rows:
        print("数据为空")
        return 1

    failures: list[str] = []
    prompt_tokens: list[int] = []
    answer_tokens: list[int] = []
    totals: list[int] = []
    over_budget = 0

    for index, row in enumerate(rows):
        built = build_sft_example(
            row["messages"], render, encode, max_length=args.max_length
        )
        if built is None:
            over_budget += 1
            continue

        prompt_tokens.append(built.prompt_tokens)
        answer_tokens.append(built.answer_tokens)
        totals.append(len(built.input_ids))

        supervised = [
            token_id
            for token_id, label in zip(built.input_ids, built.labels)
            if label != IGNORE_INDEX
        ]
        decoded = tokenizer.decode(supervised, skip_special_tokens=False)
        answer = row["messages"][-1]["content"]

        if not decoded.startswith(answer):
            failures.append(
                f"第 {index} 条：被监督内容不是以 assistant 回答开头\n"
                f"  回答  {answer!r}\n  实际  {decoded!r}"
            )
        if len(decoded) > len(answer) + 24:
            failures.append(f"第 {index} 条：被监督内容多出 {len(decoded) - len(answer)} 字符")
        if any(label != IGNORE_INDEX for label in built.labels[: built.prompt_tokens]):
            failures.append(f"第 {index} 条：prompt 区域混入了可训练 token")
        if index < 2:
            print(f"\n[样本 {index}] 被监督内容 → {decoded!r}")
            print(f"[样本 {index}] 前 120 字符 prompt → {render(row['messages'][:-1], add_generation_prompt=True)[:120]!r}")

    def stat(values: list[int]) -> str:
        if not values:
            return "n/a"
        ordered = sorted(values)
        return (
            f"最小 {ordered[0]} / 中位 {ordered[len(ordered) // 2]} / "
            f"最大 {ordered[-1]} / 均值 {sum(values) / len(values):.1f}"
        )

    print(f"\n抽查 {len(rows) - over_budget} 条（超预算丢弃 {over_budget}），max_length={args.max_length}")
    print(f"prompt token 数：{stat(prompt_tokens)}")
    print(f"answer token 数：{stat(answer_tokens)}")
    print(f"总 token 数    ：{stat(totals)}")
    print(f"chat template  ：{tokenizer.chat_template_sources if hasattr(tokenizer, 'chat_template_sources') else '已加载'}")

    if failures:
        print(f"\n失败 {len(failures)} 项，最多显示 5 项：")
        for failure in failures[:5]:
            print(" -", failure)
        return 1

    print("\n通过：只有 assistant 回答参与 loss，prompt 全部被掩码")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

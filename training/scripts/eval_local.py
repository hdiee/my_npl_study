#!/usr/bin/env python3
"""对本地 OpenAI 兼容服务做批量评估（零第三方依赖）。

用法：
    # 微调后模型（带人设）
    python eval_local.py --url http://127.0.0.1:8000/v1 --model qwen-zhenhuan \
        --data ../data/test.jsonl --limit 50 --out eval_ft.csv

    # 同一模型，去掉 system prompt（看人设提示词的贡献）
    python eval_local.py --url http://127.0.0.1:8000/v1 --model qwen-zhenhuan \
        --data ../data/test.jsonl --limit 50 --no-system --out eval_nosys.csv

    # 底座模型（另起一个端点后）
    python eval_local.py --url http://127.0.0.1:8001/v1 --model qwen-base \
        --data ../data/test.jsonl --limit 50 --out eval_base.csv

指标说明：
    rouge_l      回答与标准答案的字符级 LCS 召回率，衡量「说的是不是一回事」
    repeat       重复 4-gram 占比，越高越像复读机
    viol         是否出现跳戏词（AI / 模型 / 电视剧 / 演员 …）
    len          回答字数，对照标准答案长度看是否跑偏
"""

from __future__ import annotations

import argparse
import csv
import json
import statistics
import sys
import urllib.error
import urllib.request
from pathlib import Path

OUT_OF_ROLE = ["AI", "人工智能", "模型", "电视剧", "演员", "剧本", "台词", "拍摄"]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="本地模型批量评估")
    parser.add_argument("--url", required=True, help="如 http://127.0.0.1:8000/v1")
    parser.add_argument("--model", required=True, help="服务里的模型名")
    parser.add_argument("--data", required=True, help="test.jsonl")
    parser.add_argument("--limit", type=int, default=50)
    parser.add_argument("--out", default="eval_result.csv")
    parser.add_argument("--no-system", action="store_true", help="丢弃 system 消息")
    parser.add_argument("--temperature", type=float, default=0.7)
    parser.add_argument("--top-p", type=float, default=0.8)
    parser.add_argument("--max-tokens", type=int, default=160)
    parser.add_argument("--timeout", type=int, default=120)
    parser.add_argument("--seed", type=int, default=42)
    return parser.parse_args()


def lcs_length(a: str, b: str) -> int:
    """字符级最长公共子序列长度。"""
    if not a or not b:
        return 0
    prev = [0] * (len(b) + 1)
    for ch_a in a:
        curr = [0]
        for j, ch_b in enumerate(b, 1):
            if ch_a == ch_b:
                curr.append(prev[j - 1] + 1)
            else:
                curr.append(max(prev[j], curr[j - 1]))
        prev = curr
    return prev[-1]


def rouge_l(pred: str, gold: str) -> float:
    if not gold:
        return 0.0
    return lcs_length(pred, gold) / len(gold)


def repeat_ratio(text: str, n: int = 4) -> float:
    """重复 n-gram 占全部 n-gram 的比例，用来发现复读。"""
    if len(text) < n:
        return 0.0
    grams = [text[i : i + n] for i in range(len(text) - n + 1)]
    return 1.0 - len(set(grams)) / len(grams)


def chat(url: str, model: str, messages: list[dict], args: argparse.Namespace) -> str:
    payload = {
        "model": model,
        "messages": messages,
        "temperature": args.temperature,
        "top_p": args.top_p,
        "max_tokens": args.max_tokens,
        "stream": False,
        "seed": args.seed,
    }
    request = urllib.request.Request(
        f"{url.rstrip('/')}/chat/completions",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=args.timeout) as response:
        body = json.loads(response.read().decode("utf-8"))
    return (body["choices"][0]["message"].get("content") or "").strip()


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, OSError):
        pass

    args = parse_args()

    rows: list[dict] = []
    with open(args.data, encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
            if len(rows) >= args.limit:
                break
    if not rows:
        print("数据为空", file=sys.stderr)
        return 1

    print(f"目标 {args.url}  模型 {args.model}  样本 {len(rows)} 条")
    print(f"system prompt: {'丢弃' if args.no_system else '保留'}  "
          f"temperature={args.temperature}")

    results = []
    for index, row in enumerate(rows, 1):
        messages = [dict(m) for m in row["messages"][:-1]]
        if args.no_system:
            messages = [m for m in messages if m["role"] != "system"]
        try:
            reply = chat(args.url, args.model, messages, args)
            error = ""
        except (urllib.error.URLError, TimeoutError, KeyError) as exc:
            reply, error = "", f"{type(exc).__name__}: {exc}"

        gold = row["messages"][-1]["content"]
        prompt = row["messages"][-2]["content"]
        results.append(
            {
                "id": index,
                "prompt": prompt,
                "gold": gold,
                "reply": reply,
                "error": error,
                "len": len(reply),
                "gold_len": len(gold),
                "rouge_l": round(rouge_l(reply, gold), 4),
                "repeat": round(repeat_ratio(reply), 4),
                "viol": int(any(word in reply for word in OUT_OF_ROLE) or not reply),
            }
        )
        if index % 10 == 0 or index == len(rows):
            print(f"  完成 {index}/{len(rows)}")

    out = Path(args.out)
    with out.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(results[0].keys()))
        writer.writeheader()
        writer.writerows(results)

    replies = [r["len"] for r in results if r["reply"]]
    golds = [r["gold_len"] for r in results]
    scores = [r["rouge_l"] for r in results]

    print()
    print("=" * 46)
    print(f"样本数          {len(results)}")
    print(f"空回复          {sum(1 for r in results if not r['reply'])} 条")
    if replies:
        print(f"回答字数        平均 {statistics.mean(replies):.1f} / 中位 {statistics.median(replies):.0f}")
    print(f"标准答案字数    平均 {statistics.mean(golds):.1f} / 中位 {statistics.median(golds):.0f}")
    print(f"ROUGE-L         平均 {statistics.mean(scores):.4f}")
    print(f"复读率          平均 {statistics.mean([r['repeat'] for r in results]):.4f}")
    print(f"跳戏/空回复      {sum(r['viol'] for r in results)} 条 "
          f"({sum(r['viol'] for r in results) / len(results) * 100:.1f}%)")
    print("=" * 46)
    print(f"明细已写入 {out}")
    print()
    print("前 2 条对照：")
    for r in results[:2]:
        print(f"  问     {r['prompt']}")
        print(f"  标准   {r['gold']}")
        print(f"  实际   {r['reply'][:60]}")
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""Prepare the 甄嬛 SFT dataset.

- Reads the provided JSON and JSONL sources.
- Uses `instruction` as the user turn and `output` as the assistant turn.
- Reads the shared system prompt from `server/persona.js`.
- Normalizes and de-duplicates prompt/answer pairs.
- Splits by prompt group into train/validation/test sets.
- Writes JSONL files and a reproducible statistics report.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
import re
import statistics
import unicodedata
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_INPUTS = [
    ROOT / "huanhuan" / "huanhuan.json",
    ROOT / "huanhuan" / "huanhuan.jsonl",
]
DEFAULT_OUT_DIR = ROOT / "training" / "data"
DEFAULT_STATS_DIR = ROOT / "training" / "stats"
PERSONA_PATH = ROOT / "server" / "persona.js"
DEFAULT_SEED = 42
DEFAULT_RATIOS = (0.8, 0.1, 0.1)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build the 甄嬛 SFT JSONL dataset.")
    parser.add_argument(
        "--inputs",
        nargs="+",
        default=[str(path.relative_to(ROOT)) for path in DEFAULT_INPUTS],
        help="Input .json or .jsonl files.",
    )
    parser.add_argument(
        "--out-dir",
        default=str(DEFAULT_OUT_DIR.relative_to(ROOT)),
        help="Output directory for all.jsonl and split files.",
    )
    parser.add_argument(
        "--stats-dir",
        default=str(DEFAULT_STATS_DIR.relative_to(ROOT)),
        help="Output directory for stats.json and report.md.",
    )
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    parser.add_argument(
        "--train-ratio",
        type=float,
        default=DEFAULT_RATIOS[0],
        help="Training ratio, default 0.8.",
    )
    parser.add_argument(
        "--val-ratio",
        type=float,
        default=DEFAULT_RATIOS[1],
        help="Validation ratio, default 0.1.",
    )
    return parser.parse_args()


def resolve_path(value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else ROOT / path


def read_text(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def load_system_prompt() -> str:
    source = read_text(PERSONA_PATH)
    marker = source.find("systemPrompt:")
    if marker == -1:
        raise RuntimeError("Cannot find systemPrompt in server/persona.js")

    start = source.find("`", marker)
    if start == -1:
        raise RuntimeError("Cannot find the system prompt backtick in server/persona.js")

    end = source.find("`", start + 1)
    if end == -1:
        raise RuntimeError("Cannot find the end of the system prompt in server/persona.js")

    prompt = source[start + 1:end].strip()
    if not prompt:
        raise RuntimeError("The system prompt is empty.")
    return prompt


def normalize_text(value: Any) -> str:
    if not isinstance(value, str):
        return ""
    text = unicodedata.normalize("NFKC", value)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    return text.strip()


def canonical_text(value: Any) -> str:
    """Normalize text for duplicate detection without changing output text."""
    text = unicodedata.normalize("NFKC", str(value or ""))
    return "".join(text.split()).casefold()


def extract_pair(record: Any) -> tuple[str, str] | None:
    if not isinstance(record, dict):
        return None

    if isinstance(record.get("messages"), list):
        messages = record["messages"]
        user = next(
            (normalize_text(item.get("content")) for item in messages if item.get("role") == "user"),
            "",
        )
        assistant = next(
            (
                normalize_text(item.get("content"))
                for item in reversed(messages)
                if item.get("role") == "assistant"
            ),
            "",
        )
        return (user, assistant) if user and assistant else None

    instruction = (
        record.get("instruction")
        or record.get("question")
        or record.get("prompt")
        or ""
    )
    output = (
        record.get("output")
        or record.get("answer")
        or record.get("completion")
        or ""
    )
    extra = record.get("input") or ""

    user = normalize_text(instruction)
    assistant = normalize_text(output)
    extra_text = normalize_text(extra)

    if extra_text:
        user = f"{user}\n\n背景：{extra_text}" if user else extra_text

    return (user, assistant) if user and assistant else None


def load_source(path: Path) -> tuple[list[Any], int]:
    records: list[Any] = []
    parse_errors = 0

    if path.suffix.lower() == ".jsonl":
        with path.open("r", encoding="utf-8") as handle:
            for line in handle:
                line = line.strip()
                if not line:
                    continue
                try:
                    records.append(json.loads(line))
                except json.JSONDecodeError:
                    parse_errors += 1
        return records, parse_errors

    try:
        data = json.loads(read_text(path))
    except json.JSONDecodeError as error:
        raise RuntimeError(f"Input file is not valid JSON: {path}") from error

    if isinstance(data, list):
        return data, 0
    if isinstance(data, dict) and isinstance(data.get("data"), list):
        return data["data"], 0

    raise RuntimeError(f"Unsupported JSON structure: {path}")


def percentile(values: list[int], ratio: float) -> int:
    if not values:
        return 0
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, math.ceil(ratio * len(ordered)) - 1))
    return ordered[index]


def length_stats(values: list[int]) -> dict[str, int | float]:
    if not values:
        return {"min": 0, "median": 0, "mean": 0, "p95": 0, "max": 0}
    return {
        "min": min(values),
        "median": statistics.median(values),
        "mean": round(statistics.mean(values), 2),
        "p95": percentile(values, 0.95),
        "max": max(values),
    }


def short_text(value: str, limit: int = 70) -> str:
    text = " ".join(value.split())
    if len(text) <= limit:
        return text
    return text[: limit - 1] + "…"


def markdown_escape(value: str) -> str:
    return value.replace("|", "\\|")


def write_jsonl(path: Path, records: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        for record in records:
            handle.write(
                json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n"
            )


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def make_message_record(system_prompt: str, user: str, assistant: str) -> dict[str, Any]:
    return {
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user},
            {"role": "assistant", "content": assistant},
        ]
    }


def main() -> int:
    args = parse_args()
    if not (0 < args.train_ratio < 1):
        raise ValueError("--train-ratio must be between 0 and 1")
    if not (0 < args.val_ratio < 1):
        raise ValueError("--val-ratio must be between 0 and 1")
    if args.train_ratio + args.val_ratio >= 1:
        raise ValueError("train + validation ratio must be less than 1")

    out_dir = resolve_path(args.out_dir)
    stats_dir = resolve_path(args.stats_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    stats_dir.mkdir(parents=True, exist_ok=True)

    system_prompt = load_system_prompt()
    source_stats: dict[str, Any] = {}
    raw_instruction_counts: Counter[str] = Counter()
    unique: dict[tuple[str, str], dict[str, Any]] = {}
    total_raw = 0
    total_valid = 0
    total_invalid = 0
    total_parse_errors = 0
    total_duplicates = 0
    total_exact_duplicates = 0
    input_nonempty = 0

    for raw_path in args.inputs:
        path = resolve_path(raw_path)
        if not path.exists():
            raise FileNotFoundError(f"Input file not found: {path}")

        label = path.relative_to(ROOT).as_posix() if path.is_relative_to(ROOT) else str(path)
        records, parse_errors = load_source(path)
        source = {
            "path": label,
            "raw_records": len(records),
            "parse_errors": parse_errors,
            "invalid_records": 0,
            "added_unique": 0,
            "duplicates": 0,
            "exact_duplicates": 0,
            "normalized_duplicates": 0,
            "input_nonempty": 0,
        }
        total_raw += len(records)
        total_parse_errors += parse_errors

        for record in records:
            pair = extract_pair(record)
            if not pair:
                source["invalid_records"] += 1
                total_invalid += 1
                continue

            user, assistant = pair
            total_valid += 1
            raw_instruction_counts[user] += 1

            if isinstance(record, dict) and normalize_text(record.get("input")):
                source["input_nonempty"] += 1
                input_nonempty += 1

            exact_key = (user, assistant)
            normalized_key = (canonical_text(user), canonical_text(assistant))

            if normalized_key in unique:
                source["duplicates"] += 1
                total_duplicates += 1

                # Track whether the duplicate was exact or only normalization-equal.
                current = unique[normalized_key]
                if exact_key == (current["user"], current["assistant"]):
                    source["exact_duplicates"] += 1
                    total_exact_duplicates += 1
                else:
                    source["normalized_duplicates"] += 1
                current["sources"].add(label)
                continue

            unique[normalized_key] = {
                "user": user,
                "assistant": assistant,
                "prompt_key": canonical_text(user),
                "sources": {label},
            }
            source["added_unique"] += 1

        source_stats[label] = source

    if not unique:
        raise RuntimeError("No valid training records found.")

    records = list(unique.values())
    total_unique = len(records)
    prompt_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for record in records:
        prompt_groups[record["prompt_key"]].append(record)

    group_items = list(prompt_groups.items())
    rng = random.Random(args.seed)
    rng.shuffle(group_items)

    total = len(records)
    train_target = round(total * args.train_ratio)
    val_target = round(total * args.val_ratio)
    test_target = total - train_target - val_target

    split_names = ("train", "validation", "test")
    splits: dict[str, list[dict[str, Any]]] = {name: [] for name in split_names}
    split_groups: dict[str, int] = {name: 0 for name in split_names}
    group_targets = {
        "train": train_target,
        "validation": val_target,
        "test": test_target,
    }

    for _, group in group_items:
        if len(splits["train"]) < group_targets["train"]:
            target = "train"
        elif len(splits["validation"]) < group_targets["validation"]:
            target = "validation"
        else:
            target = "test"

        splits[target].extend(group)
        split_groups[target] += 1

    # A deterministic shuffle inside each split avoids source-order bias.
    for index, name in enumerate(split_names):
        split_rng = random.Random(args.seed + 1000 + index)
        split_rng.shuffle(splits[name])

    def build_jsonl(record: dict[str, Any]) -> dict[str, Any]:
        return make_message_record(system_prompt, record["user"], record["assistant"])

    all_messages = [build_jsonl(record) for record in records]
    split_messages = {
        name: [build_jsonl(record) for record in records_in_split]
        for name, records_in_split in splits.items()
    }

    all_path = out_dir / "all.jsonl"
    train_path = out_dir / "train.jsonl"
    val_path = out_dir / "validation.jsonl"
    test_path = out_dir / "test.jsonl"

    write_jsonl(all_path, all_messages)
    write_jsonl(train_path, split_messages["train"])
    write_jsonl(val_path, split_messages["validation"])
    write_jsonl(test_path, split_messages["test"])

    # Validate duplicates, split isolation and role structure.
    seen_pairs: set[tuple[str, str]] = set()
    prompt_sets: dict[str, set[str]] = {name: set() for name in split_names}
    for name, records_in_split in splits.items():
        for record in records_in_split:
            pair_key = (canonical_text(record["user"]), canonical_text(record["assistant"]))
            if pair_key in seen_pairs:
                raise RuntimeError("Duplicate record found across output splits.")
            seen_pairs.add(pair_key)
            prompt_sets[name].add(record["prompt_key"])

    leakage = (
        (prompt_sets["train"] & prompt_sets["validation"])
        | (prompt_sets["train"] & prompt_sets["test"])
        | (prompt_sets["validation"] & prompt_sets["test"])
    )
    if leakage:
        raise RuntimeError(f"Prompt leakage across splits: {len(leakage)} prompts")

    user_lengths = [len(record["user"]) for record in records]
    assistant_lengths = [len(record["assistant"]) for record in records]
    split_summary = {}
    for name in split_names:
        count = len(splits[name])
        split_summary[name] = {
            "records": count,
            "prompt_groups": split_groups[name],
            "ratio": round(count / total, 4) if total else 0,
        }

    # Repeated instructions in the raw input, useful for understanding duplication.
    raw_repeated_instructions = [
        {"instruction": short_text(text), "count": count}
        for text, count in raw_instruction_counts.most_common(10)
        if count > 1
    ]

    # Prompts with more than one distinct answer after de-duplication.
    conflicting_prompt_groups = [
        {
            "prompt": short_text(items[0]["user"]),
            "answers": len(items),
        }
        for items in sorted(
            (items for items in prompt_groups.values() if len(items) > 1),
            key=len,
            reverse=True,
        )[:10]
    ]

    checksums = {
        "all.jsonl": sha256_file(all_path),
        "train.jsonl": sha256_file(train_path),
        "validation.jsonl": sha256_file(val_path),
        "test.jsonl": sha256_file(test_path),
    }

    stats = {
        "generated_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "seed": args.seed,
        "ratios": {
            "train": args.train_ratio,
            "validation": args.val_ratio,
            "test": round(1 - args.train_ratio - args.val_ratio, 4),
        },
        "system_prompt": {
            "source": PERSONA_PATH.relative_to(ROOT).as_posix(),
            "characters": len(system_prompt),
        },
        "inputs": source_stats,
        "counts": {
            "raw_records": total_raw,
            "valid_records": total_valid,
            "invalid_records": total_invalid,
            "parse_errors": total_parse_errors,
            "duplicates_removed": total_duplicates,
            "exact_duplicates": total_exact_duplicates,
            "normalized_duplicates": total_duplicates - total_exact_duplicates,
            "unique_records": total_unique,
            "unique_prompt_groups": len(prompt_groups),
            "input_nonempty": input_nonempty,
        },
        "splits": split_summary,
        "lengths": {
            "user_chars": length_stats(user_lengths),
            "assistant_chars": length_stats(assistant_lengths),
        },
        "duplicates": {
            "top_repeated_instructions": raw_repeated_instructions,
            "conflicting_prompt_groups": conflicting_prompt_groups,
            "prompt_groups_with_multiple_answers": sum(
                1 for items in prompt_groups.values() if len(items) > 1
            ),
        },
        "validation": {
            "duplicate_records_across_splits": 0,
            "prompt_leakage_groups": 0,
            "all_splits_nonempty": all(len(splits[name]) > 0 for name in split_names),
        },
        "files": {
            "all": str(all_path.relative_to(ROOT)),
            "train": str(train_path.relative_to(ROOT)),
            "validation": str(val_path.relative_to(ROOT)),
            "test": str(test_path.relative_to(ROOT)),
            "sha256": checksums,
        },
    }

    stats_path = stats_dir / "stats.json"
    stats_path.write_text(
        json.dumps(stats, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    repeated_lines = "\n".join(
        f"| {markdown_escape(item['instruction'])} | {item['count']} |"
        for item in raw_repeated_instructions
    ) or "| - | - |"

    conflict_lines = "\n".join(
        f"| {markdown_escape(item['prompt'])} | {item['answers']} |"
        for item in conflicting_prompt_groups
    ) or "| - | - |"

    source_lines = "\n".join(
        f"| {markdown_escape(info['path'])} | {info['raw_records']} | {info['added_unique']} | {info['duplicates']} |"
        for info in source_stats.values()
    )

    report = f"""# 甄嬛 SFT 数据准备报告

生成时间：{stats['generated_at']}

## 输入与去重

| 输入文件 | 原始记录 | 新增唯一记录 | 重复记录 |
| --- | ---: | ---: | ---: |
{source_lines}

- 合并原始记录：{total_raw}
- 有效原始记录：{total_valid}
- 无效记录：{total_invalid}
- 解析失败：{total_parse_errors}
- 去重删除：{total_duplicates}
- 最终唯一记录：{total_unique}
- 唯一提问组：{len(prompt_groups)}

> 当前 `huanhuan.json` 与 `huanhuan.jsonl` 内容完全相同，因此 JSONL 没有带来新的唯一样本；两者合并后由 {total_raw} 条变为 {total_unique} 条。

## 划分结果

| 数据集 | 记录数 | 提问组数 | 占比 |
| --- | ---: | ---: | ---: |
| 训练集 | {split_summary['train']['records']} | {split_summary['train']['prompt_groups']} | {split_summary['train']['ratio']:.2%} |
| 验证集 | {split_summary['validation']['records']} | {split_summary['validation']['prompt_groups']} | {split_summary['validation']['ratio']:.2%} |
| 测试集 | {split_summary['test']['records']} | {split_summary['test']['prompt_groups']} | {split_summary['test']['ratio']:.2%} |

划分方式：按 `user` 提问分组后进行 80/10/10 划分，防止同一个提问的不同回答跨越训练集和测试集。随机种子：`{args.seed}`。

## 长度统计

| 字段 | 最短 | 中位数 | 平均 | P95 | 最长 |
| --- | ---: | ---: | ---: | ---: | ---: |
| user 字符数 | {stats['lengths']['user_chars']['min']} | {stats['lengths']['user_chars']['median']} | {stats['lengths']['user_chars']['mean']} | {stats['lengths']['user_chars']['p95']} | {stats['lengths']['user_chars']['max']} |
| assistant 字符数 | {stats['lengths']['assistant_chars']['min']} | {stats['lengths']['assistant_chars']['median']} | {stats['lengths']['assistant_chars']['mean']} | {stats['lengths']['assistant_chars']['p95']} | {stats['lengths']['assistant_chars']['max']} |

系统提示词来源：`{stats['system_prompt']['source']}`，共 {stats['system_prompt']['characters']} 字符。

## 高频重复提问

| 提问 | 原始出现次数 |
| --- | ---: |
{repeated_lines}

## 同一提问存在多个回答的组

共 {stats['duplicates']['prompt_groups_with_multiple_answers']} 组。以下仅展示前 10 组：

| 提问 | 去重后回答数 |
| --- | ---: |
{conflict_lines}

## 输出文件

- `training/data/all.jsonl`：全部唯一记录
- `training/data/train.jsonl`：训练集
- `training/data/validation.jsonl`：验证集
- `training/data/test.jsonl`：测试集
- `training/stats/stats.json`：机器可读统计
- `training/stats/report.md`：本报告

## 校验

- 切分间重复记录：0
- 切分间提问泄漏：0
- 所有数据集非空：{'是' if stats['validation']['all_splits_nonempty'] else '否'}
- 每条记录包含 `system`、`user`、`assistant` 三条消息

## 说明

- `instruction` 作为 user 内容，`output` 作为 assistant 内容，`input` 为空时忽略。
- `huanhuan/huanhuan-100.json` 是 `huanhuan.json` 的前 100 条子集，本次未纳入训练集，避免重复样本进入划分。
- 训练前请确认剧本内容的使用授权，并遵守所用千问微调平台的格式要求。
"""

    report_path = stats_dir / "report.md"
    report_path.write_text(report, encoding="utf-8")

    print(json.dumps({
        "unique_records": total_unique,
        "splits": {name: len(splits[name]) for name in split_names},
        "duplicates_removed": total_duplicates,
        "report": str(report_path.relative_to(ROOT)),
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

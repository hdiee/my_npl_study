#!/usr/bin/env python3
"""按 self-llm《LLaMA3-8B-Instruct Lora 微调》的流程，改写为 Qwen 适配版。

骨架与教程一致：process_func → 加载模型 → LoraConfig → TrainingArguments → Trainer。
不同的地方只有一处关键：**用 Qwen 自己的 chat template，不手拼 Llama3 的
<|start_header_id|> / <|eot_id|>**。其余差异见 --help 与 README。

云端用法（24 GB，8B）：

    python train_qlora.py --model Qwen/Qwen3-8B --data ../data/train.jsonl \\
        --val-data ../data/validation.jsonl --output ../output/qwen3-8b-lora

显存不够就加 --load-4bit（QLoRA）：

    python train_qlora.py --model Qwen/Qwen3-8B --data ../data/train.jsonl --load-4bit

本地只做参数检查不训练：

    python train_qlora.py --help
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from process_func import IGNORE_INDEX, build_sft_example, make_renderer  # noqa: E402

DEFAULT_MODEL = "Qwen/Qwen3-8B"
DEFAULT_MAX_LENGTH = 1536
LORA_TARGETS = [
    "q_proj",
    "k_proj",
    "v_proj",
    "o_proj",
    "gate_proj",
    "up_proj",
    "down_proj",
]


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Qwen 版 LoRA/QLoRA 微调（对照 self-llm LLaMA3 教程）",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument("--model", default=DEFAULT_MODEL, help="模型路径或 hub id")
    parser.add_argument("--data", default="train.jsonl", help="训练集 JSONL（messages 格式）")
    parser.add_argument("--val-data", default=None, help="验证集 JSONL，省略则不评估")
    parser.add_argument("--output", default="./output/lora", help="输出目录")
    parser.add_argument("--max-length", type=int, default=DEFAULT_MAX_LENGTH)
    parser.add_argument("--batch-size", type=int, default=2, help="单卡 batch；8B 建议 1~2")
    parser.add_argument("--grad-accum", type=int, default=8)
    parser.add_argument("--epochs", type=float, default=2.0)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--lora-r", type=int, default=16)
    parser.add_argument("--lora-alpha", type=int, default=32)
    parser.add_argument("--lora-dropout", type=float, default=0.05)
    parser.add_argument("--load-4bit", action="store_true", help="启用 QLoRA（bitsandbytes）")
    parser.add_argument("--save-steps", type=int, default=200)
    parser.add_argument("--logging-steps", type=int, default=10)
    parser.add_argument("--limit", type=int, default=0, help="只用前 N 条，0 表示全部（冒烟测试用）")
    return parser.parse_args(argv)


def load_jsonl(path: str) -> list[dict]:
    rows: list[dict] = []
    with open(path, encoding="utf-8") as handle:
        for line in handle:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    if not rows:
        raise SystemExit(f"数据为空：{path}")
    return rows


def build_dataset(rows: list[dict], tokenizer, max_length: int):
    from datasets import Dataset

    render = make_renderer(tokenizer, enable_thinking=False)

    def encode(text: str) -> list[int]:
        return tokenizer(text, add_special_tokens=False)["input_ids"]

    dropped = 0

    def process_func(example: dict) -> dict:
        nonlocal dropped
        built = build_sft_example(example["messages"], render, encode, max_length)
        if built is None:
            dropped += 1
            # 返回空样本，后面由 filter 掉
            return {"input_ids": [], "attention_mask": [], "labels": []}
        return {
            "input_ids": built.input_ids,
            "attention_mask": built.attention_mask,
            "labels": built.labels,
        }

    dataset = Dataset.from_list(rows)
    tokenized = dataset.map(
        process_func, remove_columns=dataset.column_names, desc="编码中"
    )
    before = len(tokenized)
    tokenized = tokenized.filter(lambda row: len(row["input_ids"]) > 0)
    if dropped:
        print(f"丢弃超长样本 {before - len(tokenized)} 条（回答本身超过 max_length）")
    return tokenized


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)

    import torch
    from peft import LoraConfig, TaskType, get_peft_model, prepare_model_for_kbit_training
    from transformers import (
        AutoModelForCausalLM,
        AutoTokenizer,
        DataCollatorForSeq2Seq,
        Trainer,
        TrainingArguments,
    )

    if not torch.cuda.is_available():
        raise SystemExit("CUDA 不可用：这台机器不能训练，先修 torch")

    tokenizer = AutoTokenizer.from_pretrained(
        args.model, trust_remote_code=True, padding_side="right"
    )
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    model_kwargs: dict = {
        "trust_remote_code": True,
        "device_map": "auto",
        "torch_dtype": torch.bfloat16,
    }
    if args.load_4bit:
        from transformers import BitsAndBytesConfig

        model_kwargs["quantization_config"] = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_use_double_quant=True,
            bnb_4bit_compute_dtype=torch.bfloat16,
        )
        model_kwargs.pop("torch_dtype")

    model = AutoModelForCausalLM.from_pretrained(args.model, **model_kwargs)
    model.config.use_cache = False

    lora_config = LoraConfig(
        task_type=TaskType.CAUSAL_LM,
        target_modules=LORA_TARGETS,
        inference_mode=False,
        r=args.lora_r,
        lora_alpha=args.lora_alpha,
        lora_dropout=args.lora_dropout,
    )

    if args.load_4bit:
        model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)
    else:
        model.enable_input_require_grads()

    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    rows = load_jsonl(args.data)
    if args.limit:
        rows = rows[: args.limit]
    train_dataset = build_dataset(rows, tokenizer, args.max_length)

    eval_dataset = None
    if args.val_data:
        eval_rows = load_jsonl(args.val_data)
        if args.limit:
            eval_rows = eval_rows[: max(1, args.limit // 5)]
        eval_dataset = build_dataset(eval_rows, tokenizer, args.max_length)

    training_args = TrainingArguments(
        output_dir=args.output,
        per_device_train_batch_size=args.batch_size,
        gradient_accumulation_steps=args.grad_accum,
        learning_rate=args.lr,
        num_train_epochs=args.epochs,
        logging_steps=args.logging_steps,
        save_steps=args.save_steps,
        save_total_limit=3,
        bf16=True,
        gradient_checkpointing=True,
        lr_scheduler_type="cosine",
        warmup_ratio=0.1,
        report_to="none",
        eval_strategy="steps" if eval_dataset else "no",
        eval_steps=args.save_steps,
        per_device_eval_batch_size=args.batch_size,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=eval_dataset,
        data_collator=DataCollatorForSeq2Seq(
            tokenizer=tokenizer, padding=True, label_pad_token_id=IGNORE_INDEX
        ),
    )

    print(f"训练样本 {len(train_dataset)} 条，max_length={args.max_length}，"
          f"4bit={args.load_4bit}，输出目录 {args.output}")
    trainer.train()
    trainer.save_model(args.output)
    tokenizer.save_pretrained(args.output)
    print(f"完成，LoRA 权重已存到 {args.output}（约几十 MB）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

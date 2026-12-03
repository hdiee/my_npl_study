#!/usr/bin/env python3
"""适配 Qwen 的 process_func：把 messages 格式的 SFT 数据变成 (input_ids, labels)。

这一步解决四件事，顺序不能错：

1. 用 Qwen 自己的 chat template 渲染，不手拼 <|im_start|>；
2. 只监督最后一条 assistant 回复，system 与 user 一律 -100；
3. 校验 prompt 文本确实是 full 文本的前缀，避免 BPE 在拼接边界上漂移；
4. 超长时从左侧截断 prompt（保住回答完整），回答本身超长则整条丢弃并计数。

用法（训练框架会调用 make_process_func 返回的函数）：

    from process_func import make_process_func
    process_func = make_process_func(tokenizer, max_length=1536)
    row = process_func({"messages": [...]})

本地自检（不需要 GPU、不需要 transformers，用替身分词器验证掩码算术）：

    python training/scripts/process_func.py --selftest
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Sequence

IGNORE_INDEX = -100
DEFAULT_MAX_LENGTH = 1536

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_TRAIN = ROOT / "training" / "data" / "train.jsonl"


@dataclass
class SftExample:
    """一条样本的编码结果。labels 中 -100 表示不参与 loss。"""

    input_ids: list[int]
    labels: list[int]
    prompt_tokens: int
    answer_tokens: int
    truncated: bool = False

    @property
    def attention_mask(self) -> list[int]:
        return [1] * len(self.input_ids)

    @property
    def supervised_tokens(self) -> int:
        return sum(1 for value in self.labels if value != IGNORE_INDEX)


def _validate(messages: Sequence[dict[str, str]]) -> None:
    if not messages:
        raise ValueError("messages 为空")
    roles = [message.get("role") for message in messages]
    if roles[-1] != "assistant":
        raise ValueError(f"最后一条必须是 assistant，实际是 {roles[-1]!r}")
    if roles.count("assistant") != 1:
        raise ValueError(
            f"当前实现只支持单轮问答，assistant 出现 {roles.count('assistant')} 次；"
            "多轮请改用增量渲染版本"
        )
    for message in messages:
        if not str(message.get("content", "")).strip():
            raise ValueError(f"role={message.get('role')!r} 的 content 为空")


def _chat(
    messages: Sequence[dict[str, str]],
    render: Callable[..., str],
    add_generation_prompt: bool,
) -> str:
    return render(messages, add_generation_prompt=add_generation_prompt)


def build_sft_example(
    messages: Sequence[dict[str, str]],
    render: Callable[..., str],
    encode: Callable[[str], list[int]],
    max_length: int = DEFAULT_MAX_LENGTH,
) -> SftExample | None:
    """渲染 + 掩码 + 截断。返回 None 表示这条样本必须丢弃（回答本身超长）。"""

    _validate(messages)

    prompt_text = _chat(messages[:-1], render, add_generation_prompt=True)
    full_text = _chat(messages, render, add_generation_prompt=False)

    if not full_text.startswith(prompt_text):
        raise ValueError(
            "prompt 文本不是 full 文本的前缀，chat template 行为不符合预期；"
            "此时拼接会错位，不能静默继续"
        )

    full_ids = encode(full_text)
    prompt_ids = encode(prompt_text)

    if full_ids[: len(prompt_ids)] != prompt_ids:
        # 理论上不该发生：同前缀两次编码结果必须一致。退化处理会引入 BPE 边界误差，
        # 所以宁可报错，让人去看模板。
        raise ValueError("prompt 的 token 序列不是 full 的前缀，分词在边界上不一致")

    labels = [IGNORE_INDEX] * len(prompt_ids) + full_ids[len(prompt_ids) :]
    prompt_tokens = len(prompt_ids)
    answer_tokens = len(full_ids) - prompt_tokens
    truncated = False

    if len(full_ids) > max_length:
        overflow = len(full_ids) - max_length
        if prompt_tokens - overflow <= 0:
            # 截断只能吃掉 prompt，剩下还不够放回答：这条放弃。
            return None
        full_ids = full_ids[overflow:]
        labels = labels[overflow:]
        prompt_tokens -= overflow
        truncated = True

    example = SftExample(
        input_ids=full_ids,
        labels=labels,
        prompt_tokens=prompt_tokens,
        answer_tokens=answer_tokens,
        truncated=truncated,
    )
    if example.supervised_tokens == 0:
        raise ValueError("没有任何可监督 token，掩码逻辑有问题")
    return example


def _make_renderer(tokenizer: Any, enable_thinking: bool) -> Callable[..., str]:
    """包装 apply_chat_template，兼容不接受 enable_thinking 的旧模板。"""

    def render(messages: Sequence[dict[str, str]], add_generation_prompt: bool) -> str:
        kwargs: dict[str, Any] = {
            "tokenize": False,
            "add_generation_prompt": add_generation_prompt,
        }
        try:
            return tokenizer.apply_chat_template(
                messages, enable_thinking=enable_thinking, **kwargs
            )
        except TypeError:
            # 非 Qwen3 模板没有 enable_thinking 参数
            return tokenizer.apply_chat_template(messages, **kwargs)

    return render


# 公开别名：train_qlora.py 等脚本需要自己拿 renderer
make_renderer = _make_renderer


def make_process_func(
    tokenizer: Any,
    max_length: int = DEFAULT_MAX_LENGTH,
    enable_thinking: bool = False,
) -> Callable[[dict[str, Any]], dict[str, list[int]]]:
    """返回可直接交给数据集流水线的 process_func。"""

    render = _make_renderer(tokenizer, enable_thinking)

    def encode(text: str) -> list[int]:
        return tokenizer(text, add_special_tokens=False)["input_ids"]

    def process_func(example: dict[str, Any]) -> dict[str, list[int]]:
        built = build_sft_example(example["messages"], render, encode, max_length)
        if built is None:
            raise ValueError("回答本身超过 max_length，应在数据预处理阶段过滤")
        return {
            "input_ids": built.input_ids,
            "attention_mask": built.attention_mask,
            "labels": built.labels,
        }

    return process_func


def llamafactory_converter(row: dict[str, Any], **_: Any) -> dict[str, Any]:
    """LLaMA-Factory 的 converter 钩子：只做数据体检，不改内容。

    在 dataset_info.json 里用 "converter": "zhenhuan_converter" 注册即可。
    字段映射本身交给 columns/tags，不需要在这里重复。
    """

    messages = row.get("messages")
    if not isinstance(messages, list) or len(messages) != 3:
        raise ValueError(f"期望 3 条消息，实际 {len(messages) if isinstance(messages, list) else '非列表'}")
    _validate(messages)
    return {"messages": [dict(message) for message in messages]}


# --------------------------------------------------------------------------
# 本地自检：不需要真实分词器，验证掩码与截断的算术是否成立
# --------------------------------------------------------------------------


class StubTokenizer:
    """字符级替身，只实现 process_func 用到的两个接口。

    chat template 的形态模仿 Qwen：<|im_start|>role\ncontent<|im_end|>\n
    """

    EOT = "<|im_end|>"
    HEADER = "<|im_start|>"
    ASSISTANT_PREFIX = "<|im_start|>assistant\n"

    def __init__(self) -> None:
        self._to_id: dict[str, int] = {}
        self._to_token: dict[int, str] = {}

    def _id(self, char: str) -> int:
        if char not in self._to_id:
            index = len(self._to_id)
            self._to_id[char] = index
            self._to_token[index] = char
        return self._to_id[char]

    def apply_chat_template(
        self,
        messages: Sequence[dict[str, str]],
        tokenize: bool = False,
        add_generation_prompt: bool = False,
        enable_thinking: bool | None = None,
        **_: Any,
    ) -> str:
        parts = [
            f"{self.HEADER}{message['role']}\n{message['content']}{self.EOT}\n"
            for message in messages
        ]
        if add_generation_prompt:
            parts.append(self.ASSISTANT_PREFIX)
        return "".join(parts)

    def __call__(self, text: str, add_special_tokens: bool = False) -> dict[str, list[int]]:
        return {"input_ids": [self._id(char) for char in text]}

    def decode(self, ids: Sequence[int]) -> str:
        return "".join(self._to_token[index] for index in ids)


def _selftest(data_path: Path, sample: int) -> int:
    tokenizer = StubTokenizer()
    process_func = make_process_func(tokenizer, max_length=DEFAULT_MAX_LENGTH)
    render = _make_renderer(tokenizer, enable_thinking=False)

    failures: list[str] = []
    checked = 0
    dropped = 0
    truncated = 0

    with data_path.open(encoding="utf-8") as handle:
        for line_no, line in enumerate(handle, 1):
            if checked >= sample:
                break
            line = line.strip()
            if not line:
                continue
            row = json.loads(line)
            messages = row["messages"]
            built = build_sft_example(
                messages, render, lambda text: tokenizer(text)["input_ids"]
            )
            if built is None:
                dropped += 1
                continue
            checked += 1
            truncated += int(built.truncated)

            supervised_ids = [
                token_id
                for token_id, label in zip(built.input_ids, built.labels)
                if label != IGNORE_INDEX
            ]
            supervised_text = tokenizer.decode(supervised_ids)
            expected = messages[-1]["content"] + StubTokenizer.EOT + "\n"

            if supervised_text != expected:
                failures.append(
                    f"line {line_no}: 被监督内容不等于 assistant 回答\n"
                    f"  期望 {expected!r}\n  实际 {supervised_text!r}"
                )
            if built.supervised_tokens != built.answer_tokens:
                failures.append(f"line {line_no}: 监督 token 数与回答长度不一致")
            if len(built.input_ids) != len(built.labels):
                failures.append(f"line {line_no}: input_ids 与 labels 长度不一致")
            if built.input_ids[built.prompt_tokens] != tokenizer._id(expected[0]):
                failures.append(f"line {line_no}: 掩码边界切错了位置")

            # 输出端：prompt 里绝不应出现任何可训练 token
            prompt_part = built.labels[: built.prompt_tokens]
            if any(label != IGNORE_INDEX for label in prompt_part):
                failures.append(f"line {line_no}: prompt 区域出现可训练 token")

    # 截断用例：max_length 刚好放不下，必须保住回答
    sample_row = json.loads(data_path.read_text(encoding="utf-8").splitlines()[0])
    tight = build_sft_example(
        sample_row["messages"], render, lambda t: tokenizer(t)["input_ids"], max_length=200
    )
    if tight is None:
        failures.append("截断用例：回答明明放得下却被丢弃")
    else:
        tail = tokenizer.decode(
            [t for t, l in zip(tight.input_ids, tight.labels) if l != IGNORE_INDEX]
        )
        if tail != sample_row["messages"][-1]["content"] + StubTokenizer.EOT + "\n":
            failures.append("截断用例：从左侧截断后回答被破坏")

    # 回答超长用例：必须返回 None 而不是产生空监督样本
    long_row = {
        "messages": [
            {"role": "system", "content": "人设"},
            {"role": "user", "content": "问"},
            {"role": "assistant", "content": "答" * 500},
        ]
    }
    if build_sft_example(long_row["messages"], render, lambda t: tokenizer(t)["input_ids"], max_length=100) is not None:
        failures.append("超长用例：应当丢弃却返回了样本")

    print(f"检查样本 {checked} 条（丢弃 {dropped}，截断 {truncated}）")
    if failures:
        print(f"失败 {len(failures)} 项：")
        for failure in failures[:10]:
            print(" -", failure)
        return 1
    print("全部通过：system/user 被掩码，只有 assistant 回答参与 loss，截断保留回答")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Qwen 适配的 process_func 与自检")
    parser.add_argument("--selftest", action="store_true", help="用替身分词器验证掩码逻辑")
    parser.add_argument("--data", default=str(DEFAULT_TRAIN), help="自检使用的 JSONL")
    parser.add_argument("--sample", type=int, default=200, help="自检抽样条数")
    args = parser.parse_args()

    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, OSError):
        pass

    if args.selftest:
        return _selftest(Path(args.data), args.sample)
    parser.print_help()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

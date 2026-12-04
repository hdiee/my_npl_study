#!/usr/bin/env python3
"""生成 Ollama 的 Modelfile，自动把 persona.js 里的人设写成 SYSTEM。

训练时每条样本都带这段 717 字人设，模型学的是「给定人设，用甄嬛口吻回答」。
推理时若不带 SYSTEM，模型会退回底座行为（自称通义千问、叫小林之类）。

    python make_ollama_modelfile.py --dir D:\\models\\zhenhuan
    # 然后：ollama create zhenhuan -f D:\\models\\zhenhuan\\Modelfile

可选：
    --gguf zhenhuan-q4_k_m.gguf   指定 GGUF 文件名（默认自动找）
    --num-ctx 4096                上下文长度
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_PERSONA = ROOT / "server" / "persona.js"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="生成 Ollama Modelfile")
    parser.add_argument("--dir", required=True, help="GGUF 所在目录，Modelfile 也写在这里")
    parser.add_argument("--persona", default=str(DEFAULT_PERSONA), help="persona.js 路径")
    parser.add_argument("--gguf", default=None, help="GGUF 文件名，默认自动查找")
    parser.add_argument("--num-ctx", type=int, default=4096)
    parser.add_argument("--temperature", type=float, default=0.7)
    parser.add_argument("--top-p", type=float, default=0.8)
    parser.add_argument(
        "--chatml",
        action="store_true",
        help="用显式 ChatML 模板覆盖 GGUF 自带模板（关闭思考模式，与训练格式一致）",
    )
    return parser.parse_args()


def extract_system_prompt(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    match = re.search(r"systemPrompt:\s*`(.*?)`", text, re.S)
    if not match:
        raise SystemExit(f"没能在 {path} 里找到 systemPrompt 模板字符串")
    prompt = match.group(1).strip()
    if len(prompt) < 100:
        raise SystemExit(f"提取到的人设太短（{len(prompt)} 字符），检查正则是否匹配错")
    return prompt


def pick_gguf(directory: Path, explicit: str | None) -> str:
    if explicit:
        return explicit
    candidates = sorted(directory.glob("*.gguf"))
    if not candidates:
        raise SystemExit(f"{directory} 里没有 .gguf 文件")
    # 优先 Q4_K_M，否则取第一个
    for path in candidates:
        if "q4_k_m" in path.name.lower():
            return path.name
    return candidates[0].name


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except (AttributeError, OSError):
        pass

    args = parse_args()
    directory = Path(args.dir)
    if not directory.is_dir():
        raise SystemExit(f"目录不存在：{directory}")

    gguf = pick_gguf(directory, args.gguf)
    if not (directory / gguf).exists():
        raise SystemExit(f"GGUF 不存在：{directory / gguf}")

    persona = extract_system_prompt(Path(args.persona))
    if '"""' in persona:
        raise SystemExit('人设里含有三个连续引号，会破坏 Modelfile 语法')

    parts = [f"FROM ./{gguf}\n", f'SYSTEM """{persona}"""\n']
    if args.chatml:
        # 与训练时的 apply_chat_template(enable_thinking=False) 完全一致的 ChatML：
        # 没有  thinking 段，assistant 之后直出正文。
        template = (
            "{{- range .Messages }}<|im_start|>{{ .Role }}\n"
            "{{ .Content }}<|im_end|>\n"
            "{{ end }}<|im_start|>assistant\n"
        )
        parts.append(f'TEMPLATE """{template}"""\n')
    parts.append(f"PARAMETER num_ctx {args.num_ctx}\n")
    parts.append(f"PARAMETER temperature {args.temperature}\n")
    parts.append(f"PARAMETER top_p {args.top_p}\n")
    modelfile = "".join(parts)

    target = directory / "Modelfile"
    target.write_text(modelfile, encoding="utf-8")

    print(f"GGUF     : {gguf}")
    print(f"人设     : {len(persona)} 字符（来自 {args.persona}）")
    print(f"上下文   : {args.num_ctx}")
    print(f"已写入   : {target}")
    print()
    print("下一步：")
    print(f'  ollama create zhenhuan -f "{target}"')
    print('  ollama run zhenhuan "你是谁？"')
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

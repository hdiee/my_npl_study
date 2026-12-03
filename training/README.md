# 甄嬛 SFT 数据集

本目录由 `training/scripts/prepare_dataset.py` 生成，用于后续的千问 SFT 微调。

## 数据映射

- `instruction` → `user`
- `output` → `assistant`
- `input` 为空时忽略
- `system` 使用 `server/persona.js` 中的甄嬛人设提示词

每条 JSONL 记录的格式：

```json
{"messages":[
  {"role":"system","content":"甄嬛人设提示词"},
  {"role":"user","content":"用户提问"},
  {"role":"assistant","content":"甄嬛回答"}
]}
```

## 生成结果

| 文件 | 用途 | 记录数 |
| --- | --- | ---: |
| `data/all.jsonl` | 全部去重数据 | 3617 |
| `data/train.jsonl` | 训练集 | 2894 |
| `data/validation.jsonl` | 验证集 | 362 |
| `data/test.jsonl` | 测试集 | 361 |

- 原始 JSON 与 JSONL 共 7458 条
- 去重后 3617 条
- 两个来源的 3729 条内容完全相同，JSONL 没有新增唯一样本
- 按提问分组切分，避免同一提问的不同回答跨越数据集
- 随机种子：`42`
- 切分比例：80% / 10% / 10%
- 切分间重复记录：0
- 切分间提问泄漏：0

详细报告见 [stats/report.md](stats/report.md)。

## 重新生成

在项目根目录执行：

```powershell
python training/scripts/prepare_dataset.py
```

可选参数：

```powershell
python training/scripts/prepare_dataset.py --seed 42 --train-ratio 0.8 --val-ratio 0.1
```

脚本只使用 Python 标准库，不需要安装三方依赖。

## 训练时注意

1. 将 `data/train.jsonl` 上传为训练集，`data/validation.jsonl` 上传为验证集。
2. `data/test.jsonl` 只用于最终评测，不参与训练和调参。
3. 不同千问微调平台可能要求 `messages`、`prompt/completion` 或其他字段格式，上传前先对照平台文档检查。
4. 当前只完成数据准备，尚未调用任何训练 API。
5. 剧本内容请确认授权后再用于训练或公开发布。

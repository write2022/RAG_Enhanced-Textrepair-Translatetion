
from translation_graph import process_text


test_cases = [
    {
        "name": "正常文本",
        "text": "The dead-letter queue stores rejected messages.",
    },
    {
        "name": "明显 OCR 错误",
        "text": "The dead-letter queu stores rejectecl messagcs.",
    },
    {
        "name": "存在缺损的文本",
        "text": "The database connection faile because",
    },
    {
    "name": "多个独立问题",
    "text": "The servr conection faile becaus the databse is unavailabl"
    },
    {
    "name": "OCR错误与异常断行",
    "text": "The data-\nbase conection was lost."
    },
    {
    "name": "多个问题与内容缺损",
    "text": "The servr conection faile because"
    },
    {
    "name": "只有内容缺损",
    "text": "The database connection failed because"
    },
]


if __name__ == "__main__":
    for case in test_cases:
        print("\n" + "=" * 55)
        print(f"测试场景：{case['name']}")
        print(f"输入文本：{case['text']}")

        try:
            result = process_text(case["text"])

            print(f"是否需要修补：{result['needs_repair']}")
            print(f"是否采用修补：{result['repair_applied']}")
            print(f"问题类型：{result['issue_types']}")
            print(f"判断理由：{result['reason']}")
            print(f"置信度：{result['confidence']}")
            print(f"最终文本：{result['text']}")

            assert isinstance(result["text"], str)
            assert result["text"].strip()
            assert isinstance(result["needs_repair"], bool)
            assert isinstance(result["repair_applied"], bool)
            assert 0 <= result["confidence"] <= 1

            if not result["repair_applied"]:
                assert result["text"] == case["text"]

            print("基础校验：通过")

        except Exception as e:
            print(f"测试失败：{type(e).__name__}: {e}")

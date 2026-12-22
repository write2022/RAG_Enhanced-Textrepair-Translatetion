from translation_graph import validate_repair


original = "The database connection faile."


test_cases = [
    {
        "name": "低置信度",
        "state": {
            "original_text": original,
            "repaired_text": "The database connection failed.",
            "confidence": 0.60,
        },
        "expected_text": original,
        "expected_applied": False,
    },
    {
        "name": "空修补结果",
        "state": {
            "original_text": original,
            "repaired_text": "",
            "confidence": 0.95,
        },
        "expected_text": original,
        "expected_applied": False,
    },
    {
        "name": "修补结果没有变化",
        "state": {
            "original_text": original,
            "repaired_text": original,
            "confidence": 0.95,
        },
        "expected_text": original,
        "expected_applied": False,
    },
    {
        "name": "有效修补",
        "state": {
            "original_text": original,
            "repaired_text": "The database connection failed.",
            "confidence": 0.95,
        },
        "expected_text": "The database connection failed.",
        "expected_applied": True,
    },
]


if __name__ == "__main__":
    for case in test_cases:
        result = validate_repair(case["state"])

        assert result["final_text"] == case["expected_text"]
        assert result["repair_applied"] == case["expected_applied"]

        print(f"{case['name']}：通过")
        print(f"最终文本：{result['final_text']}")
        print(f"是否采用修补：{result['repair_applied']}")
        print("-" * 45)

    print("全部测试通过！")
from translation_graph import build_graph


graph = build_graph()

test_cases = [
    {
        "name": "正常文本：不需要修补",
        "text": "The dead-letter queue stores rejected messages.",
        "expected_repair": False,
    },
    {
        "name": "OCR错误：需要修补",
        "text": "The dead-letter queu stores rejectecl messagcs.",
        "expected_repair": True,
    },
]


if __name__ == "__main__":
    for case in test_cases:
        print("\n" + "=" * 55)
        print(f"测试场景：{case['name']}")

        try:
            result = graph.invoke({
                "original_text": case["text"],
                "needs_repair": False,
                "issue_types": [],
                "reason": "",
                "repaired_text": "",
                "confidence": 0.0,
                "final_text": "",
                "repair_applied": False,
            })

            print(f"是否需要修补：{result['needs_repair']}")
            print(f"是否采用修补：{result['repair_applied']}")
            print(f"最终文本：{result['final_text']}")

            assert result["needs_repair"] == case["expected_repair"]

            if not case["expected_repair"]:
                assert result["final_text"] == case["text"]
                assert result["repair_applied"] is False
            else:
                assert result["final_text"] != case["text"]
                assert result["repair_applied"] is True

            print("集成测试：通过")

        except Exception as e:
            print(f"测试失败：{type(e).__name__}: {e}")

    print("\n测试结束")
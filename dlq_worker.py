import json
import pika
import os
import re
import config
import database as db
logger
MQ_HOST = os.getenv("MQ_HOST", "localhost")
MQ_PORT = int(os.getenv("MQ_PORT", "5672"))
MQ_USER = os.getenv("MQ_USER", "guest")
MQ_PASS = os.getenv("MQ_PASS", "guest")
MQ_VHOST = "/"
MQ_HEARTBEAT = 600
MQ_BLOCKED_TIMEOUT = 300

EXCHANGE_DLX = "translate.task.dlx"
QUEUE_DLQ    = "translate.task.dlq"
ROUTING_DLQ  = "translate.dead"

def callback(ch, method, properties, body):
    """死信回调：解析 → 落库 → 无条件 ack"""
    try:
        msg = json.loads(body)
    except Exception as e:
        # # 连 JSON 都解析不了，记原始 bytes，别卡住队列
        # db.insert_dead_task(
        #     task_id="unknown_" + str(method.delivery_tag),
        #     original_msg={"raw": body.decode("utf-8", errors="ignore")},
        #     fail_reason=f"JSON解析失败: {e}",
        #     fail_stage="dlq_parse",
        # )
        # 解析失败时，清理掉 \u0000 这种 PG 无法接受的脏字符
        raw_str = body.decode("utf-8", errors="replace")
        clean_str = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', raw_str)

        try:
            db.insert_dead_task(
                task_id="unknown_" + str(method.delivery_tag),
                original_msg={"raw": clean_str},
                fail_reason=f"JSON解析失败: {e}",
                fail_stage="dlq_parse",
            )
        except Exception as db_err:
            print(f"[DLQ] 脏数据落库失败，放弃记录: {db_err}")

        # 无论落库成不成功，都必须 ack，把坏消息扔掉！
        ch.basic_ack(delivery_tag=method.delivery_tag)
        return

    task_id = msg.get("task_id", "unknown")
    # 失败原因：优先取消息里带的 error，否则取死信原因头
    fail_reason = msg.get("error") or (properties.headers or {}).get("x-death", [{}])[0].get("reason", "unknown")
    fail_stage = msg.get("stage", "unknown")
    retry_count = msg.get("retry_count", 0)

    try:
        db.insert_dead_task(task_id, msg, fail_reason, fail_stage, retry_count)
        print(f"[DLQ] 已落库 dead_tasks: task_id={task_id}, reason={fail_reason}")
    except Exception as e:
        print(f"[DLQ] 死信落库失败，丢弃该消息: {e}")

    # 死信无条件 ack，不再 nack/requeue，避免死循环
    ch.basic_ack(delivery_tag=method.delivery_tag)

def main():
    credentials = pika.PlainCredentials(MQ_USER, MQ_PASS)
    params = pika.ConnectionParameters(
        host=MQ_HOST,
        port=MQ_PORT,
        virtual_host=MQ_VHOST,
        credentials=credentials,
        heartbeat=MQ_HEARTBEAT,
        blocked_connection_timeout=MQ_BLOCKED_TIMEOUT,
    )
    conn = pika.BlockingConnection(params)
    ch = conn.channel()

    # 死信交换机和队列声明（幂等，和 mq.py 里的拓扑保持一致）
    ch.exchange_declare(exchange=EXCHANGE_DLX, exchange_type="direct", durable=True)
    ch.queue_declare(queue=QUEUE_DLQ, durable=True)
    ch.queue_bind(queue=QUEUE_DLQ, exchange=EXCHANGE_DLX, routing_key=ROUTING_DLQ)

    ch.basic_qos(prefetch_count=1)
    ch.basic_consume(queue=QUEUE_DLQ, on_message_callback=callback, auto_ack=False)
    print(f"[DLQ] 监听 {QUEUE_DLQ} 中，等待死信...")
    ch.start_consuming()

if __name__ == "__main__":
    main()
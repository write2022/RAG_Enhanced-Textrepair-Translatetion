package com.taskgateway.javagateway.controller;

import com.taskgateway.javagateway.common.Result;
import com.taskgateway.javagateway.entity.Task;
import com.taskgateway.javagateway.mapper.TaskMapper;
import lombok.Data;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/task")
public class TaskController {

    private final RabbitTemplate rabbitTemplate;
    private final TaskMapper taskMapper;

    public TaskController(RabbitTemplate rabbitTemplate, TaskMapper taskMapper) {
        this.rabbitTemplate = rabbitTemplate;
        this.taskMapper = taskMapper;
    }

    @PostMapping("/submit")
    public Result<Map<String, String>> submitTask(@RequestBody TaskRequest request) {
        String taskId = UUID.randomUUID().toString();

        Task task = new Task();
        task.setTaskId(taskId);
        task.setSourceText(request.getText() == null ? "" : request.getText());
        task.setTargetLang(request.getTargetLang() == null ? "zh" : request.getTargetLang());
        task.setTaskType("text");
        taskMapper.insert(task);

        String text = request.getText() == null ? "" : request.getText()
                .replace("\\", "\\\\")
                .replace("\"", "\\\"");
        String targetLang = request.getTargetLang() == null ? "zh" : request.getTargetLang();

        String jsonStr = "{\"task_id\":\"" + taskId + "\","
                + "\"source_text\":\"" + text + "\","
                + "\"target_lang\":\"" + targetLang + "\","
                + "\"task_type\":\"text\"}";

        rabbitTemplate.convertAndSend("translate.exchange", "translate",
                jsonStr,
                message -> {
                    message.getMessageProperties().setContentType("application/json");
                    message.getMessageProperties().setContentEncoding("UTF-8");
                    return message;
                });

        Map<String, String> response = new HashMap<>();
        response.put("taskId", taskId);
        response.put("status", "pending");

        return Result.success(response);
    }

    @GetMapping("/{taskId}")
    public Result<Task> getTask(@PathVariable String taskId) {
        Task task = taskMapper.findByTaskId(taskId);
        if (task == null) {
            return Result.error("任务不存在");
        }
        return Result.success(task);
    }

    @Data
    public static class TaskRequest {
        private String text;
        private String targetLang = "zh";
    }
}
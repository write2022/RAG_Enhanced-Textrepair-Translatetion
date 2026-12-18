package com.taskgateway.javagateway.controller;

import com.taskgateway.javagateway.common.Result;
import com.taskgateway.javagateway.entity.Task;
import com.taskgateway.javagateway.mapper.TaskMapper;
import lombok.Data;
import org.jspecify.annotations.NonNull;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import org.springframework.web.multipart.MultipartFile;
import java.io.File;
import java.io.IOException;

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

    @PostMapping("/upload")
    public Result<Map<String, String>> uploadImage(
            @RequestParam("file") @NonNull MultipartFile file,
            @RequestParam(value = "targetLang", defaultValue = "zh") String targetLang)
            throws IOException {

        if (file.isEmpty()) {
            return Result.error("文件为空");
        }

        String taskId = UUID.randomUUID().toString();

        // 保存到本地 uploads 目录，Python 消费者能读到
        String uploadDir = System.getProperty("user.dir") + File.separator + "uploads";
        File dir = new File(uploadDir);
        if (!dir.exists()) dir.mkdirs();

        String originalName = file.getOriginalFilename();
        String suffix = "";
        if (originalName != null && originalName.contains(".")) {
            suffix = originalName.substring(originalName.lastIndexOf("."));
        }

        String imagePath = uploadDir + File.separator + taskId + suffix;
        file.transferTo(new File(imagePath));

        // 1. 落库 pending
        Task task = new Task();
        task.setTaskId(taskId);
        task.setSourceText(imagePath);
        task.setTargetLang(targetLang);
        task.setTaskType("ocr");
        taskMapper.insert(task);

        // 2. 发 MQ，task_type=ocr
        String safePath = imagePath.replace("\\", "\\\\").replace("\"", "\\\"");
        String jsonStr = "{\"task_id\":\"" + taskId + "\","
                + "\"source_text\":\"" + safePath + "\","
                + "\"target_lang\":\"" + targetLang + "\","
                + "\"task_type\":\"ocr\"}";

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
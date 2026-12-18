package com.taskgateway.javagateway.controller;

import com.taskgateway.javagateway.common.Result;
import com.taskgateway.javagateway.entity.Task;
import com.taskgateway.javagateway.service.TaskService;
import lombok.Data;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/task")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    @PostMapping("/submit")
    public Result<Map<String, String>> submitTask(@RequestBody TaskRequest request) {
        String taskId = taskService.submitTextTask(request.getText(), request.getTargetLang());
        return pendingResponse(taskId);
    }

    @PostMapping("/upload")
    public Result<Map<String, String>> uploadImage(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "targetLang", defaultValue = "zh") String targetLang)
            throws IOException {

        if (file.isEmpty()) {
            return Result.error("文件为空");
        }

        String taskId = taskService.submitOcrTask(file, targetLang);
        return pendingResponse(taskId);
    }

    @GetMapping("/{taskId}")
    public Result<Task> getTask(@PathVariable String taskId) {
        Task task = taskService.getTask(taskId);
        if (task == null) {
            return Result.error("任务不存在");
        }
        return Result.success(task);
    }

    private Result<Map<String, String>> pendingResponse(String taskId) {
        Map<String, String> response = new HashMap<>();
        response.put("taskId", taskId);
        response.put("status", "pending");
        return Result.success(response);
    }

    @Data
    public static class TaskRequest {
        private String text;
        private String targetLang = "zh";
    }
}
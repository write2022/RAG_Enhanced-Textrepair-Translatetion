package com.taskgateway.javagateway.service;

import com.taskgateway.javagateway.entity.Task;
import com.taskgateway.javagateway.mapper.TaskMapper;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.web.multipart.MultipartFile;

import tools.jackson.databind.ObjectMapper;

import java.io.File;
import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@org.springframework.stereotype.Service
public class TaskService {

    private final RabbitTemplate rabbitTemplate;
    private final TaskMapper taskMapper;
    private final ObjectMapper objectMapper;

    public TaskService(
            RabbitTemplate rabbitTemplate,
            TaskMapper taskMapper,
            ObjectMapper objectMapper) {
        this.rabbitTemplate = rabbitTemplate;
        this.taskMapper = taskMapper;
        this.objectMapper = objectMapper;
    }

    public String submitTextTask(String text, String targetLang) {
        String taskId = UUID.randomUUID().toString();
        String safeText = text == null ? "" : text;
        String lang = targetLang == null ? "zh" : targetLang;

        Task task = new Task();
        task.setTaskId(taskId);
        task.setSourceText(safeText);
        task.setTargetLang(lang);
        task.setTaskType("text");
        taskMapper.insert(task);

        Map<String, Object> message = new LinkedHashMap<>();
        message.put("task_id", taskId);
        message.put("source_text", safeText);
        message.put("target_lang", lang);
        message.put("task_type", "text");

        String jsonStr = objectMapper.writeValueAsString(message);

        sendToMq(jsonStr);
        return taskId;
    }

    public String submitOcrTask(MultipartFile file, String targetLang) throws IOException {
        String taskId = UUID.randomUUID().toString();
        String lang = targetLang == null ? "zh" : targetLang;

        String uploadDir = System.getProperty("user.dir") + File.separator + "uploads";
        File dir = new File(uploadDir);
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IOException("创建上传目录失败: " + uploadDir);
        }

        String originalName = file.getOriginalFilename();
        String suffix = "";
        if (originalName != null && originalName.contains(".")) {
            suffix = originalName.substring(originalName.lastIndexOf("."));
        }

        String imagePath = uploadDir + File.separator + taskId + suffix;
        file.transferTo(new File(imagePath));

        Task task = new Task();
        task.setTaskId(taskId);
        task.setSourceText(imagePath);
        task.setTargetLang(lang);
        task.setTaskType("ocr");
        taskMapper.insert(task);

        Map<String, Object> message = new LinkedHashMap<>();
        message.put("task_id", taskId);
        message.put("source_text", imagePath);
        message.put("target_lang", lang);
        message.put("task_type", "ocr");

        String jsonStr = objectMapper.writeValueAsString(message);

        sendToMq(jsonStr);
        return taskId;
    }

    public Task getTask(String taskId) {
        return taskMapper.findByTaskId(taskId);
    }

    private void sendToMq(String jsonStr) {
        rabbitTemplate.convertAndSend("translate.exchange", "translate",
                jsonStr,
                message -> {
                    message.getMessageProperties().setContentType("application/json");
                    message.getMessageProperties().setContentEncoding("UTF-8");
                    return message;
                });
    }
}
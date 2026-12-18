package com.taskgateway.javagateway.service;

import com.taskgateway.javagateway.entity.Task;
import com.taskgateway.javagateway.mapper.TaskMapper;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.util.UUID;

@org.springframework.stereotype.Service
public class TaskService {

    private final RabbitTemplate rabbitTemplate;
    private final TaskMapper taskMapper;

    public TaskService(RabbitTemplate rabbitTemplate, TaskMapper taskMapper) {
        this.rabbitTemplate = rabbitTemplate;
        this.taskMapper = taskMapper;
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

        String escapedText = safeText
                .replace("\\", "\\\\")
                .replace("\"", "\\\"");

        String jsonStr = "{\"task_id\":\"" + taskId + "\","
                + "\"source_text\":\"" + escapedText + "\","
                + "\"target_lang\":\"" + lang + "\","
                + "\"task_type\":\"text\"}";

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

        String safePath = imagePath.replace("\\", "\\\\").replace("\"", "\\\"");
        String jsonStr = "{\"task_id\":\"" + taskId + "\","
                + "\"source_text\":\"" + safePath + "\","
                + "\"target_lang\":\"" + lang + "\","
                + "\"task_type\":\"ocr\"}";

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
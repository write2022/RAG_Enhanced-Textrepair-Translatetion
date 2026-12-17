package com.taskgateway.javagateway.entity;

import lombok.Data;
import java.time.OffsetDateTime;

@Data
public class Task {
    private String taskId;
    private String sourceText;
    private String targetLang;
    private String result;
    private String status;
    private String error;
    private OffsetDateTime createdAt;
    private OffsetDateTime finishedAt;
    private String taskType;
}
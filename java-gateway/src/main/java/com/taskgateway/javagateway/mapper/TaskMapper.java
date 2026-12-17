package com.taskgateway.javagateway.mapper;

import com.taskgateway.javagateway.entity.Task;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface TaskMapper {

    @Insert("INSERT INTO translate_task (task_id, source_text, target_lang, status, task_type) " +
            "VALUES (#{taskId}, #{sourceText}, #{targetLang}, 'pending', #{taskType})")
    void insert(Task task);

    @Select("SELECT task_id AS taskId, source_text AS sourceText, target_lang AS targetLang, " +
            "result, status, error, task_type AS taskType, created_at AS createdAt, finished_at AS finishedAt " +
            "FROM translate_task WHERE task_id = #{taskId}")
    Task findByTaskId(@Param("taskId") String taskId);
}

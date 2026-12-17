package com.taskgateway.javagateway.common;

import lombok.Data;

@Data
//- 不写泛型：只能固定返回 `Object`，使用时要强转，容易报类型转换异常；
//- 写 `<T>`：编译期就校验类型，更安全，也是后端项目里封装统一返回、Mapper、工具类最常用的写法。
public class Result<T> {
    private Integer code;
    private String msg;
    private T data;

    public static <T> Result<T> success(T data) {
        Result<T> result = new Result<>();
        result.setCode(200);
        result.setMsg("success");
        result.setData(data);
        return result;
    }
    public static <T> Result<T> error(String msg) {
        Result<T> result = new Result<>();
        result.setCode(500);
        result.setMsg(msg);
        return result;
    }
}
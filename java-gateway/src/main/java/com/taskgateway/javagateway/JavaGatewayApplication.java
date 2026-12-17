package com.taskgateway.javagateway;

import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
@MapperScan("com.taskgateway.javagateway.mapper")
public class JavaGatewayApplication {
    public static void main(String[] args) {
        SpringApplication.run(JavaGatewayApplication.class, args);
    }
}
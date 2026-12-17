package com.taskgateway.javagateway.config;

import org.springframework.amqp.core.*;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;

@Configuration
public class RabbitMQConfig {
    public static final String EXCHANGE_NAME = "translate.exchange";
    public static final String ROUTING_KEY = "translate";
    public static final String QUEUE_NAME = "translate.task";


    @Bean
    public DirectExchange translateExchange() {
        return new DirectExchange(EXCHANGE_NAME, true, false);
    }

    @Bean
    public Queue translateQueue() {
        // 这里必须加上死信队列参数，和 Python 侧完全一致
        return QueueBuilder.durable(QUEUE_NAME)
                .withArgument("x-dead-letter-exchange", "translate.task.dlx")
                .withArgument("x-dead-letter-routing-key", "translate.dead")
                .build();
    }

    @Bean
    public Binding binding(Queue translateQueue, DirectExchange translateExchange) {
        return BindingBuilder.bind(translateQueue).to(translateExchange).with(ROUTING_KEY);
    }

//    JSON 转换器
//    @Bean
//    public MessageConverter jsonMessageConverter() {
//        return new JacksonJsonMessageConverter();
//    }
//    @Bean
//    public MessageConverter jsonMessageConverter() {
//        JacksonJsonMessageConverter converter = new JacksonJsonMessageConverter();
//        // 关键：明确设置字符集为 UTF-8
//        converter.setDefaultCharset("UTF-8");
//        return converter;
//}
}
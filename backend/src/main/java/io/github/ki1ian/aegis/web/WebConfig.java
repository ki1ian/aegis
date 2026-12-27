package io.github.ki1ian.aegis.web;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
class WebConfig implements WebMvcConfigurer {

  private final IngestionGuard ingestionGuard;

  WebConfig(IngestionGuard ingestionGuard) {
    this.ingestionGuard = ingestionGuard;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(ingestionGuard).addPathPatterns("/api/v1/events");
  }
}

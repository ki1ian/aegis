package io.github.ki1ian.aegis.web;

import org.apache.tomcat.util.buf.EncodedSolidusHandling;
import org.springframework.boot.tomcat.TomcatConnectorCustomizer;
import org.springframework.context.annotation.Bean;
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

  /**
   * Agent keys may contain slashes. In an address they are written as %2F or %5C, which Tomcat
   * refuses unless told to leave them to the application.
   */
  @Bean
  static TomcatConnectorCustomizer slashesInAgentKeys() {
    return connector -> {
      connector.setEncodedSolidusHandling(EncodedSolidusHandling.PASS_THROUGH.getValue());
      connector.setEncodedReverseSolidusHandling(EncodedSolidusHandling.PASS_THROUGH.getValue());
    };
  }
}

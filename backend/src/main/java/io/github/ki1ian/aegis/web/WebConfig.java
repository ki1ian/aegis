package io.github.ki1ian.aegis.web;

import java.time.Duration;
import org.apache.tomcat.util.buf.EncodedSolidusHandling;
import org.springframework.boot.tomcat.TomcatConnectorCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
class WebConfig implements WebMvcConfigurer {

  private final HostCheck hostCheck;
  private final DemoMode demoMode;
  private final IngestionGuard ingestionGuard;

  WebConfig(HostCheck hostCheck, DemoMode demoMode, IngestionGuard ingestionGuard) {
    this.hostCheck = hostCheck;
    this.demoMode = demoMode;
    this.ingestionGuard = ingestionGuard;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registry) {
    // Everything, also the page itself.
    registry.addInterceptor(hostCheck);
    registry.addInterceptor(demoMode);
    registry.addInterceptor(ingestionGuard).addPathPatterns(DemoMode.EVENTS);
  }

  /**
   * The page's scripts, styles and fonts have a fingerprint of their content in their names, so a
   * browser can keep them for good. Everything else, above all index.html, is asked for each time
   * (see application.properties). Otherwise an update of Aegis might not show.
   */
  @Override
  public void addResourceHandlers(ResourceHandlerRegistry registry) {
    registry
        .addResourceHandler("/assets/**")
        .addResourceLocations("classpath:/static/assets/")
        .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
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

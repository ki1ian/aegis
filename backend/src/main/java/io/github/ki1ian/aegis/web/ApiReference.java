package io.github.ki1ian.aegis.web;

import io.github.ki1ian.aegis.Product;
import io.github.ki1ian.aegis.agent.AgentState;
import io.github.ki1ian.aegis.event.EventRequest;
import io.github.ki1ian.aegis.event.EventType;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The API reference (OpenAPI) that is built from the controllers. This class adds what the
 * controllers cannot tell: the title, the key, the shape of errors and the lists of allowed values.
 */
@Configuration
class ApiReference {

  static final String KEY = "ingestionKey";

  /** The shape {@link ApiErrors} gives to errors. */
  record Problem(
      String title, int status, String detail, String code, List<ApiErrors.FieldProblem> errors) {}

  @Bean
  OpenAPI about() {
    return new OpenAPI()
        .info(
            new Info()
                .title(Product.NAME + " API")
                .version("v1")
                .description("Receives events from agents and tells what the agents are doing.")
                .license(new License().name("MIT").identifier("MIT")))
        // Relative, so that the document is the same wherever the server runs.
        .servers(List.of(new Server().url("/")));
  }

  @Bean
  @SuppressWarnings("unchecked")
  OpenApiCustomizer details() {
    return api -> {
      api.getComponents()
          .addSecuritySchemes(
              KEY,
              new SecurityScheme()
                  .type(SecurityScheme.Type.APIKEY)
                  .in(SecurityScheme.In.HEADER)
                  .name(IngestionGuard.KEY_HEADER)
                  .description("The API_KEY from the server's .env file."));
      ModelConverters.getInstance(true).readAll(Problem.class).forEach(api::schema);

      allow(api, "EventRequest", "type", Stream.of(EventType.values()).map(EventType::wireName));
      allow(api, "AgentView", "state", Stream.of(AgentState.values()).map(AgentState::wireName));

      // Answers always contain all of their fields. Fields that can be null say so themselves.
      Stream.of(
              "AgentList",
              "AgentView",
              "Page",
              "StoredEvent",
              "Receipt",
              "LiveMessage",
              "Telemetry",
              "Fleet",
              "AgentNumbers",
              "About")
          .map(api.getComponents().getSchemas()::get)
          .forEach(schema -> schema.setRequired(List.copyOf(schema.getProperties().keySet())));

      // This pattern is written the Java way, which other languages and tools misread.
      api.getComponents().getSchemas().values().stream()
          .flatMap(schema -> ((Map<String, Schema<?>>) schema.getProperties()).values().stream())
          .filter(property -> EventRequest.TEXT.equals(property.getPattern()))
          .forEach(property -> property.pattern(null).description(EventRequest.TEXT_RULE));

      api.getPaths().values().stream()
          .flatMap(path -> path.readOperations().stream())
          .flatMap(operation -> operation.getResponses().entrySet().stream())
          .filter(response -> !response.getKey().startsWith("2"))
          .forEach(response -> describeError(response.getValue()));
    };
  }

  @SuppressWarnings("unchecked")
  private static void allow(OpenAPI api, String schema, String property, Stream<String> values) {
    Schema<?> all = api.getComponents().getSchemas().get(schema);
    ((Schema<String>) all.getProperties().get(property)).setEnum(values.toList());
  }

  private static void describeError(ApiResponse response) {
    response.setContent(
        new Content()
            .addMediaType(
                "application/problem+json",
                new MediaType().schema(new Schema<>().$ref("Problem"))));
  }
}

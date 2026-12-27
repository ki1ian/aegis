package io.github.ki1ian.aegis;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Starts a temporary PostgreSQL in Docker for a test and points the application at it.
 *
 * <p>Use the same image as {@code compose.yaml}, so tests run against the database people run.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestDatabase {

  @Bean
  @ServiceConnection
  PostgreSQLContainer postgres() {
    return new PostgreSQLContainer("postgres:19-alpine");
  }
}

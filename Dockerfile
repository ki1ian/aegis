# Builds Aegis as one image: the server, which also delivers the page.
# "docker compose up --build" uses it. Nothing but Docker has to be installed.

# 1. The page
FROM --platform=$BUILDPLATFORM node:26-alpine AS page
WORKDIR /frontend
# The packages first: Docker reuses this part as long as these two files stay the same.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. The server, with the page inside
FROM --platform=$BUILDPLATFORM eclipse-temurin:25-jdk AS server
WORKDIR /backend
COPY backend/.mvn .mvn
COPY backend/mvnw backend/pom.xml ./
RUN ./mvnw -B -q dependency:go-offline
COPY backend/src src
COPY --from=page /frontend/dist src/main/resources/static
# The tests need Docker themselves, so they run before this, in CI.
RUN ./mvnw -B -q package -DskipTests
RUN java -Djarmode=tools -jar target/aegis-backend-*.jar extract --layers --destination /layers \
  && mv /layers/application/aegis-backend-*.jar /layers/application/aegis.jar

# 3. What is needed to run it, and nothing else
FROM eclipse-temurin:25-jre-alpine
WORKDIR /aegis
# From what changes least to what changes most, so that an update only replaces the last part.
COPY --from=server /layers/dependencies/ ./
COPY --from=server /layers/spring-boot-loader/ ./
COPY --from=server /layers/snapshot-dependencies/ ./
COPY --from=server /layers/application/ ./
# A user without any rights. No command runs in this part, so that the image for one kind of processor
# can be built on another.
USER 10001:10001
# Inside a container, "this machine only" would shut out everyone. compose.yaml limits who gets in.
ENV SERVER_ADDRESS=0.0.0.0 SERVER_PORT=8080
EXPOSE 8080
# The server only answers once the database is ready and up to date.
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --start-interval=2s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
ENTRYPOINT ["java", "-jar", "aegis.jar"]

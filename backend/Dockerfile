# Ảnh backend cho bản demo (docker compose --profile demo). Máy dev vẫn chạy ./mvnw spring-boot:run như cũ.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
ENV MAVEN_OPTS="-Xmx512m"
COPY pom.xml ./
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 10001 taman
COPY --from=build /src/target/*.jar /app/app.jar
USER taman
EXPOSE 8080
ENV JAVA_OPTS="-Xmx512m -XX:+UseSerialGC"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]

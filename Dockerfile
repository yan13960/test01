FROM maven:3.9.16-eclipse-temurin-21 AS build
WORKDIR /workspace
COPY pom.xml ./pom.xml
COPY backend/pom.xml ./backend/pom.xml
COPY backend/src ./backend/src
COPY index.html app.js navigation.js styles.css glass.css ./
RUN mvn -B -ntp -f pom.xml -DskipTests package

FROM eclipse-temurin:21-jre-alpine
ENV PORT=3000 WORKBENCH_FILE_DIR=/app/data/uploads
WORKDIR /app
RUN mkdir -p /app/data/uploads && chown -R 10001:10001 /app/data
COPY --from=build --chown=10001:10001 /workspace/backend/target/workbench-api-1.0.0.jar /app/app.jar
USER 10001:10001
EXPOSE 3000
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/app.jar"]

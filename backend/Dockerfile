FROM eclipse-temurin:25-jdk AS build

WORKDIR /app
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN bash ./mvnw -B dependency:go-offline
COPY src/ src/
RUN bash ./mvnw -B -DskipTests package

FROM eclipse-temurin:25-jre

WORKDIR /app
RUN groupadd --system folio && useradd --system --gid folio folio
COPY --from=build /app/target/*.jar app.jar
USER folio

ENV PORT=10000
EXPOSE 10000
CMD ["sh", "-c", "exec java -Dserver.port=${PORT:-10000} -Dserver.address=0.0.0.0 -jar /app/app.jar"]

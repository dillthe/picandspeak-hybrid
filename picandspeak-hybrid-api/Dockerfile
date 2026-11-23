#FROM ubuntu:latest
#LABEL authors="seulg"
#
#ENTRYPOINT ["top", "-b"]

# 1단계: Gradle 빌드
FROM gradle:8.5-jdk17 AS builder
WORKDIR /home/gradle/src
COPY --chown=gradle:gradle . .
RUN gradle clean build -x test

# 2단계: 실행용 이미지 (수정된 부분)
# openjdk 대신 안정적인 eclipse-temurin을 사용합니다.
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app
# 빌드 결과물 이름이 정확한지 확인해 주세요 (0.0.1-SNAPSHOT.jar)
COPY --from=builder /home/gradle/src/build/libs/*.jar app.jar
EXPOSE 10000
ENTRYPOINT ["java", "-Dserver.port=${PORT:10000}", "-jar", "app.jar"]
@echo off
chcp 65001 >nul
set "ANDROID_HOME=C:\Users\NingQi\AppData\Local\Android\Sdk"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
set "JAVA_HOME="
if exist "D:\jdk21\bin\java.exe" set "JAVA_HOME=D:\jdk21"
if not defined JAVA_HOME if exist "D:\jdk-21\bin\java.exe" set "JAVA_HOME=D:\jdk-21"
for /d %%D in ("D:\jdk-21*" "D:\jdk21*" "C:\Program Files\Eclipse Adoptium\jdk-21*" "C:\Program Files\Java\jdk-21*" "%USERPROFILE%\.jdks\*21*") do if not defined JAVA_HOME if exist "%%~fD\bin\java.exe" set "JAVA_HOME=%%~fD"
if not defined JAVA_HOME (
  echo ============================================================
  echo  [!] JDK 21 not found.
  echo      Android Studio's bundled jbr is Java 25, but Gradle 8.7
  echo      supports only up to Java 22. Please download JDK 21,
  echo      unzip it to D:\jdk21 ^(so D:\jdk21\bin\java.exe exists^),
  echo      then double-click this build_apk.bat again.
  echo ============================================================
  pause
  exit /b 1
)
echo Using JAVA_HOME=%JAVA_HOME%
set "PATH=%JAVA_HOME%\bin;%PATH%"
cd /d "%~dp0"
echo ============================================
echo  Building the Little World Explorer APK ...
echo  (first run downloads Gradle + deps, be patient)
echo ============================================
call gradlew.bat assembleDebug --console=plain
echo.
if exist "app\build\outputs\apk\debug\app-debug.apk" (
  echo ============================================
  echo  SUCCESS  -^>  app\build\outputs\apk\debug\app-debug.apk
  echo ============================================
) else (
  echo ============================================
  echo  FAILED  -^>  please screenshot this window
  echo ============================================
)
pause


@echo off
chcp 65001 >nul
set "JAVA_HOME=D:\Android Studio\jbr"
set "ANDROID_HOME=C:\Users\NingQi\AppData\Local\Android\Sdk"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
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

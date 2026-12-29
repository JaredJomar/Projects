@echo off
setlocal DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
start "" pythonw -m pdf_combiner
set "result=%errorlevel%"
popd
exit /b %result%

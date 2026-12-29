!macro NSIS_HOOK_POSTINSTALL
  CreateDirectory "$INSTDIR\bin"
  Delete "$INSTDIR\bin\goodboy-before-*.exe"
  Rename "$INSTDIR\bin\goodboy.exe" "$INSTDIR\bin\goodboy-before-${VERSION}.exe"
  Rename "$INSTDIR\goodboy.exe" "$INSTDIR\bin\goodboy.exe"
  Delete "$INSTDIR\bin\goodboy-before-*.exe"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  Delete "$INSTDIR\bin\goodboy.exe"
  Delete "$INSTDIR\bin\goodboy-before-*.exe"
  RMDir "$INSTDIR\bin"
!macroend

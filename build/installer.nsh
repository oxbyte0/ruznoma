; Runs before anything else in the installer. Windows 7, 8 and 8.1 get no security fixes, and the engine of Ruznoma that could
; run there gets none either, so the installer says so and stops. In a silent installation nothing is shown and the code is 10.
!macro preInit
  !ifndef BUILD_UNINSTALLER
    ${IfNot} ${AtLeastWin10}
      SetErrorLevel 10
      ${If} $LANGUAGE == 1049
        MessageBox MB_OK|MB_ICONSTOP "Ruznoma работает только на Windows 10 и 11.$\r$\n$\r$\nWindows 7, 8 и 8.1 больше не получают исправлений безопасности. Известные уязвимости там остаются открытыми, поэтому ваши пароли и записи не были бы защищены.$\r$\n$\r$\nОбновите Windows и запустите установку снова." /SD IDOK
      ${Else}
        MessageBox MB_OK|MB_ICONSTOP "Ruznoma runs only on Windows 10 and 11.$\r$\n$\r$\nWindows 7, 8 and 8.1 no longer get security fixes. Known vulnerabilities stay open there, so your passwords and notes would not be safe.$\r$\n$\r$\nUpdate Windows and start the installer again." /SD IDOK
      ${EndIf}
      Quit
    ${EndIf}
  !endif
!macroend
